import Foundation

/// What the Auto Apply tab needs from the server; `HireLoopAPI` behind it in the app, a fake in tests.
public protocol AutoApplySource: Sendable {
    func read() async throws -> AutoApplySettings
    func save(_ settings: AutoApplySettings) async throws -> AutoApplySettings
}

/// The API as the Auto Apply tab's source for one applicant.
public struct APIAutoApplySource: AutoApplySource {
    let api: HireLoopAPI
    let applicantId: String

    public init(api: HireLoopAPI, applicantId: String) {
        self.api = api
        self.applicantId = applicantId
    }

    public func read() async throws -> AutoApplySettings { try await api.autoApplySettings(applicantId: applicantId) }
    public func save(_ settings: AutoApplySettings) async throws -> AutoApplySettings {
        try await api.saveAutoApplySettings(applicantId: applicantId, settings)
    }
}

/// Auto Apply's settings as the server keeps them; nil until read. A save on its way shows as `saving`.
public struct AutoApplyState: Equatable, Sendable {
    public var settings: AutoApplySettings?
    public var saving = false
    /// A sentence for the user: why the last read or save failed.
    public var error: String?

    public init(settings: AutoApplySettings? = nil, saving: Bool = false, error: String? = nil) {
        self.settings = settings
        self.saving = saving
        self.error = error
    }
}

/// The Auto Apply tab's two switches (the website's Settings > Auto Apply),
/// as the Android app's `AutoApplyPanel`. A switch flips at once and goes
/// back if the save fails. One save at a time: a second tap while one is on
/// its way sends nothing. A read that overlapped a save (it may have reached
/// the server before the save did) is dropped, so it can't flip a switch
/// back, and so is a read that a newer read overtook. `clear()` at sign-out
/// drops everything still on its way.
@MainActor
public final class AutoApplyPanel {
    public static let olderServer = "Your HireLoop server doesn't have these settings yet. Update it to change them here."

    public private(set) var state = AutoApplyState() {
        didSet { if state != oldValue { onChange?(state) } }
    }

    public var onChange: ((AutoApplyState) -> Void)?

    /// Moves when a save starts and ends, and on `clear()`: a read or save that saw it move is stale.
    private var version = 0
    /// Numbers the reads, so only the newest one's answer shows.
    private var reads = 0

    public init() {}

    public func refresh(_ source: AutoApplySource) async {
        reads += 1
        let read = reads
        let started = version
        do {
            let settings = try await source.read()
            if current(read, started) { state = AutoApplyState(settings: settings) }
        } catch {
            if current(read, started) { state.error = Self.message(error) }
        }
    }

    /// Saves one switch. The server takes the whole object, so this reads it
    /// first: a change made on the website since the tab opened is kept.
    public func set(_ source: AutoApplySource, _ change: (inout AutoApplySettings) -> Void) async {
        guard let shown = state.settings, !state.saving else { return }
        version += 1
        let started = version
        var flipped = shown
        change(&flipped)
        state = AutoApplyState(settings: flipped, saving: true)
        let next: AutoApplyState
        do {
            var latest = try await source.read()
            change(&latest)
            next = AutoApplyState(settings: try await source.save(latest))
        } catch {
            next = AutoApplyState(settings: shown, error: Self.message(error))
        }
        // A sign-out while it was on its way cleared the tab: the answer belongs to no one now.
        guard version == started else { return }
        version += 1
        state = next
    }

    /// Signed out: nothing shown, and anything still on its way is dropped.
    public func clear() {
        version += 1
        reads += 1
        state = AutoApplyState()
    }

    private func current(_ read: Int, _ started: Int) -> Bool {
        read == reads && version == started && !state.saving
    }

    /// What the tab says when a read or save fails: an older server has no settings to read.
    static func message(_ error: Error) -> String {
        error.olderServer ? olderServer : error.userMessage
    }
}
