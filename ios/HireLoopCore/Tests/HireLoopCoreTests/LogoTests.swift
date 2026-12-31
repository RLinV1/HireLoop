import XCTest
@testable import HireLoopCore

final class LogoTests: XCTestCase {
    static let png = Data([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0, 0, 0, 13])

    func api(_ t: FakeTransport) throws -> HireLoopAPI {
        let session = Session(accessToken: "a1", refreshToken: "r1", expiresAt: 0, email: nil)
        return try HireLoopAPI(baseAddress: "https://hireloop.example.com", sessions: MemorySessionStore(session), transport: t)
    }

    func testALogoComesFromTheServerWithNoToken() async throws {
        let t = FakeTransport()
        t.on("GET", "/company-logos/acme.com", data: Self.png)
        let logo = try await api(t).logo(domain: "Acme.com")
        XCTAssertEqual(logo, Self.png)
        XCTAssertEqual(t.requests.first?.url?.absoluteString, "https://hireloop.example.com/company-logos/acme.com")
        XCTAssertNil(t.requests.first?.value(forHTTPHeaderField: "Authorization"))
        XCTAssertEqual(t.requests.first?.value(forHTTPHeaderField: "Accept"), "image/*")
    }

    func testADomainTheServerWouldntTakeIsNeverAsked() async throws {
        let t = FakeTransport()
        let client = try api(t)
        for bad in ["../autofill/config", "acme", "acme.com/x", "acme.com?x=1", "-acme.com", "acme-.com", "a..com", "ACME .com", "", nil] as [String?] {
            let logo = try await client.logo(domain: bad)
            XCTAssertNil(logo, bad ?? "nil")
        }
        XCTAssertEqual(t.requests.count, 0)
    }

    func testAnAnswerThatIsntASmallBitmapIsNone() async throws {
        let answers: [(Int, Data)] = [
            (404, Data(#"{"detail":"No logo"}"#.utf8)),
            (200, Data("<html>".utf8)),
            (200, Data("<svg xmlns='http://www.w3.org/2000/svg'/>".utf8)),
            (200, Data()),
            (200, Self.png + Data(count: Logo.maxBytes)),
            (302, Self.png),
        ]
        for (status, body) in answers {
            let t = FakeTransport()
            t.on("GET", "/company-logos/acme.com", status: status, data: body)
            let logo = try await api(t).logo(domain: "acme.com")
            XCTAssertNil(logo)
        }
    }

    func testALogoTheServerCouldntSendIsAFailureNotNone() async throws {
        for status in [429, 503] {
            let t = FakeTransport()
            t.on("GET", "/company-logos/acme.com", status: status, data: Data())
            do {
                _ = try await api(t).logo(domain: "acme.com")
                XCTFail("\(status) is a failure")
            } catch let e as ApiError {
                XCTAssertEqual(e.status, status)
            }
        }
        let t = FakeTransport()
        t.on("GET", "/company-logos/acme.com") { _ in throw Offline() }
        do {
            _ = try await api(t).logo(domain: "acme.com")
            XCTFail("no connection is a failure")
        } catch is Offline {}
    }

    func testAFailedLoadIsAskedAgainAfterAMinute() async {
        let asked = LockedList()
        let clock = LockedClock()
        let cache = LogoCache(now: { clock.now }) { domain in
            asked.add(domain)
            if asked.items.count == 1 { throw Offline() }
            return Self.png
        }
        let failed = await cache.logo("acme.com")
        clock.move(59)
        let resting = await cache.logo("acme.com")
        XCTAssertNil(failed)
        XCTAssertNil(resting)
        XCTAssertEqual(asked.items.count, 1)
        clock.move(1)
        let back = await cache.logo("acme.com")
        XCTAssertEqual(back, Self.png)
        XCTAssertEqual(asked.items.count, 2)
    }

    func testTheBitmapTypesTheServerKeeps() {
        XCTAssertTrue(Logo.isRaster(Self.png))
        XCTAssertTrue(Logo.isRaster(Data([0xFF, 0xD8, 0xFF, 0xE0])))
        XCTAssertTrue(Logo.isRaster(Data("GIF89a....".utf8)))
        XCTAssertTrue(Logo.isRaster(Data("RIFF\0\0\0\0WEBPVP8 ".utf8)))
        XCTAssertTrue(Logo.isRaster(Data([0, 0, 1, 0, 1, 0])))
        XCTAssertFalse(Logo.isRaster(Data("RIFF\0\0\0\0WAVE".utf8)))
        XCTAssertFalse(Logo.isRaster(Data([0x89, 0x50])))
    }

    func testEachDomainIsAskedOnceAMissToo() async {
        let asked = LockedList()
        let cache = LogoCache { domain in
            asked.add(domain)
            return domain == "acme.com" ? Self.png : nil
        }
        let first = await cache.logo("acme.com")
        let again = await cache.logo("ACME.com")
        let none = await cache.logo("none.com")
        let noneAgain = await cache.logo("none.com")
        XCTAssertEqual(first, Self.png)
        XCTAssertEqual(again, Self.png)
        XCTAssertNil(none)
        XCTAssertNil(noneAgain)
        XCTAssertEqual(asked.items, ["acme.com", "none.com"])
    }

    func testTheCacheKeepsTheNewest() async {
        let cache = LogoCache(limit: 2) { _ in Self.png }
        _ = await cache.logo("a.com")
        _ = await cache.logo("b.com")
        _ = await cache.logo("a.com")
        _ = await cache.logo("c.com")
        let count = await cache.count
        XCTAssertEqual(count, 2)
    }
}

final class LockedClock: @unchecked Sendable {
    private let lock = NSLock()
    private var time = Date(timeIntervalSince1970: 1_000)
    func move(_ seconds: TimeInterval) { lock.withLock { time += seconds } }
    var now: Date { lock.withLock { time } }
}

final class LockedList: @unchecked Sendable {
    private let lock = NSLock()
    private var list: [String] = []
    func add(_ s: String) { lock.withLock { list.append(s) } }
    var items: [String] { lock.withLock { list } }
}
