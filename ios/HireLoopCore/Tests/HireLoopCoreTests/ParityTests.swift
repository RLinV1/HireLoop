import XCTest
@testable import HireLoopCore

private struct ParityList: Decodable {
    struct Saved: Decodable { let why: String, saved: String, kept: String }
    struct Units: Decodable { let job_types: [String], units: [String] }
    struct Site: Decodable { let site: String?, source: String?, apply_url: String, label: String? }
    struct Stage: Decodable { let stage: String, group: String }
    struct Address: Decodable { let why: String, typed: String, parsed: String? }
    let saved_filters: [Saved]
    let salary_units: [Units]
    let start_dates: [FilterChoice]
    let site_names: [Site]
    let tracker_stages: [Stage]
    let server_addresses: [Address]
}

final class ParityTests: XCTestCase {
    private let list = AppContract.bundled
    private var cases: ParityList!

    override func setUpWithError() throws {
        cases = try JSONDecoder().decode(ParityList.self, from: Data(parityCases.utf8))
    }

    func testSavedFilters() {
        for c in cases.saved_filters { XCTAssertEqual(DeckFilters.decode(c.saved, list).encode(), c.kept, c.why) }
    }

    func testSalaryUnits() throws {
        let salary = try XCTUnwrap(list.deckFilters.first { $0.id == "salary" })
        for c in cases.salary_units {
            XCTAssertEqual(salary.units(for: DeckFilters(["job_type": c.job_types])).map(\.value), c.units, "\(c.job_types)")
        }
    }

    func testStartDates() {
        for c in cases.start_dates { XCTAssertEqual(FilterChoices.seasonLabel(c.value), c.label) }
    }

    func testSiteNames() {
        for c in cases.site_names {
            var card = JobCard(id: "1", title: "Engineer", company: "Acme")
            card.site = c.site
            card.source = c.source
            card.applyUrl = c.apply_url
            XCTAssertEqual(JobFormat.site(card), c.label, "\(c)")
        }
    }

    func testTrackerStages() {
        for c in cases.tracker_stages {
            let s = Stats.from([StageRow(stage: c.stage)])
            let shown = [
                "in_progress": s.inProgress + s.queued + s.needsYou, "interviewing": s.interviewing,
                "offer": s.offers, "rejected": s.rejected,
            ].filter { $0.value > 0 }.keys
            XCTAssertEqual(Set(shown), c.group == "applied" ? [] : [c.group], c.stage)
            XCTAssertEqual(s.applied, c.group == "in_progress" ? 0 : 1, c.stage)
        }
    }

    func testServerAddresses() {
        for c in cases.server_addresses {
            XCTAssertEqual(try? ServerAddress.parse(c.typed), c.parsed, c.why)
        }
    }
}
