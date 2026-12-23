import Foundation

/// Where the signed-in session lives between launches (the app keeps it in the Keychain).
public protocol SessionStore: AnyObject, Sendable {
    func load() -> Session?
    func save(_ session: Session?)
}

public final class MemorySessionStore: SessionStore, @unchecked Sendable {
    private let lock = NSLock()
    private var session: Session?

    public init(_ session: Session? = nil) { self.session = session }

    public func load() -> Session? { lock.withLock { session } }
    public func save(_ session: Session?) { lock.withLock { self.session = session } }
}

/// One sign-in's view of the session store. After `retire()` (signed out, or
/// a new client took over) it reads as signed out and writes nothing, so a
/// request still in flight from the old client can never pick up the next
/// sign-in's tokens (and send them to the old client's server) or clear them.
public final class ClientSessionStore: SessionStore, @unchecked Sendable {
    private let inner: SessionStore
    private let lock = NSLock()
    private var retired = false

    public init(_ inner: SessionStore) { self.inner = inner }

    public func retire() { lock.withLock { retired = true } }

    public func load() -> Session? {
        lock.withLock { retired ? nil : inner.load() }
    }

    public func save(_ session: Session?) {
        lock.withLock { if !retired { inner.save(session) } }
    }
}
