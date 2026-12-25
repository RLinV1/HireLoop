import Foundation
import HireLoopCore
import Security

/// The signed-in session, in the Keychain: this device only, readable after
/// the first unlock, never synced to iCloud or moved to another phone by a
/// backup. The last value is also kept in memory, so a Keychain refusal
/// (an unsigned build on a simulator) still signs in until the app quits.
final class KeychainSessionStore: SessionStore, @unchecked Sendable {
    private let service = "io.github.rlinv1.hireloop.session"
    private let account = "session"
    private let lock = NSLock()
    private var cached: Session??

    func load() -> Session? {
        lock.lock()
        defer { lock.unlock() }
        if let cached { return cached }
        let query: [String: Any] = [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: service,
            kSecAttrAccount as String: account,
            kSecReturnData as String: true,
            kSecMatchLimit as String: kSecMatchLimitOne,
        ]
        var item: CFTypeRef?
        let status = SecItemCopyMatching(query as CFDictionary, &item)
        let session = status == errSecSuccess ? (item as? Data).flatMap { try? JSONDecoder().decode(Session.self, from: $0) } : nil
        cached = .some(session)
        return session
    }

    func save(_ session: Session?) {
        lock.lock()
        defer { lock.unlock() }
        cached = .some(session)
        let base: [String: Any] = [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: service,
            kSecAttrAccount as String: account,
        ]
        SecItemDelete(base as CFDictionary)
        guard let session, let data = try? JSONEncoder().encode(session) else { return }
        var add = base
        add[kSecValueData as String] = data
        add[kSecAttrAccessible as String] = kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly
        add[kSecAttrSynchronizable as String] = false
        SecItemAdd(add as CFDictionary, nil)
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
    /// after a kill. Job postings only, no token; dropped at sign-out.
    var savedDeck: Data? {
        get { defaults.data(forKey: "savedDeck") }
        nonmutating set { defaults.set(newValue, forKey: "savedDeck") }
    }

    /// False on the first launch after an install. The Keychain outlives a
    /// delete of the app, so a session left from an earlier install is
    /// dropped then.
    var installed: Bool {
        get { defaults.bool(forKey: "installed") }
        nonmutating set { defaults.set(newValue, forKey: "installed") }
    }

    func clearAll() {
        for key in ["serverAddress", "webAddress", "postedWithin", "deckFilters", "contract", "savedDeck", "installed"] { defaults.removeObject(forKey: key) }
    }
}
