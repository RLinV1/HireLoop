import Foundation

public enum Swipe: Equatable, Sendable { case right, left }

/// What the deck needs from the server; `HireLoopAPI` behind it in the app, a fake in tests.
public protocol DeckSource: Sendable {
    func matches() async throws -> [JobCard]
    func queue(_ jobId: String) async throws -> ApplicationStage
    func dequeue(_ jobId: String) async throws
    func pass(_ jobId: String) async throws -> ApplicationStage
    func unpass(_ jobId: String) async throws
}

/// The API as a deck's source for one applicant. `postedWithin` and
/// `filters` are read at each refill, so a new choice applies from the next `restart()`.
public struct APIDeckSource: DeckSource {
    let api: HireLoopAPI
    let applicantId: String
    let size: Int
    let postedWithin: @Sendable () -> Int?
    let filters: @Sendable () -> DeckFilters

    public init(
        api: HireLoopAPI, applicantId: String, size: Int = 20,
        postedWithin: @escaping @Sendable () -> Int? = { nil },
        filters: @escaping @Sendable () -> DeckFilters = { DeckFilters() }
    ) {
        self.api = api
        self.applicantId = applicantId
        self.size = size
        self.postedWithin = postedWithin
        self.filters = filters
    }

    public func matches() async throws -> [JobCard] {
        try await api.matches(applicantId: applicantId, size: size, postedWithin: postedWithin(), filters: filters())
    }
    public func queue(_ jobId: String) async throws -> ApplicationStage { try await api.queue(applicantId: applicantId, jobId: jobId) }
    public func dequeue(_ jobId: String) async throws { try await api.dequeue(applicantId: applicantId, jobId: jobId) }
    public func pass(_ jobId: String) async throws -> ApplicationStage { try await api.pass(applicantId: applicantId, jobId: jobId) }
    public func unpass(_ jobId: String) async throws { try await api.unpass(applicantId: applicantId, jobId: jobId) }
}

public struct DeckState: Equatable, Sendable {
    /// Top card first.
    public var cards: [JobCard] = []
    public var loading = false
    /// The server has no more matches (until the next refresh).
    public var exhausted = false
    /// A sentence for the user, cleared by `SwipeDeck.clearMessage()`.
    public var message: String?
    /// Why the last load of matches failed, until one works: the empty deck
    /// says it, after the message's toast has gone.
    public var loadError: String?
    /// The last swipe the server took, if it can be taken back. Nil while a
    /// swipe is still being written, so Undo never takes back an older one.
    public var undo: UndoableSwipe?
    /// Right swipes the server queued this session.
    public var queuedCount = 0
    public var writing = 0

    public init() {}

    /// Nothing to swipe and nothing coming: what the app checks when it
    /// comes back to the front, to look for new matches.
    public var needsReload: Bool { cards.isEmpty && !loading && writing == 0 }
}

public struct UndoableSwipe: Equatable, Sendable {
    public var card: JobCard
    public var direction: Swipe
}

/// First come, first served, one at a time, on the main actor.
@MainActor
final class SerialLock {
    private var busy = false
    private var waiters: [CheckedContinuation<Void, Never>] = []

    func run<T>(_ body: () async -> T) async -> T {
        if busy {
            await withCheckedContinuation { waiters.append($0) }
        } else {
            busy = true
        }
        defer {
            if waiters.isEmpty { busy = false } else { waiters.removeFirst().resume() }
        }
        return await body()
    }
}

/// The swipe screen's state: a deck of the applicant's best matches. A right
/// swipe queues the job for auto apply (the extension fills it later, and
/// the applicant submits); a left swipe skips it. The card leaves the deck at
/// once; when the server refuses or can't be reached, it comes back on top
/// with the reason. The last swipe can be undone.
@MainActor
public final class SwipeDeck {
    public private(set) var state = DeckState() {
        didSet { if state != oldValue { onChange?(state) } }
    }
    /// Called on the main actor after each change.
    public var onChange: ((DeckState) -> Void)?

    private let source: DeckSource
    private let refillBelow: Int
    /// Every job shown this session: a refill never deals one twice.
    private var seen = Set<String>()
    private let refills = SerialLock()
    /// One server write at a time, in the order the swipes were made: a fast
    /// second swipe waits for the first, and Undo waits for every swipe
    /// before it, so it always takes back the last one.
    private let writes = SerialLock()
    /// The last swipe the server took, read and written only inside `writes`.
    /// A swipe that failed changed nothing, so this one stays undoable.
    private var lastWritten: UndoableSwipe?
    private var started = 0
    private var landed = 0

    public init(source: DeckSource, refillBelow: Int = 3) {
        self.source = source
        self.refillBelow = refillBelow
    }

    public func load() async { await refill(force: true) }

    /// Deals a new deck, as after a new Date Posted choice: the cards shown
    /// and not swiped go, and may come back if they still match.
    public func restart() async {
        await writes.run {
            await refills.run {
                seen.removeAll()
                state.cards = []
                state.exhausted = false
            }
        }
        await refill(force: true)
    }

    public func swipe(_ direction: Swipe) async {
        // The card leaves at once, before any wait, so the next swipe takes the next card.
        guard let card = state.cards.first else { return }
        // One change, so no screen ever sees the next card with the old Undo.
        var next = state
        next.cards.removeFirst()
        next.undo = nil
        next.writing += 1
        state = next
        started += 1
        await writes.run {
            await send(card, direction)
            landed += 1
            state.writing -= 1
            state.undo = state.writing == 0 ? lastWritten : nil
        }
        if state.cards.count < refillBelow { await refill(force: false) }
    }

    private func send(_ card: JobCard, _ direction: Swipe) async {
        do {
            let written: ApplicationStage
            if direction == .right {
                written = try await source.queue(card.id)
            } else {
                written = try await source.pass(card.id)
            }
            let stage = written.stage
            let changed = (direction == .right && stage == Stages.queued) || (direction == .left && stage == Stages.skipped)
            lastWritten = changed ? UndoableSwipe(card: card, direction: direction) : nil
            if direction == .right && changed { state.queuedCount += 1 }
            state.message = changed ? nil : SwipeDeck.alreadyMessage(card, stage)
        } catch let e as ApiError {
            if e.status == 404 {
                // The job closed, or auto apply can't fill it: nothing to retry.
                state.message = e.message
            } else {
                putBack(card, e.message)
            }
        } catch {
            putBack(card, Unreachable.message)
        }
    }

    /// Takes back the last swipe: the job leaves the queue (or stops being skipped) and returns on top.
    public func undo() async {
        await writes.run {
            guard let last = lastWritten else { return }
            do {
                if last.direction == .right {
                    try await source.dequeue(last.card.id)
                } else {
                    try await source.unpass(last.card.id)
                }
                state.cards.insert(last.card, at: 0)
                lastWritten = nil
                state.undo = nil
                if last.direction == .right { state.queuedCount -= 1 }
            } catch let e as ApiError {
                // A 409: the extension already started this job, so it stays.
                lastWritten = nil
                state.undo = nil
                state.message = e.message
            } catch {
                // The server wasn't reached, so nothing changed: Undo stays, to try again.
                state.message = Unreachable.message
            }
        }
    }

    public func clearMessage() { state.message = nil }

    private func putBack(_ card: JobCard, _ why: String) {
        state.cards.insert(card, at: 0)
        state.message = why
    }

    static func alreadyMessage(_ card: JobCard, _ stage: String) -> String {
        switch stage {
        case Stages.queued, Stages.needsYou: return "\(card.title) at \(card.company) is already in your queue."
        case Stages.inProgress: return "You started applying to \(card.title) at \(card.company)."
        case Stages.skipped: return "You skipped \(card.title) at \(card.company) before."
        default: return "You already applied to \(card.title) at \(card.company)."
        }
    }

    static let noExperience = "Add your experience in HireLoop first. Your matches are scored against it."

    private func failed(_ why: String) {
        state.loading = false
        state.message = why
        state.loadError = why
    }

    private func refill(force: Bool) async {
        await refills.run {
            if !force && (state.exhausted || state.cards.count >= refillBelow) { return }
            state.loading = true
            state.exhausted = false
            do {
                let landedBefore = landed
                let fresh = try await source.matches().filter { seen.insert($0.id).inserted }
                state.cards += fresh
                state.loading = false
                state.exhausted = fresh.isEmpty && started == landedBefore
                state.loadError = nil
            } catch let e as ApiError {
                failed(e.status == 404 ? SwipeDeck.noExperience : e.message)
            } catch {
                failed(Unreachable.message)
            }
        }
    }
}
