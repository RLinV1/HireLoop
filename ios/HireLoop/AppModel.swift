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

enum Tab: Hashable { case web, swipe, stats }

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

    private(set) var deck: SwipeDeck?
    private(set) var deckState = DeckState()

    private(set) var signingOut = false
    /// The website the HireLoop tab shows, or nil until the API names one or the user types it.
    private(set) var webAddress: String?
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

    @ObservationIgnored let web = WebHolder()
    @ObservationIgnored private let settings = Settings()
    @ObservationIgnored private let sessions = KeychainSessionStore()
    @ObservationIgnored private var api: HireLoopAPI?
    /// The deck's company logos for this session, from the signed-in server only (HireLoopCore/Logo.swift).
    @ObservationIgnored private(set) var logos: LogoCache?
    /// The store of the client in use; retired with it, so an old client's late request can't touch the next session.
    @ObservationIgnored private var clientStore: ClientSessionStore?
    /// The Date Posted choice where the deck's source, off the main actor, reads it at each refill.
    @ObservationIgnored private let postedWithinBox = LockedBox<Int?>(nil)
    @ObservationIgnored private let filtersBox = LockedBox(DeckFilters())

    var savedAddress: String { settings.serverAddress ?? "" }

    init() {
        #if DEBUG
        if ProcessInfo.processInfo.arguments.contains("-uitest-reset") {
            settings.clearAll()
        }
        #endif
        if !settings.installed {
            sessions.save(nil)
            settings.installed = true
        }
        webAddress = settings.webAddress
        postedWithin = DatePosted.valid(settings.postedWithin)
        filters = DeckFilters.decode(settings.deckFilters)
        web.onSaved = { [weak self] url in self?.savedFile = SavedFile(url: url) }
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
        signInBusy = true
        signInError = nil
        Task {
            defer { signInBusy = false }
            do {
                let client = try makeClient(parsed)
                try await client.signIn(email: email, password: password)
                if settings.serverAddress != parsed {
                    settings.webAddress = nil
                    webAddress = nil
                }
                settings.serverAddress = parsed
                api = client
                await openAccount()
            } catch {
                signInError = error.userMessage
            }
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
        logos = LogoCache { domain in await client.logo(domain: domain) }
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
            let deck = SwipeDeck(source: APIDeckSource(
                api: client, applicantId: account.id, postedWithin: { choice.value }, filters: { chosen.value }
            ))
            deck.onChange = { [weak self] state in self?.deckState = state }
            self.deck = deck
            deckState = deck.state
            screen = .signedIn(account)
            if webAddress == nil { await findWebAddress(client) }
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

    /// Back to asking for the website's address (the HireLoop tab's Change address).
    func forgetWebAddress() {
        settings.webAddress = nil
        webAddress = nil
        web.reset()
    }

    /// A new Date Posted choice deals a new deck.
    func setPostedWithin(_ days: Int?) {
        let valid = DatePosted.valid(days)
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
        let clean = DeckFilters.decode(new.encode())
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
            if direction == .right { refreshStats() }
        }
    }

    func undo() {
        guard let deck else { return }
        Task {
            await deck.undo()
            refreshStats()
        }
    }

    func reloadDeck() {
        guard let deck else { return }
        Task { await deck.load() }
    }

    func clearDeckMessage() { deck?.clearMessage() }

    func refreshStats() {
        guard let client = api, case let .signedIn(account) = screen else { return }
        statsLoading = true
        statsError = nil
        Task {
            do {
                stats = Stats.from(try await client.applications(applicantId: account.id))
                statsLoading = false
            } catch {
                statsLoading = false
                statsError = error.userMessage
            }
        }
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

    /// Signed out here: the HireLoop tab's website session and saved files go too.
    private func leave() {
        clientStore?.retire()
        clientStore = nil
        sessions.save(nil)
        web.reset()
        WKWebsiteDataStore.default().removeData(ofTypes: WKWebsiteDataStore.allWebsiteDataTypes(), modifiedSince: .distantPast) {}
        WebHolder.removeSavedFiles()
        api = nil
        logos = nil
        filterLists = nil
        filterListsError = nil
        deck = nil
        deckState = DeckState()
        stats = nil
        statsError = nil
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
