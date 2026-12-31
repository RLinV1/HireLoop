import Foundation
import XCTest
@testable import HireLoopCore

/// Holds a request until `open()`, as a slow server would.
final class Gate: @unchecked Sendable {
    private let lock = NSLock()
    private var opened = false
    private var waiters: [CheckedContinuation<Void, Never>] = []

    func wait() async {
        await withCheckedContinuation { (c: CheckedContinuation<Void, Never>) in
            let now = lock.withLock { () -> Bool in
                if opened { return true }
                waiters.append(c)
                return false
            }
            if now { c.resume() }
        }
    }

    func open() {
        let all = lock.withLock { () -> [CheckedContinuation<Void, Never>] in
            opened = true
            defer { waiters = [] }
            return waiters
        }
        all.forEach { $0.resume() }
    }
}

/// The server's settings in memory; the next read or save can be held at a `Gate`.
final class FakeSettings: AutoApplySource, @unchecked Sendable {
    private let lock = NSLock()
    private var _kept: AutoApplySettings
    private var _calls: [String] = []
    private var _fail: Error?
    private var _holdRead: Gate?
    private var _holdSave: Gate?

    init(_ kept: AutoApplySettings = AutoApplySettings()) { _kept = kept }

    var kept: AutoApplySettings {
        get { lock.withLock { _kept } }
        set { lock.withLock { _kept = newValue } }
    }
    var calls: [String] { lock.withLock { _calls } }
    var fail: Error? {
        get { lock.withLock { _fail } }
        set { lock.withLock { _fail = newValue } }
    }
    func holdRead(_ gate: Gate) { lock.withLock { _holdRead = gate } }
    func holdSave(_ gate: Gate) { lock.withLock { _holdSave = gate } }

    func read() async throws -> AutoApplySettings {
        // What the server had when the read reached it, as a real read on its way back.
        let (seen, gate) = lock.withLock { () -> (AutoApplySettings, Gate?) in
            _calls.append("read")
            defer { _holdRead = nil }
            return (_kept, _holdRead)
        }
        if let gate { await gate.wait() }
        if let fail { throw fail }
        return seen
    }

    func save(_ item: AutoApplySwitch, on: Bool) async throws -> AutoApplySettings {
        let gate = lock.withLock { () -> Gate? in
            _calls.append("save")
            defer { _holdSave = nil }
            return _holdSave
        }
        if let gate { await gate.wait() }
        if let fail { throw fail }
        kept[item] = on
        return kept
    }
}

@MainActor
final class AutoApplyPanelTests: XCTestCase {
    /// Waits (up to about 2 s) until the fake has seen `count` calls: the request is on its way.
    private func reached(_ server: FakeSettings, _ count: Int) async {
        for _ in 0..<2000 {
            if server.calls.count >= count { return }
            try? await Task.sleep(nanoseconds: 1_000_000)
        }
        XCTFail("the server saw \(server.calls), not \(count) calls")
    }

    func testEachSwitchMovesItsOwnSettingAndNoOther() {
        let start = AutoApplySettings()
        XCTAssertEqual(AutoApplySwitch.allCases.map { start[$0] }, [true, false, true])
        for item in AutoApplySwitch.allCases {
            var moved = start
            moved[item].toggle()
            XCTAssertEqual(AutoApplySwitch.allCases.filter { moved[$0] != start[$0] }, [item])
        }
    }

    func testASwitchSavesOverWhatTheServerHasNow() async {
        let server = FakeSettings()
        let panel = AutoApplyPanel()
        await panel.refresh(server)
        // Changed on the website since the tab opened.
        server.kept.submitWithoutReview = true
        await panel.set(server, .createAccounts, on: false)
        XCTAssertEqual(server.kept, AutoApplySettings(submitWithoutReview: true, createAccountForMe: false))
        XCTAssertEqual(panel.state.settings, server.kept)
        XCTAssertFalse(panel.state.saving)
        XCTAssertNil(panel.state.error)
    }

    func testAFailedSaveFlipsTheSwitchBackWithTheReason() async {
        let server = FakeSettings()
        let panel = AutoApplyPanel()
        await panel.refresh(server)
        server.fail = Unreachable()
        await panel.set(server, .submitForMe, on: false)
        XCTAssertEqual(panel.state.settings?.submitForMe, true)
        XCTAssertEqual(panel.state.error, Unreachable.message)
        XCTAssertFalse(panel.state.saving)
    }

    func testTheSwitchFlipsAtOnce() async {
        let server = FakeSettings()
        let panel = AutoApplyPanel()
        await panel.refresh(server)
        let gate = Gate()
        server.holdSave(gate)
        let save = Task { await panel.set(server, .submitForMe, on: false) }
        await reached(server, 2)
        XCTAssertEqual(panel.state.settings?.submitForMe, false)
        XCTAssertTrue(panel.state.saving)
        gate.open()
        await save.value
        XCTAssertFalse(panel.state.saving)
    }

    func testAReadThatStartedBeforeASaveCantFlipTheSwitchBack() async {
        let server = FakeSettings()
        let panel = AutoApplyPanel()
        await panel.refresh(server)
        // The tab opens again: a slow read leaves with the old value...
        let gate = Gate()
        server.holdRead(gate)
        let read = Task { await panel.refresh(server) }
        await reached(server, 2)
        // ...and the switch is turned off before it comes back.
        await panel.set(server, .submitForMe, on: false)
        XCTAssertFalse(server.kept.submitForMe)
        gate.open()
        await read.value
        XCTAssertEqual(panel.state.settings?.submitForMe, false)
    }

    func testAReadDuringASaveIsDropped() async {
        let server = FakeSettings()
        let panel = AutoApplyPanel()
        await panel.refresh(server)
        let gate = Gate()
        server.holdSave(gate)
        let save = Task { await panel.set(server, .createAccounts, on: false) }
        await reached(server, 2)
        // The server still has the old value: this read must not show it.
        await panel.refresh(server)
        XCTAssertEqual(panel.state.settings?.createAccountForMe, false)
        XCTAssertTrue(panel.state.saving)
        gate.open()
        await save.value
        XCTAssertEqual(panel.state.settings?.createAccountForMe, false)
        XCTAssertFalse(panel.state.saving)
    }

    func testASecondTapWhileSavingSendsNothing() async {
        let server = FakeSettings()
        let panel = AutoApplyPanel()
        await panel.refresh(server)
        let gate = Gate()
        server.holdSave(gate)
        let first = Task { await panel.set(server, .createAccounts, on: false) }
        await reached(server, 2)
        await panel.set(server, .submitForMe, on: false)
        gate.open()
        await first.value
        XCTAssertEqual(server.calls, ["read", "save"])
        XCTAssertEqual(server.kept, AutoApplySettings(createAccountForMe: false))
        XCTAssertEqual(panel.state.settings, server.kept)
    }

    func testTwoTapsInOneBreathSendOneSave() async {
        // Both taps land before the screen redraws the switches as disabled.
        let server = FakeSettings()
        let panel = AutoApplyPanel()
        await panel.refresh(server)
        let one = Task { await panel.set(server, .submitForMe, on: false) }
        let two = Task { await panel.set(server, .createAccounts, on: false) }
        await one.value
        await two.value
        XCTAssertEqual(server.calls.filter { $0 == "save" }.count, 1)
        XCTAssertEqual(panel.state.settings, server.kept)
    }

    func testOnlyTheNewestReadShows() async {
        let server = FakeSettings()
        let panel = AutoApplyPanel()
        let gate = Gate()
        server.holdRead(gate)
        let old = Task { await panel.refresh(server) }
        await reached(server, 1)
        server.kept.createAccountForMe = false
        await panel.refresh(server)
        XCTAssertEqual(panel.state.settings?.createAccountForMe, false)
        // The older read, with the old value, ends last.
        gate.open()
        await old.value
        XCTAssertEqual(panel.state.settings?.createAccountForMe, false)
    }

    func testSigningOutDropsASaveStillOnItsWay() async {
        let server = FakeSettings()
        let panel = AutoApplyPanel()
        await panel.refresh(server)
        let gate = Gate()
        server.holdSave(gate)
        let save = Task { await panel.set(server, .createAccounts, on: false) }
        await reached(server, 2)
        panel.clear()
        gate.open()
        await save.value
        XCTAssertEqual(panel.state, AutoApplyState())
    }

    func testSigningOutDropsAReadStillOnItsWay() async {
        let server = FakeSettings()
        let panel = AutoApplyPanel()
        let gate = Gate()
        server.holdRead(gate)
        let read = Task { await panel.refresh(server) }
        await reached(server, 1)
        panel.clear()
        gate.open()
        await read.value
        XCTAssertNil(panel.state.settings)
    }

    func testNothingToSaveBeforeTheFirstRead() async {
        let server = FakeSettings()
        let panel = AutoApplyPanel()
        await panel.set(server, .submitForMe, on: false)
        XCTAssertEqual(server.calls, [])
        XCTAssertNil(panel.state.settings)
    }

    func testAnOlderServerSaysToUpdateIt() async {
        let server = FakeSettings()
        server.fail = ApiError(status: 404, message: "Not Found")
        let panel = AutoApplyPanel()
        await panel.refresh(server)
        XCTAssertNil(panel.state.settings)
        XCTAssertEqual(panel.state.error, AutoApplyPanel.olderServer)
    }

    func testAFailedReadKeepsTheSwitchesShownAndAWorkingOneClearsTheReason() async {
        let server = FakeSettings()
        let panel = AutoApplyPanel()
        await panel.refresh(server)
        server.fail = Unreachable()
        await panel.refresh(server)
        XCTAssertEqual(panel.state.settings, AutoApplySettings())
        XCTAssertEqual(panel.state.error, Unreachable.message)
        server.fail = nil
        await panel.refresh(server)
        XCTAssertNil(panel.state.error)
    }

    func testOnChangeHearsEachNewState() async {
        let server = FakeSettings()
        let panel = AutoApplyPanel()
        var seen: [AutoApplyState] = []
        panel.onChange = { seen.append($0) }
        await panel.refresh(server)
        await panel.set(server, .submitForMe, on: false)
        XCTAssertEqual(seen.map(\.saving), [false, true, false])
        XCTAssertEqual(seen.last?.settings?.submitForMe, false)
    }
}
