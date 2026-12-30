import XCTest
@testable import HireLoopCore

/// A server in memory. `gate` holds a write until it is opened, to test the order of writes.
final class FakeDeckSource: DeckSource, @unchecked Sendable {
    private let lock = NSLock()
    var pages: [[JobCard]]
    var stages: [String: String] = [:]
    var failNext: Error?
    var log: [String] = []

    init(_ pages: [[JobCard]]) { self.pages = pages }

    private func take() throws {
        try lock.withLock {
            if let e = failNext { failNext = nil; throw e }
        }
    }

    func matches() async throws -> [JobCard] {
        try take()
        return lock.withLock { pages.isEmpty ? [] : pages.removeFirst() }
    }

    func stage(_ jobId: String) async throws -> String? {
        try take()
        return lock.withLock { stages[jobId] }
    }

    func queue(_ jobId: String) async throws -> ApplicationStage {
        try take()
        return lock.withLock {
            log.append("queue \(jobId)")
            let stage = stages[jobId] ?? Stages.queued
            stages[jobId] = stage
            return ApplicationStage(jobId: jobId, stage: stage)
        }
    }

    func dequeue(_ jobId: String) async throws {
        try take()
        lock.withLock { log.append("dequeue \(jobId)"); stages[jobId] = nil }
    }

    func pass(_ jobId: String) async throws -> ApplicationStage {
        try take()
        return lock.withLock {
            log.append("pass \(jobId)")
            let stage = stages[jobId] ?? Stages.skipped
            stages[jobId] = stage
            return ApplicationStage(jobId: jobId, stage: stage)
        }
    }

    func unpass(_ jobId: String) async throws {
        try take()
        lock.withLock { log.append("unpass \(jobId)"); stages[jobId] = nil }
    }
}

func cards(_ ids: String...) -> [JobCard] { ids.map { JobCard(id: $0, title: "Job \($0)", company: "Co \($0)") } }

@MainActor
final class SwipeDeckTests: XCTestCase {
    func testRightSwipeQueuesAndUndoTakesItBack() async {
        let src = FakeDeckSource([cards("a", "b", "c", "d")])
        let deck = SwipeDeck(source: src)
        await deck.load()
        XCTAssertEqual(deck.state.cards.map(\.id), ["a", "b", "c", "d"])
        await deck.swipe(.right)
        XCTAssertEqual(deck.state.cards.map(\.id), ["b", "c", "d"])
        XCTAssertEqual(deck.state.queuedCount, 1)
        XCTAssertEqual(deck.state.undo?.card.id, "a")
        await deck.undo()
        XCTAssertEqual(deck.state.cards.first?.id, "a")
        XCTAssertEqual(deck.state.queuedCount, 0)
        XCTAssertNil(deck.state.undo)
        XCTAssertEqual(src.log, ["queue a", "dequeue a"])
    }

    func testLeftSwipeSkips() async {
        let src = FakeDeckSource([cards("a", "b", "c", "d")])
        let deck = SwipeDeck(source: src)
        await deck.load()
        await deck.swipe(.left)
        XCTAssertEqual(deck.state.undo?.direction, .left)
        await deck.undo()
        XCTAssertEqual(src.log, ["pass a", "unpass a"])
    }

    func testAlreadyQueuedNoUndo() async {
        let src = FakeDeckSource([cards("a", "b", "c", "d")])
        src.stages["a"] = Stages.applied
        let deck = SwipeDeck(source: src)
        await deck.load()
        await deck.swipe(.left)
        XCTAssertNil(deck.state.undo)
        XCTAssertEqual(deck.state.message, "You already applied to Job a at Co a.")
    }

    func testASwipeThatChangedNothingKeepsTheEarlierUndo() async {
        let src = FakeDeckSource([cards("a", "b", "c", "d")])
        src.stages["b"] = Stages.needsYou
        let deck = SwipeDeck(source: src)
        await deck.load()
        await deck.swipe(.left)
        XCTAssertEqual(deck.state.undo?.card.id, "a")
        await deck.swipe(.right)
        XCTAssertEqual(deck.state.message, SwipeDeck.alreadyMessage(cards("b")[0], Stages.needsYou))
        // b was already in the queue, so a's skip is still the one to take back (as on Android).
        XCTAssertEqual(deck.state.undo?.card.id, "a")
        XCTAssertEqual(deck.state.undo?.direction, .left)
        await deck.undo()
        XCTAssertEqual(deck.state.cards.first?.id, "a")
        XCTAssertEqual(src.log, ["pass a", "queue b", "unpass a"])
    }

    func testUnreachablePutsTheCardBack() async {
        let src = FakeDeckSource([cards("a", "b", "c", "d")])
        let deck = SwipeDeck(source: src)
        await deck.load()
        src.failNext = Unreachable()
        await deck.swipe(.right)
        XCTAssertEqual(deck.state.cards.first?.id, "a")
        XCTAssertEqual(deck.state.message, Unreachable.message)
        XCTAssertEqual(deck.state.queuedCount, 0)
    }

    func testA404DropsTheCardWithTheServersSentence() async {
        let src = FakeDeckSource([cards("a", "b", "c", "d")])
        let deck = SwipeDeck(source: src)
        await deck.load()
        src.failNext = ApiError(status: 404, message: "That job closed.")
        await deck.swipe(.right)
        XCTAssertEqual(deck.state.cards.first?.id, "b")
        XCTAssertEqual(deck.state.message, "That job closed.")
    }

    func testUndoKeptWhenOffline() async {
        let src = FakeDeckSource([cards("a", "b", "c", "d")])
        let deck = SwipeDeck(source: src)
        await deck.load()
        await deck.swipe(.right)
        src.failNext = Unreachable()
        await deck.undo()
        XCTAssertEqual(deck.state.undo?.card.id, "a")
        src.failNext = ApiError(status: 409, message: "The extension already started this job.")
        await deck.undo()
        XCTAssertNil(deck.state.undo)
        XCTAssertEqual(deck.state.message, "The extension already started this job.")
    }

    func testRefillsBelowThreeAndNeverDealsTwice() async {
        let src = FakeDeckSource([cards("a", "b", "c"), cards("c", "d")])
        let deck = SwipeDeck(source: src)
        await deck.load()
        await deck.swipe(.right)
        XCTAssertEqual(deck.state.cards.map(\.id), ["b", "c", "d"])
        await deck.swipe(.right)
        await deck.swipe(.right)
        await deck.swipe(.right)
        XCTAssertTrue(deck.state.cards.isEmpty)
        XCTAssertTrue(deck.state.exhausted)
    }

    func testNoExperienceMessage() async {
        let src = FakeDeckSource([])
        src.failNext = ApiError(status: 404, message: "Profile not found")
        let deck = SwipeDeck(source: src)
        await deck.load()
        XCTAssertEqual(deck.state.message, "Add your experience in HireLoop first. Your matches are scored against it.")
    }

    func testRestartDealsAgain() async {
        let src = FakeDeckSource([cards("a", "b", "c", "d"), cards("a", "e", "f")])
        let deck = SwipeDeck(source: src)
        await deck.load()
        await deck.restart()
        XCTAssertEqual(deck.state.cards.map(\.id), ["a", "e", "f"])
    }

    func testFastSwipesWriteInOrderAndUndoTakesTheLast() async {
        let src = FakeDeckSource([cards("a", "b", "c", "d", "e")])
        let deck = SwipeDeck(source: src)
        await deck.load()
        // Both start on the main actor in order; the second waits for the first's write.
        let one = Task { await deck.swipe(.right) }
        let two = Task { await deck.swipe(.left) }
        await one.value
        await two.value
        XCTAssertEqual(src.log, ["queue a", "pass b"])
        await deck.undo()
        XCTAssertEqual(src.log.last, "unpass b")
        XCTAssertEqual(deck.state.cards.first?.id, "b")
    }

    func testAFailedSwipeKeepsTheSwipeBeforeItUndoable() async {
        let src = FakeDeckSource([cards("a", "b", "c", "d")])
        let deck = SwipeDeck(source: src)
        await deck.load()
        await deck.swipe(.right)
        src.failNext = Unreachable()
        await deck.swipe(.left)
        // b changed nothing at the server and is back on top; a is still the last swipe it took.
        XCTAssertEqual(deck.state.cards.first?.id, "b")
        XCTAssertEqual(deck.state.undo?.card.id, "a")
        await deck.undo()
        XCTAssertEqual(src.log, ["queue a", "dequeue a"])
        XCTAssertEqual(deck.state.cards.map(\.id), ["a", "b", "c", "d"])
        XCTAssertEqual(deck.state.queuedCount, 0)
    }

    func testUndoIsOffWhileASwipeIsBeingWritten() async {
        let src = FakeDeckSource([cards("a", "b", "c", "d")])
        let deck = SwipeDeck(source: src)
        await deck.load()
        await deck.swipe(.right)
        XCTAssertEqual(deck.state.undo?.card.id, "a")
        var undoDuringWrite: [String?] = []
        deck.onChange = { state in if state.cards.first?.id == "c" { undoDuringWrite.append(state.undo?.card.id) } }
        await deck.swipe(.left)
        XCTAssertEqual(undoDuringWrite.first ?? "none", nil, "Undo can't take back a while b is being written")
        XCTAssertEqual(deck.state.undo?.card.id, "b")
    }

    func testAFailedLoadKeepsItsReasonForTheEmptyDeck() async {
        let src = FakeDeckSource([cards("a")])
        src.failNext = Unreachable()
        let deck = SwipeDeck(source: src)
        await deck.load()
        deck.clearMessage()
        XCTAssertNil(deck.state.message)
        XCTAssertEqual(deck.state.loadError, Unreachable.message, "the toast went; the empty deck still says why")
        XCTAssertFalse(deck.state.exhausted)
        XCTAssertTrue(deck.state.needsReload)
        await deck.load()
        XCTAssertNil(deck.state.loadError)
        XCTAssertFalse(deck.state.needsReload)
    }

    func testNoExperienceStaysOnTheEmptyDeck() async {
        let src = FakeDeckSource([])
        src.failNext = ApiError(status: 404, message: "Profile not found")
        let deck = SwipeDeck(source: src)
        await deck.load()
        deck.clearMessage()
        XCTAssertEqual(deck.state.loadError, "Add your experience in HireLoop first. Your matches are scored against it.")
    }

    func testNeedsReloadOnlyWhenTheDeckIsEmptyAndIdle() async {
        var state = DeckState()
        XCTAssertTrue(state.needsReload)
        state.loading = true
        XCTAssertFalse(state.needsReload)
        state.loading = false
        state.cards = cards("a")
        XCTAssertFalse(state.needsReload)
    }

    func testOnChangeFires() async {
        let src = FakeDeckSource([cards("a")])
        let deck = SwipeDeck(source: src)
        var seen = 0
        deck.onChange = { _ in seen += 1 }
        await deck.load()
        XCTAssertGreaterThan(seen, 0)
    }
}
