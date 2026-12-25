import Foundation

/// The API answered with an error. `message` is the API's own `detail` when it gave one.
public struct ApiError: Error, LocalizedError, Equatable {
    public let status: Int
    public let message: String

    public init(status: Int, message: String) {
        self.status = status
        self.message = message
    }

    public var errorDescription: String? { message }

    public static let unreadable =
        "Your HireLoop server sent an answer this app can't read. Check the address, or update the app."
}

/// The server couldn't be reached at all (no network, wrong address, server
/// down, a timeout). The message is a sentence for the user; the system's own
/// ("Could not connect to the server.") is never shown.
public struct Unreachable: Error, LocalizedError, Equatable {
    public init() {}
    public static let message = "Couldn't reach your HireLoop server. Check your connection and try again."
    public var errorDescription: String? { Unreachable.message }
}

extension Error {
    /// True when the server has no such route: a HireLoop server older than the
    /// feature asked for. FastAPI answers a missing route with 404 "Not Found"
    /// (405 when only the method is missing); a 404 with its own words is a real answer.
    public var olderServer: Bool {
        guard let e = self as? ApiError else { return false }
        return e.status == 405 || (e.status == 404 && e.message == "Not Found")
    }

    /// A sentence for the user: the API's own, else a generic one.
    public var userMessage: String {
        if let e = self as? ApiError { return e.message }
        if self is Unreachable { return Unreachable.message }
        if let e = self as? ServerAddress.Invalid { return e.message }
        return Unreachable.message
    }
}
