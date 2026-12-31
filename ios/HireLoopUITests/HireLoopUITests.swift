import XCTest

/// The real app on a simulator against `ios/e2e/fake_server.py` (the
/// workflow starts it). xcodebuild passes `TEST_RUNNER_HIRELOOP_API` to these
/// tests as `HIRELOOP_API`; without it every test is skipped.
final class HireLoopUITests: XCTestCase {
    static let email = "ios-tests@example.com"
    static let password = "not-a-real-password-123"
    var api: String!
    var app: XCUIApplication!

    override func setUpWithError() throws {
        continueAfterFailure = false
        guard let api = ProcessInfo.processInfo.environment["HIRELOOP_API"], !api.isEmpty else {
            throw XCTSkip("HIRELOOP_API isn't set")
        }
        self.api = api
        try server("POST", "/__reset")
        app = XCUIApplication()
        app.launchArguments = ["-uitest-reset"]
        app.launch()
    }

    override func tearDown() {
        // Leave the simulator light for the next test.
        XCUIDevice.shared.appearance = .light
        super.tearDown()
    }

    // MARK: helpers

    @discardableResult
    func server(_ method: String, _ path: String) throws -> [String: Any] {
        var req = URLRequest(url: URL(string: api + path)!)
        req.httpMethod = method
        let done = expectation(description: path)
        var result: [String: Any] = [:]
        URLSession.shared.dataTask(with: req) { data, _, _ in
            if let data, let obj = try? JSONSerialization.jsonObject(with: data) as? [String: Any] { result = obj }
            done.fulfill()
        }.resume()
        wait(for: [done], timeout: 10)
        return result
    }

    func stages() throws -> [String: String] {
        (try server("GET", "/__state")["applications"] as? [String: String]) ?? [:]
    }

    func signIn(password: String = HireLoopUITests.password) {
        let address = app.textFields["address-field"]
        XCTAssertTrue(address.waitForExistence(timeout: 15))
        address.tap()
        address.typeText(api)
        let email = app.textFields["email-field"]
        email.tap()
        email.typeText(HireLoopUITests.email)
        let pw = app.secureTextFields["password-field"]
        pw.tap()
        pw.typeText(password)
        app.buttons["sign-in-button"].tap()
    }

    /// Taps a tab bar button where it is drawn: XCUITest's own scroll-to-visible can fail on the tab bar.
    func tapTab(_ name: String) {
        let button = app.tabBars.buttons[name]
        XCTAssertTrue(button.waitForExistence(timeout: 10))
        button.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5)).tap()
    }

    func topTitle() -> String? {
        let title = app.staticTexts.matching(identifier: "card-title").firstMatch
        return title.waitForExistence(timeout: 15) ? title.label : nil
    }

    func waitFor(_ element: XCUIElement, label: String, timeout: TimeInterval = 10) {
        let p = NSPredicate(format: "label CONTAINS %@", label)
        expectation(for: p, evaluatedWith: element)
        waitForExpectations(timeout: timeout)
    }

    // MARK: tests

    func testWrongPasswordShowsTheServersSentence() throws {
        signIn(password: "wrong-password")
        let error = app.staticTexts["sign-in-error"]
        XCTAssertTrue(error.waitForExistence(timeout: 15))
        XCTAssertEqual(error.label, "Wrong email or password.")
    }

    func testHttpOutsideHomeIsRefusedBeforeAnyRequest() throws {
        let address = app.textFields["address-field"]
        XCTAssertTrue(address.waitForExistence(timeout: 15))
        address.tap()
        address.typeText("http://hireloop.example.com")
        app.textFields["email-field"].tap()
        app.textFields["email-field"].typeText(HireLoopUITests.email)
        app.secureTextFields["password-field"].tap()
        app.secureTextFields["password-field"].typeText("x")
        app.buttons["sign-in-button"].tap()
        XCTAssertEqual(app.staticTexts["sign-in-error"].label, "Use https:// for a server outside your home network.")
    }

    func testRightSwipeQueuesAndUndoTakesItBack() throws {
        signIn()
        XCTAssertEqual(topTitle(), "Backend Engineer")
        app.buttons["queue-button"].tap()
        XCTAssertTrue(app.staticTexts["queued-count"].waitForExistence(timeout: 10))
        XCTAssertEqual(topTitle(), "iOS Engineer")
        XCTAssertEqual(try stages()["00000000-0000-4000-8000-000000000001"], "queued")
        let undo = app.buttons["undo-button"]
        XCTAssertTrue(undo.isEnabled)
        undo.tap()
        expectation(for: NSPredicate(format: "label == %@", "Backend Engineer"), evaluatedWith: app.staticTexts.matching(identifier: "card-title").firstMatch)
        waitForExpectations(timeout: 10)
        XCTAssertNil(try stages()["00000000-0000-4000-8000-000000000001"])
    }

    /// Each logo request the stand-in saw: (domain, Authorization header).
    func logoRequests() throws -> [(String, String)] {
        let list = (try server("GET", "/__state")["logos"] as? [[String: String]]) ?? []
        return list.map { ($0["domain"] ?? "", $0["auth"] ?? "") }
    }

    func testCardsAskTheServerForEachCompanysLogoOnceWithNoToken() throws {
        signIn()
        XCTAssertEqual(topTitle(), "Backend Engineer")
        // Northwind's logo, drawn from the stand-in's PNG.
        XCTAssertTrue(app.images["company-logo"].firstMatch.waitForExistence(timeout: 10))
        XCTAssertEqual(app.images["company-logo"].firstMatch.label, "Northwind logo")
        var deadline = Date().addingTimeInterval(10)
        while try !logoRequests().contains(where: { $0.0 == "northwind.example" }) && Date() < deadline { usleep(200_000) }
        app.buttons["queue-button"].tap()
        XCTAssertEqual(topTitle(), "iOS Engineer")
        app.buttons["undo-button"].tap()
        expectation(for: NSPredicate(format: "label == %@", "Backend Engineer"), evaluatedWith: app.staticTexts.matching(identifier: "card-title").firstMatch)
        waitForExpectations(timeout: 10)
        deadline = Date().addingTimeInterval(3)
        while try !logoRequests().contains(where: { $0.0 == "contoso.example" }) && Date() < deadline { usleep(200_000) }
        let asked = try logoRequests()
        // Northwind's logo once (Undo draws it from the session's cache), Contoso's miss once.
        XCTAssertEqual(asked.filter { $0.0 == "northwind.example" }.count, 1)
        XCTAssertEqual(asked.filter { $0.0 == "contoso.example" }.count, 1)
        // The route is public: no token goes with a logo.
        XCTAssertTrue(asked.allSatisfy { $0.1.isEmpty })
    }

    func testDragLeftSkips() throws {
        signIn()
        XCTAssertEqual(topTitle(), "Backend Engineer")
        let card = app.otherElements["swipe-card"].firstMatch
        XCTAssertTrue(card.waitForExistence(timeout: 10))
        let start = card.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.4))
        let end = card.coordinate(withNormalizedOffset: CGVector(dx: -0.6, dy: 0.4))
        start.press(forDuration: 0.1, thenDragTo: end)
        expectation(for: NSPredicate(format: "label == %@", "iOS Engineer"), evaluatedWith: app.staticTexts.matching(identifier: "card-title").firstMatch)
        waitForExpectations(timeout: 10)
        // The write follows the card's exit.
        let deadline = Date().addingTimeInterval(10)
        while try stages()["00000000-0000-4000-8000-000000000001"] == nil && Date() < deadline { usleep(200_000) }
        XCTAssertEqual(try stages()["00000000-0000-4000-8000-000000000001"], "skipped")
    }

    func testDatePostedNarrowsTheDeck() throws {
        signIn()
        XCTAssertEqual(topTitle(), "Backend Engineer")
        app.buttons["chip:Past 3 Days"].tap()
        // Only the postings from the last 3 days: Backend (1 day), iOS (2 days).
        app.buttons["queue-button"].tap()
        XCTAssertEqual(topTitle(), "iOS Engineer")
        app.buttons["queue-button"].tap()
        XCTAssertTrue(app.buttons["check-again-button"].waitForExistence(timeout: 10))
        XCTAssertTrue(app.staticTexts["No more matches with these filters."].exists)
    }

    func testWorkplaceFilterNarrowsTheDeck() throws {
        signIn()
        XCTAssertEqual(topTitle(), "Backend Engineer")
        app.buttons["filters-chip"].tap()
        // Location and Role come first, so Workplace can be below the sheet's fold.
        let remote = app.switches["filter:Remote"]
        _ = app.switches["filter:California, US"].waitForExistence(timeout: 10)
        for _ in 0..<12 where !(remote.exists && remote.isHittable) { app.swipeUp() }
        switchOn(remote)
        app.buttons["filters-apply"].tap()
        XCTAssertTrue(app.buttons["filters-chip"].waitForExistence(timeout: 10))
        XCTAssertTrue(app.buttons["filters-chip"].label.contains("1"), app.buttons["filters-chip"].label)
        // Only the remote posting is dealt.
        expectation(for: NSPredicate(format: "label == %@", "iOS Engineer"), evaluatedWith: app.staticTexts.matching(identifier: "card-title").firstMatch)
        waitForExpectations(timeout: 10)
        XCTAssertTrue(app.buttons["filters-chip"].label.contains("1"))
        app.buttons["skip-button"].tap()
        XCTAssertTrue(app.buttons["check-again-button"].waitForExistence(timeout: 10))
    }

    /// Flips a SwiftUI Toggle on: the row's own tap doesn't, so the switch inside or its right edge.
    func switchOn(_ toggle: XCUIElement) {
        XCTAssertTrue(toggle.waitForExistence(timeout: 10), toggle.debugDescription)
        let inner = toggle.switches.firstMatch
        if inner.exists { inner.tap() } else { toggle.coordinate(withNormalizedOffset: CGVector(dx: 0.95, dy: 0.5)).tap() }
        if (toggle.value as? String) != "1" { toggle.coordinate(withNormalizedOffset: CGVector(dx: 0.95, dy: 0.5)).tap() }
        XCTAssertEqual(toggle.value as? String, "1", "\(toggle.identifier) didn't switch on")
    }

    func testLocationFromTheServersListNarrowsTheDeck() throws {
        signIn()
        XCTAssertEqual(topTitle(), "Backend Engineer")
        app.buttons["filters-chip"].tap()
        // The server's list, a state named with its country.
        switchOn(app.switches["filter:California, US"])
        app.buttons["filters-apply"].tap()
        expectation(for: NSPredicate(format: "label == %@", "iOS Engineer"), evaluatedWith: app.staticTexts.matching(identifier: "card-title").firstMatch)
        waitForExpectations(timeout: 10)
        XCTAssertTrue(app.buttons["filters-chip"].label.contains("1"), app.buttons["filters-chip"].label)
        app.buttons["skip-button"].tap()
        XCTAssertTrue(app.buttons["check-again-button"].waitForExistence(timeout: 10))
    }

    func testFullTimeOffersTheYearlyPresetsOnly() throws {
        signIn()
        XCTAssertEqual(topTitle(), "Backend Engineer")
        app.buttons["filters-chip"].tap()
        // Every stand-in posting pays $120k to $150k a year, so $150k+ keeps them all.
        let fullTime = app.switches["filter:Full-Time"]
        for _ in 0..<12 where !fullTime.exists { app.swipeUp() }
        switchOn(fullTime)
        let top = app.switches["filter:$150k+/yr"]
        for _ in 0..<12 where !top.exists { app.swipeUp() }
        XCTAssertFalse(app.segmentedControls["pay-unit"].exists, "Full-Time is paid by the year only")
        XCTAssertFalse(app.switches["filter:$25+/hr"].exists)
        switchOn(top)
        app.buttons["filters-apply"].tap()
        XCTAssertTrue(app.buttons["filters-chip"].label.contains("2"), app.buttons["filters-chip"].label)
        XCTAssertEqual(topTitle(), "Backend Engineer")
    }

    func testSwipeIsTheMainScreenWithFourTabs() throws {
        signIn()
        // Straight to the deck, with no tab tapped.
        XCTAssertEqual(topTitle(), "Backend Engineer")
        let names = app.tabBars.buttons.allElementsBoundByIndex.map(\.label)
        XCTAssertEqual(names, ["Swipe", "Auto Apply", "Documents", "Profile"])
    }

    func testAutoApplySwitchesSaveToTheServer() throws {
        signIn()
        _ = topTitle()
        tapTab("Auto Apply")
        let submit = app.switches["switch-submit-for-me"]
        XCTAssertTrue(submit.waitForExistence(timeout: 10))
        XCTAssertEqual(submit.value as? String, "1", "Submit for me is on until turned off")
        let inner = submit.switches.firstMatch
        if inner.exists { inner.tap() } else { submit.coordinate(withNormalizedOffset: CGVector(dx: 0.95, dy: 0.5)).tap() }
        var saved: [String: Bool] = [:]
        var state: [String: Any] = [:]
        for _ in 0..<40 {
            state = try server("GET", "/__state")
            saved = (state["auto_apply"] as? [String: Bool]) ?? [:]
            if saved["submit_for_me"] == false { break }
            Thread.sleep(forTimeInterval: 0.25)
        }
        XCTAssertEqual(saved["submit_for_me"], false, "Submit for me saved off")
        XCTAssertEqual(saved["tick_terms"], true, "terms boxes stay on")
        XCTAssertEqual(saved["submit_without_review"], false, "the other switches stay as they were")
        XCTAssertTrue(app.switches["switch-submit-without-review"].exists)
        XCTAssertTrue(app.switches["switch-create-account-for-me"].exists)
        XCTAssertEqual(saved["swipe_deck"], false, "the website's Swipe choice kept")
        XCTAssertEqual(state["auto_apply_saves"] as? Int, 1, "one tap, one save")
        expectation(for: NSPredicate(format: "value == '0'"), evaluatedWith: submit)
        waitForExpectations(timeout: 5)
    }

    func testStatisticsTab() throws {
        signIn()
        _ = topTitle()
        tapTab("Auto Apply")
        let applied = app.descendants(matching: .any).matching(identifier: "tile:Applied").firstMatch
        XCTAssertTrue(applied.waitForExistence(timeout: 10))
        waitFor(applied, label: "3")
        waitFor(app.descendants(matching: .any).matching(identifier: "tile:Heard back").firstMatch, label: "67%")
        waitFor(app.descendants(matching: .any).matching(identifier: "tile:Interview rate").firstMatch, label: "33%")
        waitFor(app.descendants(matching: .any).matching(identifier: "stage:Interviewing").firstMatch, label: "1")
        // A saved job counts as In progress, as in the web app's Tracker; there is no Saved row.
        waitFor(app.descendants(matching: .any).matching(identifier: "stage:In progress").firstMatch, label: "2")
        XCTAssertFalse(app.descendants(matching: .any).matching(identifier: "stage:Saved").firstMatch.exists)
    }

    func testSessionSurvivesARelaunchAndSignOutEndsIt() throws {
        signIn()
        XCTAssertEqual(topTitle(), "Backend Engineer")
        app.terminate()
        app.launchArguments = []
        app.launch()
        XCTAssertEqual(topTitle(), "Backend Engineer")
        tapTab("Profile")
        let signOut = app.buttons["sign-out-button"]
        XCTAssertTrue(signOut.waitForExistence(timeout: 10))
        signOut.tap()
        XCTAssertTrue(app.textFields["address-field"].waitForExistence(timeout: 10))
        XCTAssertEqual(try server("GET", "/__state")["tokens"] as? Int, 0)
    }

    func testEveryTabOpensInDarkMode() throws {
        XCUIDevice.shared.appearance = .dark
        signIn()
        XCTAssertEqual(topTitle(), "Backend Engineer")
        app.buttons["queue-button"].tap()
        XCTAssertTrue(app.staticTexts["queued-count"].waitForExistence(timeout: 10))
        tapTab("Auto Apply")
        XCTAssertTrue(app.descendants(matching: .any).matching(identifier: "tile:Applied").firstMatch.waitForExistence(timeout: 10))
        tapTab("Documents")
        XCTAssertTrue(app.webViews.staticTexts["HireLoop website"].waitForExistence(timeout: 20))
        tapTab("Profile")
        XCTAssertTrue(app.buttons["sign-out-button"].waitForExistence(timeout: 10))
        let shot = XCTAttachment(screenshot: app.screenshot())
        shot.name = "Dark mode"
        shot.lifetime = .keepAlways
        add(shot)
    }

    func testDocumentsTabShowsTheWebsite() throws {
        signIn()
        _ = topTitle()
        tapTab("Documents")
        let heading = app.webViews.staticTexts["HireLoop website"]
        XCTAssertTrue(heading.waitForExistence(timeout: 20))
        let link = app.webViews.links["Jobs page"]
        XCTAssertTrue(link.waitForExistence(timeout: 10))
        link.tap()
        let jobs = app.webViews.staticTexts["The Jobs page"]
        if !jobs.waitForExistence(timeout: 10), link.exists {
            // A tap that lands while the page is still settling can be lost; once more.
            link.tap()
        }
        XCTAssertTrue(jobs.waitForExistence(timeout: 15))
    }

    func testComingBackFromTheBackgroundLooksForNewMatches() throws {
        signIn()
        for title in ["Backend Engineer", "iOS Engineer", "Data Engineer", "Platform Engineer", "Site Reliability Engineer"] {
            expectation(for: NSPredicate(format: "label == %@", title), evaluatedWith: app.staticTexts.matching(identifier: "card-title").firstMatch)
            waitForExpectations(timeout: 10)
            let skip = app.buttons["skip-button"]
            expectation(for: NSPredicate(format: "isEnabled == true"), evaluatedWith: skip)
            waitForExpectations(timeout: 10)
            skip.tap()
        }
        let empty = app.staticTexts["empty-deck"]
        XCTAssertTrue(empty.waitForExistence(timeout: 15))
        XCTAssertEqual(empty.label, "You've seen every match for now.")
        // A scrape adds a posting while the app sits in the background.
        try server("POST", "/__post_job")
        XCUIDevice.shared.press(.home)
        Thread.sleep(forTimeInterval: 1)
        app.activate()
        XCTAssertEqual(topTitle(), "Mobile Platform Engineer")
    }

    func testVoiceOverReadsWhyItMatchesInWords() throws {
        signIn()
        XCTAssertEqual(topTitle(), "Backend Engineer")
        let card = app.otherElements["swipe-card"].firstMatch
        for label in ["Matches: Python", "Missing: 5 years of Go"] {
            let row = card.descendants(matching: .any).matching(NSPredicate(format: "label == %@", label)).firstMatch
            XCTAssertTrue(row.waitForExistence(timeout: 10), label)
        }
    }

    func testLargestTextKeepsTheCardAndButtonsUsable() throws {
        app.terminate()
        app.launchArguments = ["-uitest-reset", "-UIPreferredContentSizeCategoryName", "UICTContentSizeCategoryAccessibilityXXXL"]
        app.launch()
        signIn()
        XCTAssertEqual(topTitle(), "Backend Engineer")
        XCTAssertTrue(app.staticTexts.matching(identifier: "card-title").firstMatch.isHittable, "the title is inside the card, not pushed out")
        let queue = app.buttons["queue-button"]
        XCTAssertTrue(queue.isHittable)
        queue.tap()
        expectation(for: NSPredicate(format: "label == %@", "iOS Engineer"), evaluatedWith: app.staticTexts.matching(identifier: "card-title").firstMatch)
        waitForExpectations(timeout: 10)
        let shot = XCTAttachment(screenshot: app.screenshot())
        shot.name = "Largest text"
        shot.lifetime = .keepAlways
        add(shot)
    }
}
