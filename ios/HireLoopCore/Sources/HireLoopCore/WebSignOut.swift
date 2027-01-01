import Foundation
#if canImport(FoundationNetworking)
import FoundationNetworking
#endif

/// Ends the website tabs' own session at the website (#694), as the desktop
/// app's File > Change Server does: `POST /api/sign-out` with the tabs'
/// cookies, so the Supabase session they hold (from the hand-over or a
/// password sign-in in a tab) is over at the server, not only forgotten when
/// Sign out clears the web data. The website answers 204 and revokes only
/// that session (frontend/src/app/api/sign-out/route.ts).
///
/// Best effort: a website that is off, slow (no answer within `timeout`) or
/// too old to have the route changes nothing, and Sign out goes on all the same.
public enum WebSignOut {
    public static let timeout: TimeInterval = 5

    /// The cookies a browser would send to `url` (RFC 6265: domain, path,
    /// Secure only over https, not expired).
    public static func cookies(_ all: [HTTPCookie], for url: URL, now: Date = Date()) -> [HTTPCookie] {
        guard let host = url.host?.lowercased().trimmingCharacters(in: CharacterSet(charactersIn: "[]")) else { return [] }
        let https = url.scheme?.lowercased() == "https"
        let path = url.path.isEmpty ? "/" : url.path
        return all.filter { cookie in
            if cookie.isSecure && !https { return false }
            if let expires = cookie.expiresDate, expires <= now { return false }
            return domainMatches(host, cookie.domain) && pathMatches(path, cookie.path)
        }
    }

    private static func domainMatches(_ host: String, _ rawDomain: String) -> Bool {
        let domain = rawDomain.lowercased().trimmingCharacters(in: CharacterSet(charactersIn: "[]"))
        guard domain.hasPrefix(".") else { return host == domain }
        let bare = String(domain.dropFirst())
        return host == bare || host.hasSuffix(domain)
    }

    private static func pathMatches(_ path: String, _ rawCookiePath: String) -> Bool {
        let cookiePath = rawCookiePath.isEmpty ? "/" : rawCookiePath
        if path == cookiePath { return true }
        guard path.hasPrefix(cookiePath) else { return false }
        return cookiePath.hasSuffix("/") || path.dropFirst(cookiePath.count).hasPrefix("/")
    }

    /// The request, or nil when no cookie would go with it (no session to
    /// end) or `web` isn't an http(s) address.
    public static func request(web: String, cookies all: [HTTPCookie], now: Date = Date()) -> URLRequest? {
        guard var parts = URLComponents(string: web),
              let scheme = parts.scheme?.lowercased(), scheme == "https" || scheme == "http",
              parts.host?.isEmpty == false, parts.user == nil, parts.password == nil else { return nil }
        var path = parts.percentEncodedPath
        while path.hasSuffix("/") { path.removeLast() }
        parts.percentEncodedPath = path + "/api/sign-out"
        parts.percentEncodedQuery = nil
        parts.percentEncodedFragment = nil
        guard let url = parts.url else { return nil }
        let sent = cookies(all, for: url, now: now)
        guard !sent.isEmpty, let header = HTTPCookie.requestHeaderFields(with: sent)["Cookie"],
              !header.contains("\r"), !header.contains("\n") else { return nil }
        var request = URLRequest(url: url, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: timeout)
        request.httpMethod = "POST"
        request.httpShouldHandleCookies = false
        request.setValue(header, forHTTPHeaderField: "Cookie")
        request.setValue("no-store", forHTTPHeaderField: "Cache-Control")
        return request
    }

    /// Sends it and waits for the answer. True when the website answered 2xx;
    /// every failure is false, never a throw, so Sign out always finishes.
    /// `URLSessionTransport` follows no redirect and keeps no cookies.
    @discardableResult
    public static func send(web: String, cookies all: [HTTPCookie], transport: HTTPTransport = URLSessionTransport()) async -> Bool {
        guard let request = request(web: web, cookies: all) else { return false }
        do {
            let (status, _) = try await transport.send(request)
            return (200..<300).contains(status)
        } catch {
            return false
        }
    }
}
