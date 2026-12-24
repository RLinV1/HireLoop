import Foundation

/// The HireLoop website's address, which the app's Documents and Profile tabs show in an
/// in-app view, and the check that keeps that view on the website.
///
/// The API names the website in /autofill/config (`web_url`, the server's
/// WEB_URL). A self-hosted stack's default is http://localhost:3000, which on
/// a phone means the phone itself, so when the website names this machine
/// and the API was reached at another host, the guess is the API's host with
/// the website's port (http://192.168.1.20:8000 gives http://192.168.1.20:3000).
public enum WebAddress {
    /// The website's address for this API, or nil when `webUrl` isn't one.
    public static func guess(webUrl: String, serverAddress: String) -> String? {
        guard !webUrl.trimmingCharacters(in: .whitespaces).isEmpty,
              let parsed = try? ServerAddress.parse(webUrl),
              let web = URLComponents(string: parsed), let webHost = web.host else { return nil }
        guard let server = URLComponents(string: serverAddress), let serverHost = server.host else { return parsed }
        if !isLoopback(webHost) || isLoopback(serverHost) { return parsed }
        let port = web.port.map { ":\($0)" } ?? ""
        let scheme = ServerAddress.isPrivate(serverHost) ? (web.scheme ?? "http") : "https"
        let host = serverHost.contains(":") && !serverHost.hasPrefix("[") ? "[\(serverHost)]" : serverHost
        return "\(scheme)://\(host)\(port)\(web.percentEncodedPath)"
    }

    /// The address the user typed for the website, checked as the API's is.
    public static func parse(_ input: String) throws -> String {
        do {
            return try ServerAddress.parse(input)
        } catch {
            throw ServerAddress.Invalid("Enter your HireLoop website's address, such as http://192.168.1.20:3000.")
        }
    }

    /// Whether `url` is a page of the website at `web`: same scheme, host and
    /// port. Anything else (another site, a sign-in with Google, a Storage
    /// download link) leaves the in-app view for Safari.
    public static func sameSite(_ url: URL, web: String) -> Bool {
        guard let a = URLComponents(url: url, resolvingAgainstBaseURL: false),
              let b = URLComponents(string: web) else { return false }
        guard let schemeA = a.scheme?.lowercased(), let schemeB = b.scheme?.lowercased(),
              schemeA == schemeB, schemeA == "https" || schemeA == "http" else { return false }
        if a.user != nil || a.password != nil { return false }
        guard let hostA = a.host?.lowercased(), let hostB = b.host?.lowercased(), hostA == hostB else { return false }
        return port(a) == port(b)
    }

    private static func port(_ u: URLComponents) -> Int {
        if let p = u.port { return p }
        return u.scheme?.lowercased() == "https" ? 443 : 80
    }

    private static func isLoopback(_ host: String) -> Bool {
        let h = host.lowercased().trimmingCharacters(in: CharacterSet(charactersIn: "[]"))
        return h == "localhost" || h.hasSuffix(".localhost") || h == "::1" || h.hasPrefix("127.")
    }
}
