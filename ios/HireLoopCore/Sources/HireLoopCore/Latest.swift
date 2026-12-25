import Foundation

/// Numbers the requests for one screen's data, so only the newest one's
/// answer is shown: an older request that ends last (a slow network) can't
/// replace a newer answer, and `reset()` at sign-out drops every request
/// still in flight, so the last account's numbers never show for the next.
@MainActor
public final class Latest {
    private var current = 0

    public init() {}

    /// A number for a new request; it is the newest until the next `begin()` or `reset()`.
    public func begin() -> Int {
        current += 1
        return current
    }

    public func isNewest(_ request: Int) -> Bool { request == current }

    /// No request in flight is the newest any more.
    public func reset() { current += 1 }
}
