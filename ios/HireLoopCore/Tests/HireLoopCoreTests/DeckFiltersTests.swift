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

final class MoreFiltersTests: XCTestCase {
    func testQueryCarriesEveryGroupInAFixedOrder() {
        let f = DeckFilters(
            places: ["US-NY", "US"], roles: ["software_engineer"], workStyles: ["remote"], jobTypes: ["internship"],
            levels: ["new_grad"], pay: Pay.valid(min: 35, per: "hour"), startTerms: ["summer-2027"], sponsorsVisas: true
        )
        XCTAssertEqual(f.count, 9)
        XCTAssertEqual(
            f.encode(),
            "location=US&location=US-NY&role=software_engineer&work_style=remote&job_type=internship&experience=new_grad&min_pay=35&pay_per=hour&start_term=summer-2027&visa=sponsors"
        )
        XCTAssertEqual(DeckFilters.decode(f.encode()), f)
    }

    func testSavedValuesTheApiWouldRefuseAreDropped() {
        let f = DeckFilters.decode(
            "location=US-CA&location=us&location=US-CALIF&location=../x&role=software_engineer&role=Software%20Engineer"
                + "&start_term=summer-2027&start_term=someday-2027&start_term=summer-1999&min_pay=0&pay_per=hour"
        )
        XCTAssertEqual(f.places, ["US-CA"])
        XCTAssertEqual(f.roles, ["software_engineer"])
        XCTAssertEqual(f.startTerms, ["summer-2027"])
        XCTAssertNil(f.pay)
        XCTAssertNil(DeckFilters.decode("min_pay=25&pay_per=week").pay)
        XCTAssertNil(DeckFilters.decode("min_pay=20000000&pay_per=year").pay)
        let many = (0..<80).map { "location=Q\(Character(UnicodeScalar(65 + $0 % 26)!))-\($0)" }.joined(separator: "&")
        XCTAssertEqual(DeckFilters.decode(many).places.count, DeckFilters.maxPlaces)
    }

    func testSalaryFollowsTheJobTypes() {
        XCTAssertEqual(DeckFilters.payUnits([]), ["hour", "year"])
        XCTAssertEqual(DeckFilters.payUnits(["internship"]), ["hour"])
        XCTAssertEqual(DeckFilters.payUnits(["full_time"]), ["year"])
        let yearly = DeckFilters(pay: Pay.valid(min: 120_000, per: "year"))
        XCTAssertNil(yearly.withJobTypes(["internship"]).pay)
        XCTAssertNotNil(yearly.withJobTypes(["contract"]).pay)
    }

    func testLabels() {
        XCTAssertEqual(Pay.valid(min: 25, per: "hour")?.label, "$25+/hr")
        XCTAssertEqual(Pay.valid(min: 120_000, per: "year")?.label, "$120k+/yr")
        XCTAssertEqual(Pay.valid(min: 1500, per: "year")?.label, "$1,500+/yr")
        XCTAssertEqual(DeckFilters.seasonLabel("summer-2027"), "Summer 2027")
        XCTAssertEqual(DeckFilters.seasonLabel("2028"), "2028 (Season Not Stated)")
    }

    func testChoicesBusiestFirstAndAPickedOneAlwaysShown() {
        let options = FilterChoices.places((0..<15).map { LocationOption(code: "US-\(Character(UnicodeScalar(65 + $0)!))A", label: "S\($0)", jobs: 100 - $0) }
            + [LocationOption(code: "../x", label: "Bad", jobs: 999)])
        XCTAssertEqual(options.count, 15)
        XCTAssertEqual(options[0].label, "S0, US")
        let shown = FilterChoices.shown(options, picked: ["US-OA", "CA-ON"], limit: FilterChoices.shortList)
        XCTAssertEqual(shown.count, 14)
        XCTAssertEqual(shown.suffix(2).map(\.value), ["US-OA", "CA-ON"])
        XCTAssertEqual(FilterChoices.shown(options, picked: [], limit: nil).count, 15)
    }

    func testLocationsAndFacetsDropWhatTheApiWouldRefuse() async throws {
        let t = FakeTransport()
        t.on("GET", "/jobs/locations", #"[{"code":"US","label":"United States","jobs":4},{"code":"nope","label":"x","jobs":1}]"#)
        t.on("GET", "/jobs/facets", #"{"role":[{"value":"software_engineer","label":"Software Engineer","jobs":3},{"value":"Bad Slug","label":"x"}],"start_term":[{"value":"summer-2027","jobs":2},{"value":"later","jobs":1}],"work_style":[]}"#)
        let api = try HireLoopAPI(baseAddress: "https://hireloop.example.com", sessions: MemorySessionStore(Session(accessToken: "a", refreshToken: "r")), transport: t)
        let places = try await api.locations()
        let facets = try await api.facets()
        XCTAssertEqual(places.map(\.code), ["US"])
        XCTAssertEqual(facets.role.map(\.value), ["software_engineer"])
        XCTAssertEqual(facets.startTerm.map(\.value), ["summer-2027"])
        XCTAssertEqual(t.requests.first?.value(forHTTPHeaderField: "Authorization"), "Bearer a")
    }
}
