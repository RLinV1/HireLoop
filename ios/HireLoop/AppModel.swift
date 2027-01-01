import AuthenticationServices
import Foundation
import HireLoopCore
import Observation
import WebKit

enum Screen: Equatable {
    case starting
    case signIn
    /// Signed in, but the server couldn't be reached at launch: the session is kept for Try again.
    case offline(String)
    case signedIn(Account)
}

/// The four tabs, in bar order. Swipe is the main screen, the one shown at sign-in.
enum Tab: Hashable { case swipe, autoApply, documents, profile }

/// The app's state and what the screens can do. Logic lives in HireLoopCore;
/// this only wires it to the Keychain, the settings and the website view.
@Observable
@MainActor
final class AppModel {
    private(set) var screen: Screen = .starting
    var tab: Tab = .swipe

    private(set) var signInBusy = false
    var signInError: String?

    private(set) var stats: Stats?
    private(set) var statsLoading = false
    private(set) var statsError: String?

    /// The Auto Apply tab's switches (the website's Settings > Auto Apply), as `AutoApplyPanel` keeps them.
    private(set) var autoApplyState = AutoApplyState()
    /// Nil until read.
    var autoApply: AutoApplySettings? { autoApplyState.settings }
    var autoApplySaving: Bool { autoApplyState.saving }
    var autoApplyError: String? { autoApplyState.error }

    private(set) var deck: SwipeDeck?
    private(set) var deckState = DeckState()

    private(set) var signingOut = false
    /// The website the Documents and Profile tabs show, or nil until the API names one or the user types it.
    private(set) var webAddress: String?
    /// The Jobs page's filters, as the signed-in server lists them (docs/app-parity.md).
    private(set) var contract = AppContract.bundled
    /// The swipe deck's Date Posted choice, as the Jobs page's.
    private(set) var postedWithin: Int?
    /// The deck's filters, as the Jobs page's (HireLoopCore/DeckFilters.swift).
    private(set) var filters = DeckFilters()
    /// What the server lists for Location, Role and Start Date: loaded when Filters first opens, dropped at sign-out.
    private(set) var filterLists: FilterLists?
    private(set) var filterListsLoading = false
    private(set) var filterListsError: String?
    /// A file the website saved, for the share sheet.
    var savedFile: SavedFile?

    /// The Documents and Profile tabs' website views.
    @ObservationIgnored let documents = WebHolder(path: "/resumes")
    @ObservationIgnored let profile = WebHolder(path: "/profile")
    var websites: [WebHolder] { [documents, profile] }
    @ObservationIgnored private let settings = Settings()
    @ObservationIgnored private let sessions = KeychainSessionStore()
    @ObservationIgnored private var api: HireLoopAPI?
    @ObservationIgnored private var websiteSignedInAt: Date?
    /// The deck's company logos for this session, from the signed-in server only (HireLoopCore/Logo.swift).
    @ObservationIgnored private(set) var logos: LogoCache?
    /// The store of the client in use; retired with it, so an old client's late request can't touch the next session.
    @ObservationIgnored private var clientStore: ClientSessionStore?
    /// The Date Posted choice where the deck's source, off the main actor, reads it at each refill.
    @ObservationIgnored private let postedWithinBox = LockedBox<Int?>(nil)
    @ObservationIgnored private let filtersBox = LockedBox(DeckFilters())
    /// Only the newest read of the statistics is shown; sign-out drops the rest.
    @ObservationIgnored private let statsReads = Latest()
    /// One save at a time; reads that overlapped a save, or that a newer read overtook, are dropped.
    @ObservationIgnored private let autoApplyPanel = AutoApplyPanel()

    var savedAddress: String { settings.serverAddress ?? "" }

    init() {
        #if DEBUG
        if ProcessInfo.processInfo.arguments.contains("-uitest-reset") {
            settings.clearAll()
        }
        #endif
        if !settings.installed {
            // The Keychain outlives a delete of the app: an earlier install's session and swipes go.
            sessions.save(nil)
            settings.savedDeck = nil
            settings.installed = true
        }
        webAddress = settings.webAddress
        contract = settings.contract
        postedWithin = contract.validDays(settings.postedWithin)
        filters = DeckFilters.decode(settings.deckFilters, contract)
        autoApplyPanel.onChange = { [weak self] state in self?.autoApplyState = state }
        for holder in websites {
            holder.onSaved = { [weak self] url in self?.savedFile = SavedFile(url: url) }
            holder.onLogin = { [weak self, weak holder] in
                guard let self, let holder else { return }
                self.signWebsiteIn(holder)
            }
        }
        if let address = settings.serverAddress, sessions.load() != nil, let client = try? makeClient(address) {
            api = client
            Task { await openAccount() }
        } else {
            screen = .signIn
        }
    }

    func signIn(address: String, email: String, password: String) {
        let parsed: String
        do {
            parsed = try ServerAddress.parse(address)
        } catch {
            signInError = error.userMessage
            return
        }
        guard !email.trimmingCharacters(in: .whitespaces).isEmpty, !password.isEmpty else {
            signInError = "Enter your email and password."
            return
        }
        Task { await enter(parsed) { try await $0.signIn(email: email, password: password) } }
    }

    func signInOnWebsite(address: String, open: @escaping @MainActor (URL) async throws -> URL) async {
        let parsed: String
        do {
            parsed = try ServerAddress.parse(address)
        } catch {
            signInError = error.userMessage
            return
        }
        await enter(parsed) { client in
            let config = try await client.checked()
            let verifier = WebSignIn.verifier()
            guard let web = WebAddress.guess(webUrl: config.webUrl, serverAddress: parsed),
                  let page = WebSignIn.page(web: web, challenge: WebSignIn.challenge(verifier)) else {
                throw ApiError(status: 0, message: "Your server doesn't name its website. Sign in with your password.")
            }
            guard let code = WebSignIn.code(try await open(page)) else {
                throw ApiError(status: 0, message: "The website didn't finish signing you in. Try again.")
            }
            try await client.signIn(code: code, verifier: verifier)
        }
    }

    private func enter(_ parsed: String, signIn: @MainActor (HireLoopAPI) async throws -> Void) async {
        guard !signInBusy else { return }
        signInBusy = true
        signInError = nil
        defer { signInBusy = false }
        do {
            let client = try makeClient(parsed)
            try await signIn(client)
            if settings.serverAddress != parsed {
                settings.webAddress = nil
                webAddress = nil
            }
            settings.serverAddress = parsed
            api = client
            await openAccount()
        } catch let e as ASWebAuthenticationSessionError where e.code == .canceledLogin {
            return
        } catch {
            signInError = error.userMessage
        }
    }

    private func signWebsiteIn(_ holder: WebHolder) {
        guard let client = api, let site = holder.site else { return }
        if let last = websiteSignedInAt, Date().timeIntervalSince(last) < 60 { return }
        websiteSignedInAt = Date()
        Task {
            guard let code = try? await client.webViewCode(), api === client, holder.site == site,
                  let page = WebSignIn.handOver(web: site, code: code, next: holder.path) else { return }
            holder.webView?.load(URLRequest(url: page))
        }
    }

    /// A new client for `address`, retiring the last one.
    private func makeClient(_ address: String) throws -> HireLoopAPI {
        clientStore?.retire()
        let store = ClientSessionStore(sessions)
        clientStore = store
        let client = try HireLoopAPI(baseAddress: address, sessions: store, onSignedOut: { [weak self] in
            Task { @MainActor in self?.sessionEnded() }
        })
        logos = LogoCache { domain in try await client.logo(domain: domain) }
        return client
    }

    /// The server refused the refresh token (signed out elsewhere, or
    /// expired): back to sign-in with the reason, instead of every screen
    /// saying "Signed out" on its own.
    private func sessionEnded() {
        guard screen != .signIn, !signingOut else { return }
        leave()
        signInError = "Your session ended. Sign in again."
    }

    /// Opens the account again after the server couldn't be reached, with the saved session.
    func retry() {
        guard case .offline = screen, let address = settings.serverAddress, let client = try? makeClient(address) else { return }
        api = client
        screen = .starting
        Task { await openAccount() }
    }

    private func openAccount() async {
        guard let client = api else { return }
        do {
            let account = try await client.me()
            guard account.accountType == "applicant" else {
                await client.signOut()
                leave()
                signInError = "Sign in with an applicant account."
                return
            }
            let choice = postedWithinBox
            choice.value = postedWithin
            let chosen = filtersBox
            chosen.value = filters
            // What a kill of the app left: unsent swipes (sent again before the first deal) and Undo.
            let owner = SavedDeck.owner(server: settings.serverAddress ?? "", applicantId: account.id)
            let deck = SwipeDeck(source: APIDeckSource(
                api: client, applicantId: account.id, postedWithin: { choice.value }, filters: { chosen.value }
            ), saved: SavedDeck.decode(settings.savedDeck, owner: owner))
            deck.onChange = { [weak self] state in self?.deckState = state }
            deck.onSave = { [weak self, weak deck] saved in
                // An old deck's late write after sign-out saves nothing.
                guard let self, let deck, self.deck === deck else { return }
                self.settings.savedDeck = saved.encoded(owner: owner)
            }
            self.deck = deck
            deckState = deck.state
            screen = .signedIn(account)
            if webAddress == nil { await findWebAddress(client) }
            Task { await readContract(client) }
            await deck.load()
            refreshStats()
        } catch let e as ApiError where e.status == 401 {
            leave()
            signInError = "Signed out. Sign in again."
        } catch {
            offline(error.userMessage)
        }
    }

    /// The website from the API's /autofill/config, unless the user typed one.
    private func findWebAddress(_ client: HireLoopAPI) async {
        guard let server = settings.serverAddress, let config = try? await client.config(),
              let guess = WebAddress.guess(webUrl: config.webUrl, serverAddress: server) else { return }
        // An answer that ends after sign-out, a switch of server or an address
        // the user typed meanwhile is dropped (as `loadFilterLists`).
        guard api === client, webAddress == nil, settings.serverAddress == server else { return }
        settings.webAddress = guess
        webAddress = guess
    }

    /// The address the user typed for the website; a sentence when it isn't one.
    func setWebAddress(_ input: String) -> String? {
        do {
            let parsed = try WebAddress.parse(input)
            settings.webAddress = parsed
            webAddress = parsed
            return nil
        } catch {
            return error.userMessage
        }
    }

    /// Back to asking for the website's address (a website tab's Change address).
    func forgetWebAddress() {
        settings.webAddress = nil
        webAddress = nil
        websites.forEach { $0.reset() }
    }

    /// Reads the server's filters. A choice it no longer offers is dropped, which deals a new deck.
    private func readContract(_ client: HireLoopAPI) async {
        let text: String?
        do {
            text = try await client.contract()
        } catch {
            return
        }
        guard api === client else { return }
        settings.keepContract(text)
        contract = settings.contract
        setPostedWithin(postedWithin)
        setFilters(filters)
    }

    /// A new Date Posted choice deals a new deck.
    func setPostedWithin(_ days: Int?) {
        let valid = contract.validDays(days)
        guard valid != postedWithin else { return }
        settings.postedWithin = valid
        postedWithin = valid
        postedWithinBox.value = valid
        guard let deck else { return }
        Task { await deck.restart() }
    }

    /// New Workplace, Job Type, Experience or Visa choices deal a new deck.
    /// Loads Location, Role and Start Date's lists once per sign-in (Try again after a failure).
    func loadFilterLists() {
        guard filterLists == nil, !filterListsLoading, let client = api else { return }
        filterListsLoading = true
        filterListsError = nil
        Task {
            do {
                async let places = client.locations()
                async let facets = client.facets()
                let lists = try await FilterLists(locations: places, facets: facets)
                if api === client { filterLists = lists }
            } catch {
                if api === client { filterListsError = error.userMessage }
            }
            filterListsLoading = false
        }
    }

    func setFilters(_ new: DeckFilters) {
        let clean = new.kept(contract)
        guard clean != filters else { return }
        settings.deckFilters = clean.encode()
        filters = clean
        filtersBox.value = clean
        guard let deck else { return }
        Task { await deck.restart() }
    }

    /// The server couldn't be reached at launch. The session stays: Try
    /// again opens it with no password, and Sign out ends it.
    private func offline(_ why: String) {
        deck = nil
        deckState = DeckState()
        screen = .offline(why)
    }

    func swipe(_ direction: Swipe) {
        guard let deck else { return }
        Task {
            await deck.swipe(direction)
            if direction == .right, tab == .autoApply { refreshStats() }
        }
    }

    func undo() {
        guard let deck else { return }
        Task {
            await deck.undo()
            if tab == .autoApply { refreshStats() }
        }
    }

    func reloadDeck() {
        guard let deck else { return }
        Task { await deck.load() }
    }

    func clearDeckMessage() { deck?.clearMessage() }

    /// The app is in front again (it may have sat in the background for
    /// hours): an empty deck looks for new matches, and the Auto Apply tab
    /// reads its numbers again. Cards still on the deck stay as they are.
    func cameBack() {
        guard case .signedIn = screen else { return }
        if deckState.needsReload { reloadDeck() }
        if tab == .autoApply {
            refreshStats()
            refreshAutoApply()
        }
    }

    func refreshStats() {
        guard let client = api, case let .signedIn(account) = screen else { return }
        statsLoading = true
        statsError = nil
        let request = statsReads.begin()
        Task {
            do {
                let read = Stats.from(try await client.stages(applicantId: account.id))
                if statsReads.isNewest(request) { stats = read }
            } catch {
                guard statsReads.isNewest(request) else { return }
                statsError = error.userMessage
            }
            if statsReads.isNewest(request) { statsLoading = false }
        }
    }

    /// Reads Auto Apply's settings, as the Auto Apply tab opens.
    func refreshAutoApply() {
        guard let source = autoApplySource() else { return }
        Task { await autoApplyPanel.refresh(source) }
    }

    /// Saves one switch (HireLoopCore/AutoApplyPanel.swift): it flips at once,
    /// goes back if the save fails, and a tap while one is saving sends nothing.
    func setAutoApply(_ item: AutoApplySwitch, on: Bool) {
        guard !autoApplyPanel.state.saving, let source = autoApplySource() else { return }
        Task { await autoApplyPanel.set(source, item, on: on) }
    }

    private func autoApplySource() -> APIAutoApplySource? {
        guard let client = api, case let .signedIn(account) = screen else { return nil }
        return APIAutoApplySource(api: client, applicantId: account.id)
    }

    func signOut() {
        let client = api
        signingOut = true
        Task {
            await client?.signOut()
            if client == nil { sessions.save(nil) }
            leave()
            signingOut = false
        }
    }

    /// The website tabs' own session (from the hand-over or a password sign-in
    /// in a tab) ends at the website too, as the desktop app's does (#694):
    /// their cookies are read first, then the web data is cleared, and the
    /// cookies go to `POST /api/sign-out` in the background with a 5 second
    /// limit (HireLoopCore/WebSignOut.swift). A website that is off or slow
    /// changes nothing here: Sign out has already finished.
    private func endWebsiteSession() {
        let site = webAddress
        let store = WKWebsiteDataStore.default()
        store.httpCookieStore.getAllCookies { cookies in
            // Cleared only once the cookies are read, so the read sees them.
            store.removeData(ofTypes: WKWebsiteDataStore.allWebsiteDataTypes(), modifiedSince: .distantPast) {}
            guard let site else { return }
            Task.detached { await WebSignOut.send(web: site, cookies: cookies) }
        }
    }

    /// Signed out here: the website tabs' session and saved files go too.
    private func leave() {
        clientStore?.retire()
        clientStore = nil
        websiteSignedInAt = nil
        statsReads.reset()
        autoApplyPanel.clear()
        sessions.save(nil)
        settings.savedDeck = nil
        websites.forEach { $0.reset() }
        endWebsiteSession()
        WebHolder.removeSavedFiles()
        api = nil
        logos = nil
        filterLists = nil
        filterListsError = nil
        deck = nil
        deckState = DeckState()
        stats = nil
        statsError = nil
        statsLoading = false
        savedFile = nil
        tab = .swipe
        screen = .signIn
    }
}

/// A value read and written from any thread.
final class LockedBox<T>: @unchecked Sendable {
    private let lock = NSLock()
    private var stored: T
    init(_ value: T) { stored = value }
    var value: T {
        get { lock.lock(); defer { lock.unlock() }; return stored }
        set { lock.lock(); defer { lock.unlock() }; stored = newValue }
    }
}

struct SavedFile: Identifiable {
    let url: URL
    var id: URL { url }
}
