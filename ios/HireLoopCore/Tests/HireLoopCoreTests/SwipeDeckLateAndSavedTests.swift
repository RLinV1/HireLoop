import Foundation
import XCTest
@testable import HireLoopCore

/// A server that answers the matches as they stand when the read reaches it:
/// the first three jobs not yet queued or skipped. The next write, or the
/// next read of the matches, can be held at a `Gate`.
final class LiveDeckSource: DeckSource, @unchecked Sendable {
    private let lock = NSLock()
    private let jobs: [String]
    private var stages: [String: String] = [:]
    private var _log: [String] = []
    private var _fail: Error?
    private var _holdWrites: Gate?
    private var _holdMatches: Gate?
    private var _waiting = 0

    init(_ jobs: [String]) { self.jobs = jobs }

    var log: [String] { lock.withLock { _log } }
    /// Requests held at a gate right now.
    var waiting: Int { lock.withLock { _waiting } }
    var fail: Error? {
        get { lock.withLock { _fail } }
        set { lock.withLock { _fail = newValue } }
    }
    /// Every write waits for `gate` until it opens.
    func holdWrites(_ gate: Gate) { lock.withLock { _holdWrites = gate } }
    /// The next read of the matches waits for `gate`.
    func holdMatches(_ gate: Gate) { lock.withLock { _holdMatches = gate } }

    private func hold(_ gate: Gate?) async {
        guard let gate else { return }
        lock.withLock { _waiting += 1 }
        await gate.wait()
        lock.withLock { _waiting -= 1 }
    }

    private func takeFailure() throws {
        if let e = lock.withLock({ () -> Error? in defer { _fail = nil }; return _fail }) { throw e }
    }

    func matches() async throws -> [JobCard] {
        try takeFailure()
        let gate = lock.withLock { () -> Gate? in defer { _holdMatches = nil }; return _holdMatches }
        await hold(gate)
        return lock.withLock {
            _log.append("matches")
            return jobs.filter { stages[$0] == nil }.prefix(3).map { JobCard(id: $0, title: "Job \($0)", company: "Co \($0)") }
        }
    }

    private func write(_ verb: String, _ jobId: String, _ stage: String?) async throws -> ApplicationStage {
        try takeFailure()
        let gate = lock.withLock { _holdWrites }
        await hold(gate)
        return lock.withLock {
            _log.append("\(verb) \(jobId)")
            stages[jobId] = stage
            return ApplicationStage(jobId: jobId, stage: stage ?? "")
        }
    }

    func set(_ jobId: String, _ stage: String) { lock.withLock { stages[jobId] = stage } }

    func stage(_ jobId: String) async throws -> String? {
        try takeFailure()
        return lock.withLock { stages[jobId] }
    }

    func queue(_ jobId: String) async throws -> ApplicationStage { try await write("queue", jobId, Stages.queued) }
    func dequeue(_ jobId: String) async throws { _ = try await write("dequeue", jobId, nil) }
    func pass(_ jobId: String) async throws -> ApplicationStage { try await write("pass", jobId, Stages.skipped) }
    func unpass(_ jobId: String) async throws { _ = try await write("unpass", jobId, nil) }
}

/// Lets the main actor run until `done()` holds (or about two seconds pass).
@MainActor
func until(_ done: () -> Bool) async {
    for _ in 0..<2000 where !done() {
        await Task.yield()
        try? await Task.sleep(nanoseconds: 1_000_000)
    }
}

@MainActor
final class SwipeDeckLateSwipeTests: XCTestCase {
    func testALoadWhileSwipesAreOnTheirWayIsNotTheEndOfTheMatches() async {
        let server = LiveDeckSource(["a", "b", "c", "d", "e", "f"])
        let deck = SwipeDeck(source: server)
        await deck.load()
        let slow = Gate()
        server.holdWrites(slow)
        // Three swipes faster than the server answers: the deck is empty, all three on their way.
        let swipes = (0..<3).map { _ in Task { await deck.swipe(.right) } }
        await until { deck.state.writing == 3 && server.waiting == 1 }
        XCTAssertTrue(deck.state.cards.isEmpty)
        XCTAssertEqual(deck.state.writing, 3)
        XCTAssertFalse(deck.state.needsReload, "the swipes' landing refills the deck")

        // Check again: the server still lists a, b and c, all shown already.
        await deck.load()
        XCTAssertTrue(deck.state.cards.isEmpty)
        XCTAssertFalse(deck.state.exhausted, "a page of jobs just swiped is not the end of the matches")

        slow.open()
        for s in swipes { await s.value }
        // Once they landed, the deck refilled with what the server has left.
        XCTAssertEqual(deck.state.cards.map(\.id), ["d", "e", "f"])
        XCTAssertFalse(deck.state.exhausted)
        XCTAssertEqual(deck.state.writing, 0)
    }

    func testASecondRefillAfterTheDeckFilledDoesNotEndTheMatches() async {
        let server = LiveDeckSource(["a", "b", "c", "d", "e", "f", "g", "h"])
        let deck = SwipeDeck(source: server)
        await deck.load()
        // a's refill waits on a slow server; b lands meanwhile and asks for one too.
        let slow = Gate()
        server.holdMatches(slow)
        let first = Task { await deck.swipe(.left) }
        await until { server.waiting == 1 }
        let second = Task { await deck.swipe(.left) }
        await until { server.log.contains("pass b") }
        XCTAssertEqual(deck.state.cards.map(\.id), ["c"])
        slow.open()
        await first.value
        await second.value
        XCTAssertEqual(deck.state.cards.map(\.id), ["c", "d", "e"])
        // b's refill found the deck full and read nothing, so the deck isn't marked done.
        XCTAssertFalse(deck.state.exhausted)
        XCTAssertEqual(server.log.filter { $0 == "matches" }.count, 2)
        await deck.swipe(.left)
        XCTAssertEqual(deck.state.cards.map(\.id), ["d", "e", "f"])
    }

    func testTheLastSwipeLandingWithNothingLeftEndsTheMatches() async {
        let server = LiveDeckSource(["a", "b"])
        let deck = SwipeDeck(source: server)
        await deck.load()
        let slow = Gate()
        server.holdWrites(slow)
        let swipes = (0..<2).map { _ in Task { await deck.swipe(.right) } }
        await until { deck.state.writing == 2 }
        slow.open()
        for s in swipes { await s.value }
        XCTAssertTrue(deck.state.cards.isEmpty)
        XCTAssertTrue(deck.state.exhausted)
        XCTAssertTrue(deck.state.needsReload)
    }
}

@MainActor
final class SavedDeckTests: XCTestCase {
    func testUnsentSwipesAreSavedAndSentInOrderByTheNextDeck() async {
        let before = LiveDeckSource(["a", "b", "c", "d", "e"])
        let deck = SwipeDeck(source: before)
        var saves: [SavedDeck] = []
        deck.onSave = { saves.append($0) }
        await deck.load()
        let never = Gate()
        before.holdWrites(never)
        let one = Task { await deck.swipe(.right) }
        let two = Task { await deck.swipe(.left) }
        await until { deck.saved.unsent.count == 2 }
        XCTAssertEqual(deck.saved.unsent.map(\.card.id), ["a", "b"])
        XCTAssertEqual(deck.saved.unsent.map(\.direction), [.right, .left])
        XCTAssertEqual(saves.last, deck.saved, "the app is handed each change")

        // The app is killed here: the server never got either swipe. The next launch's deck sends them.
        let server = LiveDeckSource(["a", "b", "c", "d", "e"])
        let next = SwipeDeck(source: server, saved: deck.saved)
        var nextSaves: [SavedDeck] = []
        next.onSave = { nextSaves.append($0) }
        await next.load()
        XCTAssertEqual(server.log, ["queue a", "pass b", "matches"], "sent in swipe order, before the deal")
        XCTAssertEqual(next.state.cards.map(\.id), ["c", "d", "e"])
        XCTAssertEqual(next.state.undo, UndoableSwipe(card: deck.saved.unsent[1].card, direction: .left))
        XCTAssertEqual(next.state.queuedCount, 1)
        XCTAssertEqual(next.state.message, "Sent 2 swipes from before.")
        XCTAssertEqual(next.saved.unsent, [])
        XCTAssertEqual(nextSaves.last?.unsent, [])

        never.open()
        await one.value
        await two.value
    }

    func testUndoOutlivesAKill() async {
        let before = LiveDeckSource(["a", "b", "c", "d"])
        let deck = SwipeDeck(source: before)
        await deck.load()
        await deck.swipe(.right)
        XCTAssertEqual(deck.saved, SavedDeck(undo: UndoableSwipe(card: cards("a")[0], direction: .right)))

        let next = SwipeDeck(source: before, saved: deck.saved)
        XCTAssertEqual(next.state.undo?.card.id, "a", "Undo is offered at once")
        await next.load()
        XCTAssertEqual(next.state.cards.map(\.id), ["b", "c", "d"])
        XCTAssertNil(next.state.message, "nothing was sent again, so nothing is said")
        await next.undo()
        XCTAssertEqual(next.state.cards.map(\.id), ["a", "b", "c", "d"])
        XCTAssertEqual(before.log.last, "dequeue a")
        XCTAssertEqual(next.state.queuedCount, 0, "a swipe from before this launch never counts below zero")
        XCTAssertNil(next.state.undo)
        XCTAssertTrue(next.saved.isEmpty)
    }

    func testAJobChangedOnTheWebsiteSinceTheKillIsLeftAsItIs() async {
        let server = LiveDeckSource(["a", "b", "c", "d"])
        server.set("a", Stages.saved)
        server.set("b", Stages.applied)
        let saved = SavedDeck(unsent: [
            UndoableSwipe(card: cards("b")[0], direction: .right),
            UndoableSwipe(card: cards("a")[0], direction: .left),
        ])
        let deck = SwipeDeck(source: server, saved: saved)
        await deck.load()
        XCTAssertEqual(server.log, ["matches"])
        XCTAssertEqual(deck.state.message, SwipeDeck.alreadyMessage(cards("a")[0], Stages.saved))
        XCTAssertNil(deck.state.undo)
        XCTAssertTrue(deck.saved.isEmpty)
    }

    func testASwipeTheServerHadAlreadyTakenIsNotSentAgainOrCounted() async {
        let server = LiveDeckSource(["a", "b", "c", "d"])
        server.set("a", Stages.queued)
        let saved = SavedDeck(unsent: [
            UndoableSwipe(card: cards("a")[0], direction: .right),
            UndoableSwipe(card: cards("b")[0], direction: .left),
        ])
        let deck = SwipeDeck(source: server, saved: saved)
        await deck.load()
        XCTAssertEqual(server.log, ["pass b", "matches"])
        XCTAssertEqual(deck.state.message, "Sent 1 swipe from before.")
    }

    func testAnUnsentSwipeThatStillCantReachTheServerComesBackOnTop() async {
        let server = LiveDeckSource(["a", "b", "c", "d"])
        server.fail = Unreachable()
        let saved = SavedDeck(unsent: [UndoableSwipe(card: cards("a")[0], direction: .right)])
        let deck = SwipeDeck(source: server, saved: saved)
        await deck.load()
        XCTAssertEqual(deck.state.cards.map(\.id), ["a", "b", "c"], "the card is back once, beside the new deal")
        XCTAssertEqual(deck.state.message, Unreachable.message)
        XCTAssertNil(deck.state.undo)
        XCTAssertTrue(deck.saved.isEmpty, "the card is on the deck again, to swipe again")
    }

    func testTheUndoBeforeStaysWhenTheUnsentSwipeFails() async {
        let server = LiveDeckSource(["a", "b", "c", "d"])
        let saved = SavedDeck(
            unsent: [UndoableSwipe(card: cards("b")[0], direction: .left)],
            undo: UndoableSwipe(card: cards("a")[0], direction: .right)
        )
        let deck = SwipeDeck(source: server, saved: saved)
        XCTAssertNil(deck.state.undo, "Undo waits for the unsent swipe")
        server.fail = Unreachable()
        await deck.load()
        XCTAssertEqual(deck.state.undo?.card.id, "a")
        XCTAssertEqual(deck.saved.undo?.card.id, "a")
    }

    func testReplayRunsOnceWhenLoadAndRestartRace() async {
        let server = LiveDeckSource(["a", "b", "c", "d"])
        let saved = SavedDeck(unsent: [UndoableSwipe(card: cards("a")[0], direction: .right)])
        let deck = SwipeDeck(source: server, saved: saved)
        async let loaded: Void = deck.load()
        async let restarted: Void = deck.restart()
        _ = await (loaded, restarted)
        XCTAssertEqual(server.log.filter { $0.hasPrefix("queue") }, ["queue a"])
        XCTAssertFalse(deck.state.cards.contains { $0.id == "a" })
    }

}

/// The saved form on its own: plain values, no deck.
final class SavedDeckFormTests: XCTestCase {
    func testTheSavedFormBelongsToOneAccount() throws {
        var card = JobCard(id: "j1", title: "Engineer", company: "Acme")
        card.applyUrl = "https://jobs.example.com/1"
        card.locationLabel = "Austin, TX"
        card.salaryMin = 100_000
        card.match = 87
        card.highlights = [Highlight(text: "Swift"), Highlight(text: "Go", met: false)]
        let deck = SavedDeck(unsent: [UndoableSwipe(card: card, direction: .left)], undo: UndoableSwipe(card: card, direction: .right))
        let owner = SavedDeck.owner(server: "https://hire.example.com", applicantId: "u1")
        let data = try XCTUnwrap(deck.encoded(owner: owner))
        XCTAssertEqual(SavedDeck.decode(data, owner: owner), deck, "the card reads back whole")
        XCTAssertTrue(SavedDeck.decode(data, owner: SavedDeck.owner(server: "https://hire.example.com", applicantId: "u2")).isEmpty)
        XCTAssertTrue(SavedDeck.decode(data, owner: SavedDeck.owner(server: "https://other.example.com", applicantId: "u1")).isEmpty)
        XCTAssertTrue(SavedDeck.decode(Data("not json".utf8), owner: owner).isEmpty)
        XCTAssertTrue(SavedDeck.decode(nil, owner: owner).isEmpty)
        XCTAssertNil(SavedDeck().encoded(owner: owner), "nothing to keep saves nothing")
    }

    func testAnUndoSavedOverADayAgoIsDroppedAndItsUnsentSwipesAreKept() throws {
        let deck = SavedDeck(
            unsent: [UndoableSwipe(card: JobCard(id: "b", title: "", company: ""), direction: .left)],
            undo: UndoableSwipe(card: JobCard(id: "a", title: "", company: ""), direction: .right)
        )
        let then = Date(timeIntervalSince1970: 1_000)
        let data = try XCTUnwrap(deck.encoded(owner: "o", now: then))
        XCTAssertEqual(SavedDeck.decode(data, owner: "o", now: then + 24 * 60 * 60), deck)
        let late = SavedDeck.decode(data, owner: "o", now: then + 24 * 60 * 60 + 1)
        XCTAssertNil(late.undo)
        XCTAssertEqual(late.unsent, deck.unsent)

        var older = try XCTUnwrap(JSONSerialization.jsonObject(with: data) as? [String: Any])
        older["savedAt"] = nil
        XCTAssertNil(SavedDeck.decode(try JSONSerialization.data(withJSONObject: older), owner: "o", now: then).undo)
    }

    func testTheSavedFormKeepsTheNewestHundred() throws {
        let many = (0..<150).map { UndoableSwipe(card: JobCard(id: "j\($0)", title: "", company: ""), direction: .right) }
        let owner = SavedDeck.owner(server: "https://hire.example.com", applicantId: "u1")
        let data = try XCTUnwrap(SavedDeck(unsent: many).encoded(owner: owner))
        let back = SavedDeck.decode(data, owner: owner)
        XCTAssertEqual(back.unsent.count, 100)
        XCTAssertEqual(back.unsent.first?.card.id, "j50")
    }

    func testAJobCardEncodesWithTheServersKeys() throws {
        var card = JobCard(id: "j1", title: "Engineer", company: "Acme")
        card.companyDomain = "acme.com"
        let json = try XCTUnwrap(String(data: JSONEncoder().encode(card), encoding: .utf8))
        XCTAssertTrue(json.contains("\"company_domain\":\"acme.com\""))
    }
}
