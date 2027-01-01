import Foundation

/// The HireLoop API address the user types, checked the way the extension
/// checks it: https anywhere, plain http only for this device and private
/// networks (a home server at 192.168.x.x), never a user name, password,
/// query or fragment.
public enum ServerAddress {
    public struct Invalid: Error, LocalizedError, Equatable {
        public let message: String
        public init(_ message: String) { self.message = message }
        public var errorDescription: String? { message }
    }

    /// The address with no trailing slash, or throws `Invalid` with a sentence for the user.
    /// With no scheme typed, a private address gets `http://` (a home server
    /// rarely has a certificate) and any other `https://`.
    public static func parse(_ input: String) throws -> String {
        let trimmed = input.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmed.isEmpty else {
            throw Invalid("Enter your HireLoop API address, such as https://hireloop.example.com.")
        }
        let typedScheme = trimmed.contains("://")
        var raw = typedScheme ? trimmed : "https://\(trimmed)"
        if !typedScheme, let host = URLComponents(string: raw)?.host, isPrivate(host) {
            raw = "http://\(trimmed)"
        }
        guard let url = URLComponents(string: raw) else {
            throw Invalid("That isn't a web address.")
        }
        let scheme = url.scheme?.lowercased()
        let host = (url.host ?? "").lowercased().trimmingCharacters(in: CharacterSet(charactersIn: "[]"))
        guard !host.isEmpty, scheme == "https" || scheme == "http" else {
            throw Invalid("Enter your HireLoop API address, such as https://hireloop.example.com.")
        }
        if url.user != nil || url.password != nil || url.percentEncodedQuery != nil || url.percentEncodedFragment != nil
            || raw.contains("@") || raw.contains("?") || raw.contains("#") {
            throw Invalid("Enter the address alone, with no user name, ? or #.")
        }
        if scheme == "http" && !isPrivate(host) {
            throw Invalid("Use https:// for a server outside your home network.")
        }
        if let port = url.port, !(1...65535).contains(port) {
            throw Invalid("That isn't a web address.")
        }
        let port = url.port.map { ":\($0)" } ?? ""
        var path = url.percentEncodedPath
        while path.hasSuffix("/") { path.removeLast() }
        let shownHost = host.contains(":") ? "[\(host)]" : host
        return "\(scheme!)://\(shownHost)\(port)\(path)"
    }

    /// This device or a private network: loopback, RFC 1918, link-local, .local and single-word names.
    /// Not .lan: App Transport Security doesn't count a .lan name as local, so
    /// http to one would fail on every request; the user is asked for https or the IP.
    public static func isPrivate(_ host: String) -> Bool {
        let h = host.lowercased().trimmingCharacters(in: CharacterSet(charactersIn: "[]"))
        // The IPv6 ranges count only for an IPv6 literal (one with a ":"), so a
        // name that merely starts with "fc" or "fd" (`fdnas`) is read as a name (#697).
        if h.contains(":") { return h == "::1" || h.hasPrefix("fe80:") || h.hasPrefix("fc") || h.hasPrefix("fd") }
        if h == "localhost" || h.hasSuffix(".localhost") || h.hasSuffix(".local") { return true }
        if h.range(of: "^(?!0x)[a-z0-9_-]*[a-z][a-z0-9_-]*$", options: .regularExpression) != nil { return true }
        let parts = h.split(separator: ".", omittingEmptySubsequences: false)
        guard parts.count == 4 else { return false }
        var n: [Int] = []
        for p in parts {
            guard !p.isEmpty, p.allSatisfy({ $0.isASCII && $0.isNumber }), let v = Int(p), (0...255).contains(v) else { return false }
            n.append(v)
        }
        return n[0] == 127 || n[0] == 10
            || (n[0] == 172 && (16...31).contains(n[1]))
            || (n[0] == 192 && n[1] == 168)
            || (n[0] == 169 && n[1] == 254)
    }
}
