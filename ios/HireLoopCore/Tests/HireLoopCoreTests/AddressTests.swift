import XCTest
@testable import HireLoopCore

final class ServerAddressTests: XCTestCase {
    func testHttpsAnywhere() throws {
        XCTAssertEqual(try ServerAddress.parse("https://hireloop.example.com/"), "https://hireloop.example.com")
        XCTAssertEqual(try ServerAddress.parse("  HTTPS://HireLoop.Example.com:8443/api/ "), "https://hireloop.example.com:8443/api")
    }

    func testNoSchemeIsHttpsOrHttpAtHome() throws {
        XCTAssertEqual(try ServerAddress.parse("hireloop.example.com"), "https://hireloop.example.com")
        XCTAssertEqual(try ServerAddress.parse("192.168.1.20:8000"), "http://192.168.1.20:8000")
        XCTAssertEqual(try ServerAddress.parse("localhost:8000"), "http://localhost:8000")
    }

    func testHttpOnlyAtHome() throws {
        XCTAssertEqual(try ServerAddress.parse("http://192.168.1.20:8000"), "http://192.168.1.20:8000")
        XCTAssertEqual(try ServerAddress.parse("http://10.0.0.5"), "http://10.0.0.5")
        XCTAssertEqual(try ServerAddress.parse("http://127.0.0.1:8000"), "http://127.0.0.1:8000")
        XCTAssertEqual(try ServerAddress.parse("http://nas.local:8000"), "http://nas.local:8000")
        XCTAssertThrowsError(try ServerAddress.parse("http://hireloop.example.com"))
        XCTAssertThrowsError(try ServerAddress.parse("http://8.8.8.8"))
        XCTAssertThrowsError(try ServerAddress.parse("http://172.32.0.1"))
    }

    func testRefusesUserQueryFragmentAndOtherSchemes() {
        XCTAssertThrowsError(try ServerAddress.parse("https://me:pw@hireloop.example.com"))
        XCTAssertThrowsError(try ServerAddress.parse("https://hireloop.example.com/?x=1"))
        XCTAssertThrowsError(try ServerAddress.parse("https://hireloop.example.com/#top"))
        XCTAssertThrowsError(try ServerAddress.parse("ftp://hireloop.example.com"))
        XCTAssertThrowsError(try ServerAddress.parse("javascript://alert(1)"))
        XCTAssertThrowsError(try ServerAddress.parse(""))
        XCTAssertThrowsError(try ServerAddress.parse("https://"))
    }

    func testASingleWordNameIsAHomeServerButANumberIsNot() throws {
        XCTAssertEqual(try ServerAddress.parse("http://nas:8000"), "http://nas:8000")
        XCTAssertEqual(try ServerAddress.parse("hireloop-1:8000"), "http://hireloop-1:8000")
        for number in ["134744072", "0x08080808", "0X08080808"] {
            XCTAssertFalse(ServerAddress.isPrivate(number), number)
            XCTAssertThrowsError(try ServerAddress.parse("http://\(number)"), number)
        }
    }

    func testPrivateHosts() {
        for h in ["localhost", "a.localhost", "nas.local", "10.1.2.3", "172.16.0.1", "172.31.255.255", "192.168.0.1", "169.254.1.1", "127.0.0.1", "::1", "fe80::1", "fd00::1", "fdnas", "fcserver", "my_server"] {
            XCTAssertTrue(ServerAddress.isPrivate(h), h)
        }
        for h in ["example.com", "box.lan", "8.8.8.8", "172.15.0.1", "192.169.0.1", "fdexample.com", "fd.example.com", "2001:db8::1", "1.2.3", "256.1.1.1", "1.2.3.4.5"] {
            XCTAssertFalse(ServerAddress.isPrivate(h), h)
        }
    }
}

final class WebAddressTests: XCTestCase {
    func testLoopbackWebsiteBecomesTheApisHost() {
        XCTAssertEqual(WebAddress.guess(webUrl: "http://localhost:3000", serverAddress: "http://192.168.1.20:8000"), "http://192.168.1.20:3000")
        XCTAssertEqual(WebAddress.guess(webUrl: "http://localhost:3000", serverAddress: "https://hireloop.example.com"), "https://hireloop.example.com:3000")
        XCTAssertEqual(WebAddress.guess(webUrl: "http://localhost:3000", serverAddress: "http://127.0.0.1:8000"), "http://localhost:3000")
    }

    func testRealWebsiteKept() {
        XCTAssertEqual(WebAddress.guess(webUrl: "https://app.hireloop.example.com/", serverAddress: "https://api.hireloop.example.com"), "https://app.hireloop.example.com")
        XCTAssertNil(WebAddress.guess(webUrl: "", serverAddress: "https://api.hireloop.example.com"))
        XCTAssertNil(WebAddress.guess(webUrl: "http://evil.example.com", serverAddress: "https://api.hireloop.example.com"))
    }

    func testSameSite() {
        let web = "http://192.168.1.20:3000"
        XCTAssertTrue(WebAddress.sameSite(URL(string: "http://192.168.1.20:3000/jobs?x=1")!, web: web))
        XCTAssertFalse(WebAddress.sameSite(URL(string: "http://192.168.1.20:8000/jobs")!, web: web))
        XCTAssertFalse(WebAddress.sameSite(URL(string: "https://192.168.1.20:3000/")!, web: web))
        XCTAssertFalse(WebAddress.sameSite(URL(string: "https://accounts.google.com/")!, web: web))
        XCTAssertFalse(WebAddress.sameSite(URL(string: "http://u:p@192.168.1.20:3000/")!, web: web))
        XCTAssertFalse(WebAddress.sameSite(URL(string: "about:blank")!, web: web))
        XCTAssertTrue(WebAddress.sameSite(URL(string: "https://hireloop.example.com/x")!, web: "https://hireloop.example.com:443"))
    }
}
