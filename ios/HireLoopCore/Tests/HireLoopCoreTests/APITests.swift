import XCTest
@testable import HireLoopCore
#if canImport(FoundationNetworking)
import FoundationNetworking
#endif

/// Answers by method and path; records every request.
final class FakeTransport: HTTPTransport, @unchecked Sendable {
    typealias Handler = (URLRequest) throws -> (Int, String)
    private let lock = NSLock()
    private var handlers: [String: Handler] = [:]
    private(set) var requests: [URLRequest] = []

    func on(_ method: String, _ path: String, _ handler: @escaping Handler) {
        lock.withLock { handlers["\(method) \(path)"] = handler }
    }

    func on(_ method: String, _ path: String, status: Int = 200, _ body: String) {
        on(method, path) { _ in (status, body) }
    }

    private var bytes: [String: (Int, Data)] = [:]

    /// An answer with raw bytes (an image), not text.
    func on(_ method: String, _ path: String, status: Int = 200, data: Data) {
        lock.withLock { bytes["\(method) \(path)"] = (status, data) }
    }

    var sent: [String] { lock.withLock { requests.map { "\($0.httpMethod ?? "") \($0.url!.path)" } } }

    func send(_ request: URLRequest) async throws -> (status: Int, body: Data) {
        let key = "\(request.httpMethod ?? "") \(request.url!.path)"
        let (handler, raw): (Handler?, (Int, Data)?) = lock.withLock {
            requests.append(request)
            return (handlers[key], bytes[key])
        }
        if let raw { return raw }
        guard let handler else { return (404, Data(#"{"detail":"Not found"}"#.utf8)) }
        let (status, body) = try handler(request)
        return (status, Data(body.utf8))
    }
}

struct Offline: Error {}

final class HireLoopAPITests: XCTestCase {
    let config = #"{"service":"workit-autofill","version":1,"web_url":"http://localhost:3000"}"#
    let sessionJSON = #"{"access_token":"a1","refresh_token":"r1","expires_at":0,"email":"me@example.com"}"#

    func api(_ t: FakeTransport, _ store: SessionStore = MemorySessionStore(), now: Int64 = 1_000, signedOut: @escaping @Sendable () -> Void = {}) throws -> HireLoopAPI {
        try HireLoopAPI(baseAddress: "https://hireloop.example.com", sessions: store, transport: t, now: { now }, onSignedOut: signedOut)
    }

    func testSignInChecksTheAddressFirst() async throws {
        let t = FakeTransport()
        t.on("GET", "/autofill/config", config)
        t.on("POST", "/autofill/session", sessionJSON)
        let store = MemorySessionStore()
        let session = try await api(t, store).signIn(email: " me@example.com ", password: "pw")
        XCTAssertEqual(session.accessToken, "a1")
        XCTAssertEqual(store.load()?.refreshToken, "r1")
        XCTAssertEqual(t.sent, ["GET /autofill/config", "POST /autofill/session"])
        let body = try JSONSerialization.jsonObject(with: t.requests[1].httpBody!) as! [String: String]
        XCTAssertEqual(body["email"], "me@example.com")
        XCTAssertNil(t.requests[0].value(forHTTPHeaderField: "Authorization"))
    }

    func testACodeFromTheWebsiteSignsInWithoutAPassword() async throws {
        let t = FakeTransport()
        t.on("POST", "/apply-app/session", sessionJSON)
        let store = MemorySessionStore()
        try await api(t, store).signIn(code: "the-code", verifier: "the-verifier")
        let body = try JSONSerialization.jsonObject(with: t.requests[0].httpBody!) as! [String: String]
        XCTAssertEqual(body, ["code": "the-code", "verifier": "the-verifier"])
        XCTAssertNil(t.requests[0].value(forHTTPHeaderField: "Authorization"))
        XCTAssertEqual(store.load()?.accessToken, "a1")
    }

    func testARefusedCodeKeepsTheAppSignedOut() async throws {
        let t = FakeTransport()
        t.on("POST", "/apply-app/session", status: 400, #"{"detail":"That sign-in is over. Start it again."}"#)
        let store = MemorySessionStore()
        do {
            try await api(t, store).signIn(code: "old", verifier: "v")
            XCTFail("signed in")
        } catch let e as ApiError {
            XCTAssertEqual(e.message, "That sign-in is over. Start it again.")
        }
        XCTAssertNil(store.load())
    }

    func testTheWebsiteTabsCodeIsAskedForWithTheAppsSession() async throws {
        let t = FakeTransport()
        t.on("POST", "/apply-app/web-view-code", status: 201, #"{"code":"c","expires_in":60}"#)
        let store = MemorySessionStore(Session(accessToken: "a1", refreshToken: "r1"))
        let code = try await api(t, store).webViewCode()
        XCTAssertEqual(code, "c")
        XCTAssertEqual(t.requests[0].value(forHTTPHeaderField: "Authorization"), "Bearer a1")
    }

    func testNoPasswordToAServerThatIsntHireLoop() async throws {
        let t = FakeTransport()
        t.on("GET", "/autofill/config", #"{"service":"something-else"}"#)
        do {
            _ = try await api(t).signIn(email: "me@example.com", password: "pw")
            XCTFail("signed in")
        } catch let e as ApiError {
            XCTAssertEqual(e.message, "That address isn't a HireLoop API.")
        }
        XCTAssertEqual(t.sent, ["GET /autofill/config"])
    }

    func testWrongPasswordGivesTheServersSentence() async throws {
        let t = FakeTransport()
        t.on("GET", "/autofill/config", config)
        t.on("POST", "/autofill/session", status: 401, #"{"detail":"Wrong email or password."}"#)
        do {
            _ = try await api(t).signIn(email: "me@example.com", password: "pw")
            XCTFail("signed in")
        } catch let e as ApiError {
            XCTAssertEqual(e.status, 401)
            XCTAssertEqual(e.message, "Wrong email or password.")
        }
    }

    func testRedirectIsAnErrorNotFollowed() async throws {
        let t = FakeTransport()
        t.on("GET", "/autofill/config", status: 302, "")
        do {
            _ = try await api(t).config()
            XCTFail("followed")
        } catch let e as ApiError {
            XCTAssertEqual(e.status, 302)
        }
    }

    func testUnreadableAnswerIsAnApiError() async throws {
        let t = FakeTransport()
        t.on("GET", "/autofill/config", "<html>Sign in to the hotel Wi-Fi</html>")
        do {
            _ = try await api(t).config()
            XCTFail("decoded")
        } catch let e as ApiError {
            XCTAssertEqual(e.message, ApiError.unreadable)
        }
    }

    func testUnreachableHidesTheSystemsMessage() async throws {
        let t = FakeTransport()
        t.on("GET", "/autofill/config") { _ in throw URLError(.cannotConnectToHost) }
        do {
            _ = try await api(t).config()
            XCTFail("reached")
        } catch {
            XCTAssertTrue(error is Unreachable)
            XCTAssertEqual(error.userMessage, Unreachable.message)
        }
    }

    func testBearerAndEncodedIds() async throws {
        let t = FakeTransport()
        t.on("GET", "/applicants/abc/auto-apply/matches", "[]")
        let store = MemorySessionStore(Session(accessToken: "a1", refreshToken: "r1"))
        _ = try await api(t, store).matches(applicantId: "abc", size: 5, postedWithin: 3)
        let req = t.requests[0]
        XCTAssertEqual(req.value(forHTTPHeaderField: "Authorization"), "Bearer a1")
        XCTAssertEqual(req.url?.query, "size=5&posted_within=3")
        // An id can't add a path step or a query.
        _ = try? await api(t, store).queue(applicantId: "../x?y", jobId: "j")
        XCTAssertEqual(t.requests[1].url?.absoluteString, "https://hireloop.example.com/applicants/..%2Fx%3Fy/applications")
    }

    func testAnOlderServerWithoutTheSettingsIsToldApart() async throws {
        for (status, body, older) in [(404, #"{"detail":"Not Found"}"#, true), (405, #"{"detail":"Method Not Allowed"}"#, true),
                                      (404, #"{"detail":"Applicant not found."}"#, false), (500, #"{"detail":"boom"}"#, false)] {
            let t = FakeTransport()
            t.on("GET", "/applicants/me1/auto-apply/settings", status: status, body)
            let c = try api(t, MemorySessionStore(Session(accessToken: "a1", refreshToken: "r1")))
            do {
                _ = try await c.autoApplySettings(applicantId: "me1")
                XCTFail("\(status) answered")
            } catch {
                XCTAssertEqual(error.olderServer, older, "\(status) \(body)")
            }
        }
        XCTAssertFalse(Unreachable().olderServer)
    }

    func testAutoApplySettingsAreReadAndSavedOneSwitchAtATime() async throws {
        let t = FakeTransport()
        t.on("GET", "/applicants/me1/auto-apply/settings", #"{"submit_for_me":true,"submit_without_review":true,"swipe_deck":false}"#)
        t.on("PUT", "/applicants/me1/auto-apply/settings") { req in
            let sent = String(data: req.httpBody ?? Data(), encoding: .utf8)
            XCTAssertEqual(sent, #"{"submit_for_me":false}"#)
            XCTAssertEqual(req.value(forHTTPHeaderField: "Content-Type"), "application/json")
            return (200, #"{"submit_for_me":false,"submit_without_review":true,"swipe_deck":false}"#)
        }
        let client = try api(t, MemorySessionStore(Session(accessToken: "a1", refreshToken: "r1")))
        let settings = try await client.autoApplySettings(applicantId: "me1")
        XCTAssertEqual(settings, AutoApplySettings(submitWithoutReview: true))
        let saved = try await client.saveAutoApplySwitch(applicantId: "me1", .submitForMe, on: false)
        XCTAssertEqual(saved, AutoApplySettings(submitForMe: false, submitWithoutReview: true))
        XCTAssertEqual(t.sent, ["GET /applicants/me1/auto-apply/settings", "PUT /applicants/me1/auto-apply/settings"])
    }

    func testAutoApplySettingsTakeTheDefaultsForMissingKeys() throws {
        let decode = { (json: String) in try JSONDecoder().decode(AutoApplySettings.self, from: Data(json.utf8)) }
        // An older server sends only some keys; a newer one adds keys the app doesn't know.
        XCTAssertEqual(try decode("{}"), AutoApplySettings())
        XCTAssertEqual(try decode(#"{"submit_for_me":false}"#), AutoApplySettings(submitForMe: false))
        XCTAssertEqual(try decode(#"{"swipe_deck":true,"create_account_for_me":false}"#), AutoApplySettings(createAccountForMe: false))
        XCTAssertThrowsError(try decode(#"{"submit_for_me":"yes"}"#), "a wrong type still fails")
    }

    func testExpiredTokenRefreshedOnceForConcurrentCalls() async throws {
        let t = FakeTransport()
        t.on("POST", "/autofill/session/refresh", #"{"access_token":"a2","refresh_token":"r2","expires_at":99999}"#)
        t.on("GET", "/applicants/me1/applications") { req in
            XCTAssertEqual(req.value(forHTTPHeaderField: "Authorization"), "Bearer a2")
            return (200, "[]")
        }
        let store = MemorySessionStore(Session(accessToken: "a1", refreshToken: "r1", expiresAt: 1_030, email: "me@example.com"))
        let client = try api(t, store, now: 1_000)
        async let one = client.applications(applicantId: "me1")
        async let two = client.applications(applicantId: "me1")
        _ = try await (one, two)
        XCTAssertEqual(t.sent.filter { $0 == "POST /autofill/session/refresh" }.count, 1)
        XCTAssertEqual(store.load()?.accessToken, "a2")
        XCTAssertEqual(store.load()?.email, "me@example.com")
    }

    func testStagesComeFromTheLightReadAndAnOlderServersFullList() async throws {
        let row = #"{"job":{"id":"j1","title":"t","company":"c"},"stage":"queued","added_at":"2026-12-01T00:00:00Z"}"#
        for (status, body, want) in [
            (200, #"[{"job_id":"j1","stage":"applied","applied_at":"2026-12-01T00:00:00Z"}]"#, StageRow(stage: "applied", appliedAt: "2026-12-01T00:00:00Z")),
            (422, #"{"detail":[{"msg":"Input should be a valid UUID"}]}"#, StageRow(stage: "queued")),
        ] {
            let t = FakeTransport()
            t.on("GET", "/applicants/me1/applications/stages") { _ in (status, body) }
            t.on("GET", "/applicants/me1/applications") { _ in (200, "[\(row)]") }
            let store = MemorySessionStore(Session(accessToken: "a1", refreshToken: "r1", expiresAt: 99_999, email: "me@example.com"))
            let got = try await api(t, store, now: 1_000).stages(applicantId: "me1")
            XCTAssertEqual(got, [want])
        }
    }

    func testA401RefreshesAndRetriesOnce() async throws {
        let t = FakeTransport()
        t.on("POST", "/autofill/session/refresh", #"{"access_token":"a2","refresh_token":"r2"}"#)
        t.on("GET", "/auth/me") { req in
            req.value(forHTTPHeaderField: "Authorization") == "Bearer a1"
                ? (401, #"{"detail":"Token expired"}"#)
                : (200, #"{"id":"me1","email":"me@example.com","account_type":"applicant"}"#)
        }
        let store = MemorySessionStore(Session(accessToken: "a1", refreshToken: "r1"))
        let me = try await api(t, store).me()
        XCTAssertEqual(me.id, "me1")
        XCTAssertEqual(t.sent, ["GET /auth/me", "POST /autofill/session/refresh", "GET /auth/me"])
    }

    func testRefusedRefreshSignsOut() async throws {
        let t = FakeTransport()
        t.on("POST", "/autofill/session/refresh", status: 401, #"{"detail":"Signed out. Sign in again."}"#)
        t.on("GET", "/auth/me", status: 401, "{}")
        let store = MemorySessionStore(Session(accessToken: "a1", refreshToken: "r1"))
        let called = Expectation()
        do {
            _ = try await api(t, store, signedOut: { called.fulfill() }).me()
            XCTFail("signed in")
        } catch let e as ApiError {
            XCTAssertEqual(e.status, 401)
        }
        XCTAssertNil(store.load())
        XCTAssertTrue(called.done)
    }

    func testSignOutEndsTheServerSessionAndForgets() async throws {
        let t = FakeTransport()
        t.on("POST", "/autofill/session/logout", status: 204, "")
        let store = MemorySessionStore(Session(accessToken: "a1", refreshToken: "r1"))
        let c1 = try api(t, store)
        await c1.signOut()
        XCTAssertEqual(t.requests.first?.value(forHTTPHeaderField: "Authorization"), "Bearer a1")
        XCTAssertNil(store.load())
        // Offline: still signed out here.
        let t2 = FakeTransport()
        t2.on("POST", "/autofill/session/logout") { _ in throw URLError(.notConnectedToInternet) }
        let store2 = MemorySessionStore(Session(accessToken: "a1", refreshToken: "r1"))
        let c2 = try api(t2, store2)
        await c2.signOut()
        XCTAssertNil(store2.load())
    }

    func testRetiredStoreNeitherReadsNorWrites() {
        let inner = MemorySessionStore(Session(accessToken: "a1", refreshToken: "r1"))
        let store = ClientSessionStore(inner)
        XCTAssertEqual(store.load()?.accessToken, "a1")
        store.retire()
        XCTAssertNil(store.load())
        store.save(nil)
        XCTAssertNotNil(inner.load())
    }

    func testDetail() {
        XCTAssertEqual(HireLoopAPI.detail(Data(#"{"detail":"Nope."}"#.utf8)), "Nope.")
        XCTAssertEqual(HireLoopAPI.detail(Data(#"{"detail":[{"msg":"field required"}]}"#.utf8)), "field required")
        XCTAssertNil(HireLoopAPI.detail(Data("oops".utf8)))
    }

    func testDecodesAMatch() throws {
        let json = #"[{"id":"j1","title":"SWE","company":"Acme","apply_url":"https://x","match":87.0,"highlights":[{"text":"Python"}],"extra":1}]"#
        let cards = try JSONDecoder().decode([JobCard].self, from: Data(json.utf8))
        XCTAssertEqual(cards[0].match, 87)
        XCTAssertEqual(cards[0].highlights, [Highlight(text: "Python", met: true)])
    }
}

/// A flag set from any thread.
final class Expectation: @unchecked Sendable {
    private let lock = NSLock()
    private var value = false
    func fulfill() { lock.withLock { value = true } }
    var done: Bool { lock.withLock { value } }
}
