import Foundation
import HireLoopCore
import Security

/// One Keychain item: this device only, readable after the first unlock,
/// never synced to iCloud or moved to another phone by a backup.
private struct KeychainItem {
    let service: String
    let account: String

    private var base: [String: Any] {
        [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: service,
            kSecAttrAccount as String: account,
        ]
    }

    func read() -> Data? {
        var query = base
        query[kSecReturnData as String] = true
        query[kSecMatchLimit as String] = kSecMatchLimitOne
        var item: CFTypeRef?
        return SecItemCopyMatching(query as CFDictionary, &item) == errSecSuccess ? item as? Data : nil
    }

    func write(_ data: Data?) {
        SecItemDelete(base as CFDictionary)
        guard let data else { return }
        var add = base
        add[kSecValueData as String] = data
        add[kSecAttrAccessible as String] = kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly
        add[kSecAttrSynchronizable as String] = false
        SecItemAdd(add as CFDictionary, nil)
    }
}

/// The signed-in session, in the Keychain (`KeychainItem`). The last value
/// is also kept in memory, so a Keychain refusal (an unsigned build on a
/// simulator) still signs in until the app quits.
final class KeychainSessionStore: SessionStore, @unchecked Sendable {
    private let item = KeychainItem(service: "io.github.rlinv1.hireloop.session", account: "session")
    private let lock = NSLock()
    private var cached: Session??

    func load() -> Session? {
        lock.lock()
        defer { lock.unlock() }
        if let cached { return cached }
        let session = item.read().flatMap { try? JSONDecoder().decode(Session.self, from: $0) }
        cached = .some(session)
        return session
    }

    func save(_ session: Session?) {
        lock.lock()
        defer { lock.unlock() }
        cached = .some(session)
        item.write(session.flatMap { try? JSONEncoder().encode($0) })
    }
}

/// The deck's unsent swipes and Undo (`SavedDeck`), in the Keychain beside
/// the session (as Android encrypts them beside its tokens): the jobs a user
/// swiped, their applicant id and server are theirs, so they stay out of
/// backups. Kept in memory too, as the session is.
final class KeychainDeckStore: @unchecked Sendable {
    static let shared = KeychainDeckStore()
    private let item = KeychainItem(service: "io.github.rlinv1.hireloop.session", account: "savedDeck")
    private let lock = NSLock()
    private var cached: Data??

    func load() -> Data? {
        lock.lock()
        defer { lock.unlock() }
        if let cached { return cached }
        let data = item.read()
        cached = .some(data)
        return data
    }

    func save(_ data: Data?) {
        lock.lock()
        defer { lock.unlock() }
        guard cached != .some(data) else { return }
        cached = .some(data)
        item.write(data)
    }
}

/// What the app remembers that isn't a secret: the addresses and the Date Posted choice.
struct Settings {
    private let defaults = UserDefaults.standard

    var serverAddress: String? {
        get { defaults.string(forKey: "serverAddress") }
        nonmutating set { defaults.set(newValue, forKey: "serverAddress") }
    }

    var webAddress: String? {
        get { defaults.string(forKey: "webAddress") }
        nonmutating set { defaults.set(newValue, forKey: "webAddress") }
    }

    var postedWithin: Int? {
        get { defaults.object(forKey: "postedWithin") as? Int }
        nonmutating set { defaults.set(newValue, forKey: "postedWithin") }
    }

    /// The deck's other filters, as `DeckFilters.encode()`.
    var deckFilters: String? {
        get { defaults.string(forKey: "deckFilters") }
        nonmutating set { defaults.set(newValue, forKey: "deckFilters") }
    }

    /// The filters the signed-in server lists, else the ones the app came with.
    var contract: AppContract {
        defaults.string(forKey: "contract").flatMap(AppContract.parse) ?? .bundled
    }

    func keepContract(_ text: String?) { defaults.set(text, forKey: "contract") }

    /// The deck's unsent swipes and Undo (`SavedDeck`), for the next launch
    /// after a kill. Job postings only, no token; dropped at sign-out. In the
    /// Keychain (`KeychainDeckStore`); an app older than that kept it here in
    /// the settings, and the first read moves it.
    var savedDeck: Data? {
        get {
            if let old = defaults.data(forKey: Settings.oldDeckKey) {
                defaults.removeObject(forKey: Settings.oldDeckKey)
                if KeychainDeckStore.shared.load() == nil { KeychainDeckStore.shared.save(old) }
            }
            return KeychainDeckStore.shared.load()
        }
        nonmutating set {
            defaults.removeObject(forKey: Settings.oldDeckKey)
            KeychainDeckStore.shared.save(newValue)
        }
    }

    private static let oldDeckKey = "savedDeck"

    /// False on the first launch after an install. The Keychain outlives a
    /// delete of the app, so a session left from an earlier install is
    /// dropped then.
    var installed: Bool {
        get { defaults.bool(forKey: "installed") }
        nonmutating set { defaults.set(newValue, forKey: "installed") }
    }

    func clearAll() {
        for key in ["serverAddress", "webAddress", "postedWithin", "deckFilters", "contract", Settings.oldDeckKey, "installed"] { defaults.removeObject(forKey: key) }
        KeychainDeckStore.shared.save(nil)
    }
}
