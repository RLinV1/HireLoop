import XCTest
@testable import HireLoopCore
#if canImport(FoundationNetworking)
import FoundationNetworking
#endif

final class WebSignOutTests: XCTestCase {
    let web = "http://192.168.1.20:3000"

    private func cookie(_ name: String, domain: String = "192.168.1.20", path: String = "/", secure: Bool = false, expires: Date? = nil) -> HTTPCookie {
        var props: [HTTPCookiePropertyKey: Any] = [.name: name, .value: "v-\(name)", .domain: domain, .path: path]
        if secure { props[.secure] = "TRUE" }
        if let expires { props[.expires] = expires }
        return HTTPCookie(properties: props)!
    }

    /// The names in the request's Cookie header.
    private func sentNames(_ request: URLRequest) -> Set<String> {
        let header = request.value(forHTTPHeaderField: "Cookie") ?? ""
        return Set(header.components(separatedBy: "; ").compactMap { $0.split(separator: "=").first.map(String.init) })
    }

    func testPostsToTheWebsitesSignOutWithTheTabsCookies() throws {
        let request = try XCTUnwrap(WebSignOut.request(web: web, cookies: [cookie("sb-access"), cookie("sb-refresh")]))
        XCTAssertEqual(request.httpMethod, "POST")
        XCTAssertEqual(request.url?.absoluteString, "\(web)/api/sign-out")
        XCTAssertEqual(sentNames(request), ["sb-access", "sb-refresh"])
        XCTAssertNil(request.value(forHTTPHeaderField: "Authorization"))
        XCTAssertFalse(request.httpShouldHandleCookies)
        XCTAssertEqual(request.timeoutInterval, WebSignOut.timeout)
    }

    func testOnlyTheWebsitesOwnCookiesGo() throws {
        let now = Date()
        let all = [
            cookie("mine"),
            cookie("other", domain: "accounts.google.com"),
            cookie("old", expires: now.addingTimeInterval(-60)),
            cookie("fresh", expires: now.addingTimeInterval(60)),
            cookie("secure", secure: true),
            cookie("elsewhere", path: "/admin"),
            cookie("api", path: "/api"),
        ]
        let request = try XCTUnwrap(WebSignOut.request(web: web, cookies: all, now: now))
        XCTAssertEqual(sentNames(request), ["mine", "fresh", "api"])
    }

    func testADomainCookieAndHttps() {
        let url = URL(string: "https://app.hireloop.example.com/api/sign-out")!
        let sent = WebSignOut.cookies([
            cookie("parent", domain: ".hireloop.example.com", secure: true),
            cookie("exact", domain: "app.hireloop.example.com"),
            cookie("sibling", domain: "api.hireloop.example.com"),
            cookie("lookalike", domain: ".example.com.evil"),
            cookie("prefix", domain: "app.hireloop.example.com", path: "/ap"),
        ], for: url).map(\.name)
        XCTAssertEqual(Set(sent), ["parent", "exact"])
    }

    func testAWebsiteUnderAPathKeepsIt() {
        let request = WebSignOut.request(web: "https://jobs.example.com/hireloop/", cookies: [cookie("a", domain: "jobs.example.com")])
        XCTAssertEqual(request?.url?.absoluteString, "https://jobs.example.com/hireloop/api/sign-out")
    }

    func testNothingToEndOrNothingOdd() {
        XCTAssertNil(WebSignOut.request(web: web, cookies: []))
        XCTAssertNil(WebSignOut.request(web: web, cookies: [cookie("other", domain: "example.com")]))
        XCTAssertNil(WebSignOut.request(web: "javascript://alert(1)", cookies: [cookie("a")]))
        XCTAssertNil(WebSignOut.request(web: "http://u:p@192.168.1.20:3000", cookies: [cookie("a")]))
        XCTAssertNil(WebSignOut.request(web: "", cookies: [cookie("a")]))
    }

    func testSendIsTrueOnlyWhenTheWebsiteAnswered() async {
        let ok = FakeTransport()
        ok.on("POST", "/api/sign-out", status: 204, "")
        let sent = await WebSignOut.send(web: web, cookies: [cookie("a")], transport: ok)
        XCTAssertTrue(sent)
        XCTAssertEqual(ok.sent, ["POST /api/sign-out"])

        let failing = FakeTransport()
        failing.on("POST", "/api/sign-out", status: 500, "")
        let refused = await WebSignOut.send(web: web, cookies: [cookie("a")], transport: failing)
        XCTAssertFalse(refused)

        let down = FakeTransport()
        down.on("POST", "/api/sign-out") { _ in throw URLError(.cannotConnectToHost) }
        let unreachable = await WebSignOut.send(web: web, cookies: [cookie("a")], transport: down)
        XCTAssertFalse(unreachable)

        let none = FakeTransport()
        let nothing = await WebSignOut.send(web: web, cookies: [], transport: none)
        XCTAssertFalse(nothing)
        XCTAssertEqual(none.sent, [])
    }
}
