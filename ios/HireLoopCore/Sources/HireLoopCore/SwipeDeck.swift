import Foundation

public enum Swipe: String, Codable, Equatable, Sendable { case right, left }

/// What the deck needs from the server; `HireLoopAPI` behind it in the app, a fake in tests.
public protocol DeckSource: Sendable {
    func matches() async throws -> [JobCard]
    func stage(_ jobId: String) async throws -> String?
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
    public func stage(_ jobId: String) async throws -> String? { try await api.stage(applicantId: applicantId, jobId: jobId) }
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
    /// Swipes made and not yet written; their landing refills the deck, so
    /// the empty deck shows the spinner meanwhile.
    public var writing = 0

    public init() {}

    /// Nothing to swipe and nothing coming: what the app checks when it
    /// comes back to the front, to look for new matches.
    public var needsReload: Bool { cards.isEmpty && !loading && writing == 0 }
}

public struct UndoableSwipe: Codable, Equatable, Sendable {
    public var card: JobCard
    public var direction: Swipe

    public init(card: JobCard, direction: Swipe) {
        self.card = card
        self.direction = direction
    }
}

/// What the deck keeps across a kill of the app: the swipes made and not
/// yet written, in swipe order, and the last swipe Undo can take back. The
/// app saves it at each change and hands it to the next sign-in's deck,
/// which sends the unsent swipes before it deals.
public struct SavedDeck: Codable, Equatable, Sendable {
    public var unsent: [UndoableSwipe] = []
    public var undo: UndoableSwipe?

    public init(unsent: [UndoableSwipe] = [], undo: UndoableSwipe? = nil) {
        self.unsent = unsent
        self.undo = undo
    }

    public var isEmpty: Bool { unsent.isEmpty && undo == nil }

    /// More unsent swipes than this are dropped from the oldest: a phone
    /// can't make that many faster than a server answers.
    static let most = 100

    private struct Stored: Codable {
        var owner: String
        var deck: SavedDeck
        /// Nil from an app older than #350.
        var savedAt: Date?
    }

    /// How long a saved Undo is offered: after a day its card would put back
    /// an old title or salary.
    static let undoFor: TimeInterval = 24 * 60 * 60

    /// The saved form, tied to one account on one server (`owner`), or nil
    /// when there is nothing to keep.
    public func encoded(owner: String, now: Date = Date()) -> Data? {
        guard !isEmpty else { return nil }
        var kept = self
        kept.unsent = Array(unsent.suffix(SavedDeck.most))
        return try? JSONEncoder().encode(Stored(owner: owner, deck: kept, savedAt: now))
    }

    /// The deck saved for `owner`; empty when nothing was saved, it was
    /// saved for another account or server, or it doesn't read.
    public static func decode(_ data: Data?, owner: String, now: Date = Date()) -> SavedDeck {
        guard let data, let stored = try? JSONDecoder().decode(Stored.self, from: data),
              stored.owner == owner else { return SavedDeck() }
        var deck = stored.deck
        deck.unsent = Array(deck.unsent.suffix(most))
        if now.timeIntervalSince(stored.savedAt ?? .distantPast) > undoFor { deck.undo = nil }
        return deck
    }

    /// Whose deck it is: the server's address and the applicant.
    public static func owner(server: String, applicantId: String) -> String {
        "\(server)\n\(applicantId)"
    }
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
    /// Called on the main actor when what a kill would lose changes (`saved`).
    public var onSave: ((SavedDeck) -> Void)?
    /// What to keep across a kill of the app.
    public var saved: SavedDeck { SavedDeck(unsent: unsent.map { $0.swipe }, undo: lastWritten) }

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
    private var lastWritten: UndoableSwipe? {
        didSet { if lastWritten != oldValue { save() } }
    }
    /// Swipes made and not yet written, in swipe order, each with its own number.
    private struct Unsent {
        let number: Int
        let swipe: UndoableSwipe
    }
    private var unsent: [Unsent] = [] {
        didSet { save() }
    }
    private var numbered = 0
    /// Swipes a killed app left unsent, sent by the first `load()` or `restart()`.
    private var toReplay: [Int] = []
    /// Swipes made, and swipes whose write has ended (taken, refused or not
    /// reached). A refill that read the server while one was still on its way
    /// can't tell "no more matches" from "a page of jobs just swiped".
    private var started = 0
    private var landed = 0
    private var lastSaved: SavedDeck

    /// `saved` is what an earlier run of the app left (`SavedDeck`): its Undo
    /// is offered at once, and its unsent swipes go to the server, in order,
    /// before the first deal.
    public init(source: DeckSource, refillBelow: Int = 3, saved: SavedDeck = SavedDeck()) {
        self.source = source
        self.refillBelow = refillBelow
        lastSaved = saved
        lastWritten = saved.undo
        for swipe in saved.unsent {
            numbered += 1
            unsent.append(Unsent(number: numbered, swipe: swipe))
            toReplay.append(numbered)
        }
        // A job saved here is never dealt again this session, as if it had been shown.
        for swipe in saved.unsent { seen.insert(swipe.card.id) }
        if let undo = saved.undo { seen.insert(undo.card.id) }
        state.undo = saved.unsent.isEmpty ? saved.undo : nil
    }

    public func load() async {
        await replay()
        await refill(force: true)
    }

    /// Deals a new deck, as after a new Date Posted choice: the cards shown
    /// and not swiped go, and may come back if they still match.
    public func restart() async {
        await replay()
        // Swipes still on their way land first, another load's replay included: until then their
        // jobs are still matches on the server and would be dealt again.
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
        numbered += 1
        let number = numbered
        unsent.append(Unsent(number: number, swipe: UndoableSwipe(card: card, direction: direction)))
        started += 1
        await write(number, card, direction)
        if state.cards.count < refillBelow { await refill(force: false) }
    }

    /// One swipe's write, in its turn.
    private func write(_ number: Int, _ card: JobCard, _ direction: Swipe) async {
        _ = await writes.run { await sendAndLand(number, card, direction) }
    }

    /// Inside `writes`. The swipe leaves the unsent list when its write ends, however it ends.
    private func sendAndLand(_ number: Int, _ card: JobCard, _ direction: Swipe, replayed: Bool = false) async -> Bool {
        let sent = await send(card, direction, replayed: replayed)
        landed += 1
        unsent.removeAll { $0.number == number }
        var next = state
        next.writing -= 1
        next.undo = next.writing == 0 ? lastWritten : nil
        state = next
        return sent
    }

    /// Sends the swipes an earlier run left unsent, in order, then refills once.
    /// A job that has an application by now keeps it: the swipe had arrived, or
    /// the user changed the job on the website since.
    private func replay() async {
        guard !toReplay.isEmpty else { return }
        let numbers = toReplay
        toReplay = []
        let swipes = unsent.filter { numbers.contains($0.number) }
        started += swipes.count
        var next = state
        next.writing += swipes.count
        next.undo = nil
        state = next
        // All in one turn of the lock, so a swipe made meanwhile (on a card a failed one put back)
        // is written after them, in the order the swipes were made.
        let sent = await writes.run {
            var sent = 0
            for entry in swipes {
                if await sendAndLand(entry.number, entry.swipe.card, entry.swipe.direction, replayed: true) { sent += 1 }
            }
            return sent
        }
        if sent > 0 && state.message == nil {
            state.message = "Sent \(sent) \(sent == 1 ? "swipe" : "swipes") from before."
        }
    }

    /// Hands `saved` to the app when it differs from what it last got.
    private func save() {
        let now = saved
        guard now != lastSaved else { return }
        lastSaved = now
        onSave?(now)
    }

    private func send(_ card: JobCard, _ direction: Swipe, replayed: Bool) async -> Bool {
        do {
            let kept = try await replayed ? source.stage(card.id) : nil
            let stage: String
            if let kept {
                stage = kept
            } else if direction == .right {
                stage = try await source.queue(card.id).stage
            } else {
                stage = try await source.pass(card.id).stage
            }
            let changed = (direction == .right && stage == Stages.queued) || (direction == .left && stage == Stages.skipped)
            // A swipe that changed nothing ("already in your queue") leaves the
            // one before it undoable, as on Android.
            if changed { lastWritten = UndoableSwipe(card: card, direction: direction) }
            if direction == .right && changed { state.queuedCount += 1 }
            state.message = changed ? nil : SwipeDeck.alreadyMessage(card, stage)
            return changed && kept == nil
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
        return false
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
                if last.direction == .right { state.queuedCount = max(0, state.queuedCount - 1) }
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
        case Stages.saved: return "You saved \(card.title) at \(card.company)."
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
            // A refill asked for while another was dealing (two swipes landed close together) is
            // no longer needed once that one filled the deck. Reading again then would see only
            // the cards just dealt and mark the deck done while the server has more.
            if !force && (state.exhausted || state.cards.count >= refillBelow) { return }
            state.loading = true
            state.exhausted = false
            do {
                let landedBefore = landed
                let fresh = try await source.matches().filter { seen.insert($0.id).inserted }
                // A swipe on its way during the read is still a match on the server, so a page of
                // only shown cards may hide more. Not done: that swipe's landing refills again.
                let sure = started == landedBefore
                var next = state
                next.cards += fresh
                next.loading = false
                next.exhausted = fresh.isEmpty && sure
                next.loadError = nil
                state = next
            } catch let e as ApiError {
                failed(e.status == 404 ? SwipeDeck.noExperience : e.message)
            } catch {
                failed(Unreachable.message)
            }
        }
    }
}
