import Foundation
#if canImport(FoundationNetworking)
import FoundationNetworking
#endif

/// The HireLoop API, as the app uses it: the same sign-in the extension uses
/// (/autofill/session), the Auto Apply routes and the applications list.
/// Talks only to the one server the user typed.
public actor HireLoopAPI {
    public let baseAddress: String
    private let base: URLComponents
    private let sessions: SessionStore
    private let transport: HTTPTransport
    private let now: @Sendable () -> Int64
    private let onSignedOut: @Sendable () -> Void
    /// The refresh in flight, so concurrent callers share one.
    private var refreshing: Task<String, Error>?

    /// - Parameter onSignedOut: called once when the server refuses the
    ///   refresh token, so the app can show sign-in again.
    public init(
        baseAddress: String,
        sessions: SessionStore,
        transport: HTTPTransport = URLSessionTransport(),
        now: @escaping @Sendable () -> Int64 = { Int64(Date().timeIntervalSince1970) },
        onSignedOut: @escaping @Sendable () -> Void = {}
    ) throws {
        let parsed = try ServerAddress.parse(baseAddress)
        guard let components = URLComponents(string: parsed) else { throw ServerAddress.Invalid("That isn't a web address.") }
        self.baseAddress = parsed
        self.base = components
        self.sessions = sessions
        self.transport = transport
        self.now = now
        self.onSignedOut = onSignedOut
    }

    public nonisolated var signedIn: Bool { sessions.load() != nil }

    public func config() async throws -> ServerConfig {
        try decode(try await send(request("GET", "/autofill/config"), auth: false))
    }

    public func checked() async throws -> ServerConfig {
        let config: ServerConfig
        do {
            config = try await self.config()
        } catch let e as ApiError {
            throw ApiError(status: e.status, message: "That address didn't answer as a HireLoop API. Enter the API's address, such as http://192.168.1.20:8000.")
        }
        guard config.service == "workit-autofill" else {
            throw ApiError(status: 0, message: "That address isn't a HireLoop API.")
        }
        return config
    }

    /// Checks the address is a HireLoop API, then signs in with email and password.
    @discardableResult
    public func signIn(email: String, password: String) async throws -> Session {
        _ = try await checked()
        let body = ["email": email.trimmingCharacters(in: .whitespacesAndNewlines), "password": password]
        let session: Session = try decode(try await send(request("POST", "/autofill/session", json: body), auth: false))
        sessions.save(session)
        return session
    }

    @discardableResult
    public func signIn(code: String, verifier: String) async throws -> Session {
        let body = ["code": code, "verifier": verifier]
        let session: Session = try decode(try await send(request("POST", "/apply-app/session", json: body), auth: false))
        sessions.save(session)
        return session
    }

    public func webViewCode() async throws -> String {
        let answer: WebViewCode = try decode(try await send(request("POST", "/apply-app/web-view-code")))
        return answer.code
    }

    /// Ends the session at the server's sign-in service too, so its refresh token stops working.
    public func signOut() async {
        defer { sessions.save(nil) }
        // A token about to expire is refreshed first, so the logout ends the live session.
        if let token = try? await token() {
            var req = request("POST", "/autofill/session/logout")
            req.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")
            _ = try? await transport.send(req)
        }
    }

    public func me() async throws -> Account {
        try decode(try await send(request("GET", "/auth/me")))
    }

    /// The applicant's best matches not yet queued, skipped or applied, best
    /// first (only jobs auto apply fills). The server keeps to the Jobs
    /// page's two-week window; `postedWithin` (days, one of
    /// `AppContract.datePosted`) narrows it as the Jobs page's Date Posted does.
    /// `filters` narrows it as the Jobs page's other filters do.
    public func matches(
        applicantId: String, size: Int = 20, postedWithin: Int? = nil, filters: DeckFilters = DeckFilters()
    ) async throws -> [JobCard] {
        var query = [URLQueryItem(name: "size", value: String(size))]
        if let postedWithin { query.append(URLQueryItem(name: "posted_within", value: String(postedWithin))) }
        query += filters.queryItems
        return try decode(try await send(request("GET", "/applicants", applicantId, "auto-apply", "matches", query: query)))
    }

    /// Right swipe: puts the job in the auto-apply queue the extension fills.
    public func queue(applicantId: String, jobId: String) async throws -> ApplicationStage {
        try decode(try await send(request("POST", "/applicants", applicantId, "applications", json: ["job_id": jobId])))
    }

    /// Undo on a right swipe: takes a still-queued job out of the queue.
    public func dequeue(applicantId: String, jobId: String) async throws {
        _ = try await send(request("DELETE", "/applicants", applicantId, "applications", jobId))
    }

    /// Left swipe: the job is skipped, so the matches never show it again.
    public func pass(applicantId: String, jobId: String) async throws -> ApplicationStage {
        try decode(try await send(request("POST", "/applicants", applicantId, "applications", jobId, "pass")))
    }

    public func stage(applicantId: String, jobId: String) async throws -> String? {
        do {
            let found: Application = try decode(try await send(request("GET", "/applicants", applicantId, "applications", jobId)))
            return found.stage
        } catch let e as ApiError where e.status == 404 {
            return nil
        }
    }

    /// Undo on a left swipe.
    public func unpass(applicantId: String, jobId: String) async throws {
        _ = try await send(request("DELETE", "/applicants", applicantId, "applications", jobId, "pass"))
    }

    /// Auto Apply's settings (the website's Settings > Auto Apply).
    public func autoApplySettings(applicantId: String) async throws -> AutoApplySettings {
        try decode(try await send(request("GET", "/applicants", applicantId, "auto-apply", "settings")))
    }

    /// Saves one switch; the server keeps the rest. Answers what the server has now.
    public func saveAutoApplySwitch(applicantId: String, _ item: AutoApplySwitch, on: Bool) async throws -> AutoApplySettings {
        var req = request("PUT", "/applicants", applicantId, "auto-apply", "settings")
        req.setValue("application/json", forHTTPHeaderField: "Content-Type")
        req.httpBody = try JSONEncoder().encode([item.rawValue: on])
        return try decode(try await send(req))
    }

    public func stages(applicantId: String) async throws -> [StageRow] {
        do {
            return try decode(try await send(request("GET", "/applicants", applicantId, "applications", "stages")))
        } catch let e as ApiError where e.status == 422 || e.olderServer {
            return try decode(try await send(request("GET", "/applicants", applicantId, "applications")))
        }
    }

    /// Every application, any stage, with its job posting.
    public func applications(applicantId: String) async throws -> [Application] {
        try decode(try await send(request("GET", "/applicants", applicantId, "applications")))
    }

    /// The filters the server lists for every app, as text to keep. Nil from a server older than the list.
    public func contract() async throws -> String? {
        do {
            let text = String(decoding: try await send(request("GET", "/app-contract"), auth: false), as: UTF8.self)
            return AppContract.parse(text) == nil ? nil : text
        } catch let e as ApiError where e.status == 404 {
            return nil
        }
    }

    /// The places the Jobs page's Location filter lists, only those whose code the API takes.
    public func locations() async throws -> [LocationOption] {
        let list: [LocationOption] = try decode(try await send(request("GET", "/jobs/locations")))
        return list.filter { JobFilter.serverTakes(JobFilter.places, $0.code) }
    }

    /// GET /jobs/facets' roles and Start Date seasons, only those the API takes back.
    public func facets() async throws -> Facets {
        let all: Facets = try decode(try await send(request("GET", "/jobs/facets")))
        return Facets(role: all.role.filter { JobFilter.serverTakes(JobFilter.roles, $0.value) }, startTerm: all.startTerm.filter { JobFilter.serverTakes(JobFilter.seasons, $0.value) })
    }

    /// The company's logo as the user's own server keeps it: its website's
    /// icon, read by the server (`GET /company-logos/{domain}`), the one the
    /// Jobs page shows. Sent with no token, as the route is public, and
    /// never to the employer's own logo address, which is another site. Nil
    /// with no logo, a domain the server wouldn't take, an answer that isn't
    /// a PNG, JPEG, GIF, WebP or ICO image (`Logo.isRaster`), or one over
    /// `Logo.maxBytes`: the card shows the company's letter then. Throws when
    /// the server can't be reached or is failing, which says nothing about the logo.
    public func logo(domain: String?) async throws -> Data? {
        guard let name = domain?.lowercased(), Logo.isDomain(name) else { return nil }
        var req = request("GET", "/company-logos", name)
        req.setValue("image/*", forHTTPHeaderField: "Accept")
        let answer = try await transport.send(req)
        if answer.status >= 500 || answer.status == 429 { throw ApiError(status: answer.status, message: "No logo right now.") }
        guard answer.status == 200,
              !answer.body.isEmpty, answer.body.count <= Logo.maxBytes, Logo.isRaster(answer.body) else { return nil }
        return answer.body
    }

    // MARK: - plumbing

    /// A request to `path` (fixed, starting with /) and then `segments`, each
    /// percent-encoded on its own, so an id can't add a path step or a query.
    func request(
        _ method: String, _ path: String, _ segments: String..., query: [URLQueryItem] = [], json: [String: String]? = nil
    ) -> URLRequest {
        var c = base
        var allowed = CharacterSet.urlPathAllowed
        allowed.remove(charactersIn: "/?#;%")
        let extra = segments.map { $0.addingPercentEncoding(withAllowedCharacters: allowed) ?? "" }
        c.percentEncodedPath = ([base.percentEncodedPath + path] + extra).joined(separator: "/")
        c.queryItems = query.isEmpty ? nil : query
        c.percentEncodedQuery = c.percentEncodedQuery?.replacingOccurrences(of: "+", with: "%2B")
        var req = URLRequest(url: c.url!)
        req.httpMethod = method
        req.setValue("application/json", forHTTPHeaderField: "Accept")
        if let json {
            req.setValue("application/json", forHTTPHeaderField: "Content-Type")
            req.httpBody = try? JSONSerialization.data(withJSONObject: json, options: [.sortedKeys])
        }
        return req
    }

    private func token() async throws -> String {
        guard let session = sessions.load() else { throw ApiError(status: 401, message: "Signed out. Sign in again.") }
        // A minute early, so a request never leaves with a token about to expire.
        if session.expiresAt != 0 && session.expiresAt - 60 <= now() { return try await refresh(stale: session.accessToken) }
        return session.accessToken
    }

    /// One refresh at a time; a caller whose token another call already replaced gets the new one.
    private func refresh(stale: String) async throws -> String {
        if let running = refreshing { return try await running.value }
        guard let current = sessions.load() else { throw ApiError(status: 401, message: "Signed out. Sign in again.") }
        if current.accessToken != stale { return current.accessToken }
        let task = Task<String, Error> {
            let req = request("POST", "/autofill/session/refresh", json: ["refresh_token": current.refreshToken])
            let fresh: Session
            do {
                fresh = try decode(try await send(req, auth: false))
            } catch let e as ApiError {
                if e.status == 401 {
                    sessions.save(nil)
                    onSignedOut()
                }
                throw e
            }
            var kept = fresh
            if kept.email == nil { kept.email = current.email }
            sessions.save(kept)
            return kept.accessToken
        }
        refreshing = task
        defer { refreshing = nil }
        return try await task.value
    }

    private func send(_ original: URLRequest, auth: Bool = true, retry: Bool = true) async throws -> Data {
        var req = original
        var used: String?
        if auth {
            let t = try await token()
            used = t
            req.setValue("Bearer \(t)", forHTTPHeaderField: "Authorization")
        }
        let answer: (status: Int, body: Data)
        do {
            answer = try await transport.send(req)
        } catch is CancellationError {
            throw CancellationError()
        } catch {
            throw Unreachable()
        }
        let status = answer.status
        let body = answer.body
        if status == 401 && auth && retry, let used {
            _ = try await refresh(stale: used)
            return try await send(original, auth: true, retry: false)
        }
        guard (200...299).contains(status) else {
            throw ApiError(status: status, message: HireLoopAPI.detail(body) ?? HireLoopAPI.defaultMessage(status))
        }
        return body
    }

    /// The answer as `T`. An answer that isn't the JSON the app expects (a
    /// captive portal's page, a proxy's error, an older or newer server)
    /// becomes an `ApiError`, so callers that handle server errors handle it
    /// too.
    private func decode<T: Decodable>(_ data: Data) throws -> T {
        do {
            return try JSONDecoder().decode(T.self, from: data)
        } catch {
            throw ApiError(status: 0, message: ApiError.unreadable)
        }
    }

    /// FastAPI's `detail`: a sentence, or a list of validation errors.
    public static func detail(_ data: Data) -> String? {
        guard let obj = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any] else { return nil }
        if let s = obj["detail"] as? String { return s.isEmpty ? nil : String(s.prefix(300)) }
        if let list = obj["detail"] as? [[String: Any]], let msg = list.first?["msg"] as? String { return String(msg.prefix(300)) }
        return nil
    }

    static func defaultMessage(_ status: Int) -> String {
        switch status {
        case 401: return "Signed out. Sign in again."
        case 403: return "Only applicant accounts can use this."
        case 404: return "Not found."
        case 300...399: return "Your HireLoop server tried to send this app to another address. Check the address."
        case 500...599: return "Your HireLoop server had a problem. Try again."
        default: return "The server answered \(status)."
        }
    }
}
