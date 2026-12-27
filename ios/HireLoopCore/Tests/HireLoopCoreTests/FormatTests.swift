import XCTest
@testable import HireLoopCore

final class DaysTests: XCTestCase {
    func testRoundTripAndWeekday() {
        let d = Days.from(year: 2026, month: 12, day: 22)
        XCTAssertEqual(d, 20809)
        XCTAssertTrue(Days.civil(d) == (2026, 12, 22))
        XCTAssertEqual(Days.monday(of: d), Days.from(year: 2026, month: 12, day: 21))
        XCTAssertEqual(Days.label(d), "Dec 22")
    }

    func testIsoInTheUsersZone() {
        let ny = TimeZone(identifier: "America/New_York")!
        let utc = TimeZone(identifier: "UTC")!
        let iso = "2026-12-16T02:00:00.123456+00:00"
        XCTAssertEqual(Days.of(iso: iso, in: utc), Days.from(year: 2026, month: 12, day: 16))
        XCTAssertEqual(Days.of(iso: iso, in: ny), Days.from(year: 2026, month: 12, day: 15))
        XCTAssertEqual(Days.of(iso: "2026-12-16T02:00:00Z", in: ny), Days.from(year: 2026, month: 12, day: 15))
        XCTAssertEqual(Days.of(iso: "2026-12-15T23:30:00-05:00", in: utc), Days.from(year: 2026, month: 12, day: 16))
        XCTAssertEqual(Days.of(iso: "2026-12-02", in: ny), Days.from(year: 2026, month: 12, day: 2))
        XCTAssertNil(Days.of(iso: "soon", in: ny))
        XCTAssertNil(Days.of(iso: nil, in: ny))
    }
}

final class JobFormatTests: XCTestCase {
    let utc = TimeZone(identifier: "UTC")!

    func card() -> JobCard {
        var c = JobCard(id: "1", title: "Software Engineer", company: "Acme")
        c.locationLabel = "New York, NY"
        c.workStyle = "hybrid"
        c.jobType = "full_time"
        c.startTerm = "Summer 2027"
        c.salaryMin = 120_000
        c.salaryMax = 150_000
        c.salaryPeriod = "year"
        c.postedAt = "2026-12-19T10:00:00+00:00"
        return c
    }

    func testFacts() {
        let today = Days.from(year: 2026, month: 12, day: 22)
        XCTAssertEqual(JobFormat.facts(card(), today: today, zone: utc), [
            "New York, NY · Hybrid", "Full-Time · Summer 2027", "$120k to $150k a year", "Posted 3 days ago",
        ])
    }

    func testExperienceAndVisaInTheWebsitesWords() {
        var c = JobCard(id: "1", title: "t", company: "c")
        c.minYearsExperience = 5
        c.experienceLevel = "experienced"
        c.sponsorship = "no_sponsorship"
        XCTAssertEqual(JobFormat.facts(c), ["5+ yrs exp · Experienced · No Visa Sponsorship"])
        c.jobType = "internship"
        c.experienceLevel = "student"
        c.sponsorship = "sponsors"
        XCTAssertEqual(JobFormat.facts(c), ["Internship", "Student · Sponsors Visas"])
        c.jobType = nil
        c.minYearsExperience = 0
        c.experienceLevel = "new_grad"
        c.sponsorship = "citizens_only"
        XCTAssertEqual(JobFormat.facts(c), ["New Grad · US Citizens Only"])
        c.experienceLevel = "other"
        c.sponsorship = "other"
        XCTAssertEqual(JobFormat.facts(c), [])
    }

    func testTheServersExperienceAndVisaAreRead() throws {
        let json = #"{"id":"1","title":"t","company":"c","min_years_experience":3,"experience_level":"experienced","sponsorship":"sponsors"}"#
        let c = try JSONDecoder().decode(JobCard.self, from: Data(json.utf8))
        XCTAssertEqual(JobFormat.facts(c), ["3+ yrs exp · Experienced · Sponsors Visas"])
    }

    func testPay() {
        var c = JobCard(id: "1", title: "t", company: "c")
        XCTAssertNil(JobFormat.pay(c))
        c.salary = 45
        c.salaryPeriod = "hour"
        XCTAssertEqual(JobFormat.pay(c), "$45 an hour")
        c.salary = 45.5
        XCTAssertEqual(JobFormat.pay(c), "$45.50 an hour")
        c.salary = nil
        c.salaryMin = 95_500
        c.salaryMax = 95_500
        c.salaryCurrency = "EUR"
        c.salaryPeriod = nil
        XCTAssertEqual(JobFormat.pay(c), "EUR 95.5k")
    }

    func testPosted() {
        let today = Days.from(year: 2026, month: 12, day: 22)
        XCTAssertEqual(JobFormat.posted("2026-12-22T01:00:00Z", today: today, zone: utc), "Posted today")
        XCTAssertEqual(JobFormat.posted("2026-12-21", today: today, zone: utc), "Posted yesterday")
        XCTAssertEqual(JobFormat.posted("2026-12-02", today: today, zone: utc), "Posted Dec 2")
        XCTAssertNil(JobFormat.posted(nil, today: today, zone: utc))
    }

    func testWebURL() {
        XCTAssertNotNil(JobFormat.webURL("https://boards.greenhouse.io/acme/jobs/1"))
        XCTAssertNil(JobFormat.webURL("javascript:alert(1)"))
        XCTAssertNil(JobFormat.webURL("file:///etc/passwd"))
        XCTAssertNil(JobFormat.webURL(""))
        XCTAssertNil(JobFormat.webURL("https://u:p@example.com"))
    }
}

final class StatsTests: XCTestCase {
    let utc = TimeZone(identifier: "UTC")!

    func app(_ stage: String, _ applied: String? = nil) -> Application {
        Application(job: JobCard(id: UUID().uuidString, title: "t", company: "c"), stage: stage, appliedAt: applied)
    }

    func testCounts() {
        let today = Days.from(year: 2026, month: 12, day: 22) // a Tuesday
        let list = [
            app(Stages.applied, "2026-12-21T12:00:00Z"),
            app(Stages.interviewing, "2026-12-16T12:00:00Z"),
            app(Stages.rejected, "2026-12-01T12:00:00Z"),
            app(Stages.offer, "2026-12-22T09:00:00Z"),
            app(Stages.queued), app(Stages.queued), app(Stages.needsYou), app(Stages.inProgress),
            app(Stages.skipped), app(Stages.saved),
        ]
        let s = Stats.from(list, today: today, zone: utc)
        XCTAssertEqual(s.applied, 4)
        XCTAssertEqual(s.queued, 2)
        XCTAssertEqual(s.needsYou, 1)
        // A saved job counts as In progress, as in the web app's Tracker.
        XCTAssertEqual(s.inProgress, 2)
        XCTAssertEqual(s.skipped, 1)
        XCTAssertEqual(s.appliedLast7Days, 3)
        XCTAssertEqual(s.responseRate, 0.75)
        XCTAssertEqual(s.interviewRate, 0.5)
        XCTAssertEqual(s.weeks.count, 8)
        XCTAssertEqual(s.weeks.last?.start, Days.from(year: 2026, month: 12, day: 21))
        XCTAssertEqual(s.weeks.last?.applied, 2)
        XCTAssertEqual(s.weeks[6].applied, 1)
        XCTAssertEqual(s.weeks.map(\.applied).reduce(0, +), 4)
    }

    func testNoRatesWithNothingApplied() {
        let s = Stats.from([app(Stages.queued)], today: 20809, zone: utc)
        XCTAssertNil(s.responseRate)
        XCTAssertEqual(Stats.percent(s.responseRate), "–")
        XCTAssertEqual(Stats.percent(0.333), "33%")
    }
}

final class HighlightLabelTests: XCTestCase {
    func testVoiceOverSaysMatchesOrMissingInPlaceOfTheSymbol() {
        XCTAssertEqual(JobFormat.highlightLabel(Highlight(text: "Python", met: true)), "Matches: Python")
        XCTAssertEqual(JobFormat.highlightLabel(Highlight(text: "5 years of Go", met: false)), "Missing: 5 years of Go")
    }
}
