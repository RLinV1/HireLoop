import XCTest
@testable import HireLoopCore

final class WebSignInTests: XCTestCase {
    let web = "https://hireloop.example.com"
    let code = String(repeating: "a", count: 42) + "_"

    #if canImport(CryptoKit)
    func testTheChallengeIsTheStandardsOwnExample() {
        XCTAssertEqual(
            WebSignIn.challenge("dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk"),
            "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM"
        )
    }
    #endif

    func testEachVerifierIsNewAndLongEnough() {
        let one = WebSignIn.verifier()
        XCTAssertNotNil(one.range(of: "^[A-Za-z0-9_-]{43}$", options: .regularExpression))
        XCTAssertNotEqual(one, WebSignIn.verifier())
    }

    func testOnlyTheAppsOwnLinkCarriesACode() {
        XCTAssertEqual(WebSignIn.code(URL(string: "hireloop://signed-in?code=\(code)")!), code)
        for bad in [
            "hireloop://signed-in", "hireloop://other?code=\(code)", "https://signed-in?code=\(code)",
            "hireloop://signed-in?code=short", "hireloop://signed-in?code=\(code)&next=x",
        ] {
            XCTAssertNil(WebSignIn.code(URL(string: bad)!), bad)
        }
    }

    func testThePagesOnTheWebsite() {
        XCTAssertEqual(WebSignIn.page(web: web, challenge: "c")?.absoluteString, "\(web)/app-sign-in?challenge=c&app=app")
        XCTAssertEqual(
            WebSignIn.handOver(web: web, code: code, next: "/resumes")?.absoluteString,
            "\(web)/app-session#code=\(code)&next=%2Fresumes"
        )
        XCTAssertNil(WebSignIn.handOver(web: web, code: "short&next=x", next: "/resumes"))
    }

    func testTheLoginPageIsKnownButAFailedHandOverIsLeftAlone() {
        XCTAssertTrue(WebSignIn.isLogin(URL(string: "\(web)/login?next=%2Fresumes"), web: web))
        XCTAssertFalse(WebSignIn.isLogin(URL(string: "\(web)/login?error=app_session"), web: web))
        XCTAssertFalse(WebSignIn.isLogin(URL(string: "\(web)/resumes"), web: web))
        XCTAssertFalse(WebSignIn.isLogin(URL(string: "https://evil.example.com/login"), web: web))
        XCTAssertFalse(WebSignIn.isLogin(nil, web: web))
    }
}
