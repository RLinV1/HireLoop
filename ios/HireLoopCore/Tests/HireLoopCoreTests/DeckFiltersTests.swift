import XCTest
@testable import HireLoopCore

final class DeckFiltersTests: XCTestCase {
    func testQueryInTheOptionsOrder() {
        let f = DeckFilters(workStyles: ["remote", "onsite"], jobTypes: ["internship"], levels: ["new_grad"], sponsorsVisas: true)
        XCTAssertEqual(f.count, 5)
        XCTAssertEqual(f.encode(), "work_style=onsite&work_style=remote&job_type=internship&experience=new_grad&visa=sponsors")
    }

    func testRoundTripAndDropsUnknownValues() {
        let f = DeckFilters(workStyles: ["hybrid"], jobTypes: ["contract", "full_time"])
        XCTAssertEqual(DeckFilters.decode(f.encode()), f)
        let old = DeckFilters.decode("work_style=moon&job_type=full_time&experience=student&visa=maybe&=x&junk")
        XCTAssertEqual(old, DeckFilters(jobTypes: ["full_time"]))
        XCTAssertEqual(DeckFilters.decode(nil), DeckFilters())
        XCTAssertEqual(DeckFilters().count, 0)
    }

    func testMatchesSendsTheFilters() async throws {
        let t = FakeTransport()
        t.on("GET", "/applicants/me1/auto-apply/matches", "[]")
        let api = try HireLoopAPI(baseAddress: "https://hireloop.example.com", sessions: MemorySessionStore(Session(accessToken: "a", refreshToken: "r")), transport: t)
        _ = try await api.matches(applicantId: "me1", size: 20, postedWithin: 7, filters: DeckFilters(workStyles: ["remote"], sponsorsVisas: true))
        XCTAssertEqual(t.requests[0].url?.query, "size=20&posted_within=7&work_style=remote&visa=sponsors")
    }
}
