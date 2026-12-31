import XCTest
@testable import HireLoopCore

final class DeckFiltersTests: XCTestCase {
    private let list = AppContract.bundled
    private var salary: JobFilter { list.deckFilters.first { $0.id == "salary" }! }

    func testTheFiltersAreTheJobsPagesInItsOrder() {
        XCTAssertEqual(list.deckFilters.map(\.title), [
            "Location", "Role", "Other Roles", "Job Type", "Workplace", "Experience Level",
            "Job Site", "Salary", "Start Date", "Visa", "AI Training Gigs",
        ])
        XCTAssertEqual(list.datePosted.map(\.label), ["Past 24 Hours", "Past 3 Days", "Past Week", "Past 2 Weeks"])
        XCTAssertEqual(list.validDays(3), 3)
        XCTAssertNil(list.validDays(30))
        XCTAssertNil(list.validDays(nil))
    }

    func testAFilterThisAppCantDrawIsSkippedAndANewChoiceNeedsNoUpdate() throws {
        let newer = try XCTUnwrap(AppContract.parse(#"""
        {"version":1,"new":true,"filters":[
            {"id":"mood","param":"mood","title":"Mood","kind":"slider"},
            {"id":"perks","param":"perk","title":"Perks","kind":"many","options_from":"/jobs/perks"},
            {"id":"work_style","param":"work_style","title":"Workplace","kind":"many","options":[{"value":"moon","label":"On the Moon"}]}
        ]}
        """#))
        XCTAssertEqual(newer.deckFilters.map(\.id), ["work_style"])
        XCTAssertEqual(DeckFilters.decode("work_style=moon&work_style=remote&mood=9&perk=lunch", newer).encode(), "work_style=moon")
        XCTAssertNil(AppContract.parse(#"{"version":2,"filters":[{"id":"a","param":"a","title":"A","kind":"many"}]}"#))
        XCTAssertNil(AppContract.parse("<html>"))
    }

    func testAPayRangeIsOneChoice() {
        let filters = DeckFilters.decode("job_site=simplify&job_site=lever&min_pay=80000&max_pay=120000&pay_per=year", list)
        XCTAssertEqual(filters.count(list), 3)
        XCTAssertEqual(filters.pay(salary), Pay(min: 80_000, max: 120_000, per: "year"))
        XCTAssertEqual(filters.withPay(salary, nil).encode(), "job_site=lever&job_site=simplify")
        XCTAssertEqual(DeckFilters.decode(nil, list), DeckFilters())
    }

    func testNoMoreThanTheServerTakes() {
        let places = (0..<80).map { "location=Q\(Character(UnicodeScalar(65 + $0 % 26)!))-\($0)" }.joined(separator: "&")
        XCTAssertEqual(DeckFilters.decode(places, list)["location"].count, 60)
        let typed = (1...9).map { "custom_role=Role+\($0)" }.joined(separator: "&")
        XCTAssertEqual(DeckFilters.decode(typed, list)["custom_role"].count, 5)
    }

    func testPayReadsAsTheJobsPageWritesIt() {
        for unit in salary.units {
            for option in unit.options { XCTAssertEqual(Pay(min: Int(option.value), per: unit.value).label, option.label) }
        }
        XCTAssertEqual(Pay(min: 1500, per: "year").label, "$1,500+/yr")
        XCTAssertEqual(Pay(min: 80_000, max: 120_000, per: "year").label, "$80k to $120k/yr")
        XCTAssertEqual(Pay(min: nil, max: 60, per: "hour").label, "Up to $60/hr")
    }

    func testMatchesSendsTheFilters() async throws {
        let t = FakeTransport()
        t.on("GET", "/applicants/me1/auto-apply/matches", "[]")
        let api = try HireLoopAPI(baseAddress: "https://hireloop.example.com", sessions: MemorySessionStore(Session(accessToken: "a", refreshToken: "r")), transport: t)
        let filters = DeckFilters(["work_style": ["remote"], "custom_role": ["C++ Developer"]])
        _ = try await api.matches(applicantId: "me1", size: 20, postedWithin: 7, filters: filters)
        XCTAssertEqual(t.requests[0].url?.query, "size=20&posted_within=7&custom_role=C%2B%2B%20Developer&work_style=remote")
    }

    func testTheSharedListIsReadWithNoTokenAndAnOlderServerHasNone() async throws {
        let t = FakeTransport()
        t.on("GET", "/app-contract", bundledContract)
        let api = try HireLoopAPI(baseAddress: "https://hireloop.example.com", sessions: MemorySessionStore(Session(accessToken: "a", refreshToken: "r")), transport: t)
        let text = try await api.contract()
        XCTAssertEqual(text.flatMap(AppContract.parse), .bundled)
        XCTAssertNil(t.requests[0].value(forHTTPHeaderField: "Authorization"))
        let old = FakeTransport()
        old.on("GET", "/app-contract", status: 404, #"{"detail":"Not Found"}"#)
        let oldApi = try HireLoopAPI(baseAddress: "https://hireloop.example.com", sessions: MemorySessionStore(nil), transport: old)
        let none = try await oldApi.contract()
        XCTAssertNil(none)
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

    func testRolesKeepTheServersOrder() {
        let roles = [
            RoleOption(value: "software_engineer", label: "Software Engineer", jobs: 957),
            RoleOption(value: "sales_representative", label: "Sales Representative", jobs: 1271),
            RoleOption(value: "nurse", label: "Nurse", jobs: 826),
        ]
        XCTAssertEqual(FilterChoices.roles(roles).map(\.label), ["Software Engineer", "Sales Representative", "Nurse"])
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
