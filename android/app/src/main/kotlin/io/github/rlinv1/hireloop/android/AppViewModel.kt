package io.github.rlinv1.hireloop.android

import android.app.Application
import android.app.DownloadManager
import android.content.Context
import android.os.SystemClock
import android.webkit.CookieManager
import android.webkit.WebStorage
import android.webkit.WebView
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import io.github.rlinv1.hireloop.android.ui.KeptPage
import io.github.rlinv1.hireloop.core.Account
import io.github.rlinv1.hireloop.core.AutoApplyPanel
import io.github.rlinv1.hireloop.core.AutoApplySwitch
import io.github.rlinv1.hireloop.core.AutoApplyState
import io.github.rlinv1.hireloop.core.AppContract
import io.github.rlinv1.hireloop.core.Choice
import io.github.rlinv1.hireloop.core.DeckFilters
import io.github.rlinv1.hireloop.core.FilterChoices
import io.github.rlinv1.hireloop.core.ApiException
import io.github.rlinv1.hireloop.core.ClientSessionStore
import io.github.rlinv1.hireloop.core.HireLoopApi
import io.github.rlinv1.hireloop.core.JobFilter
import io.github.rlinv1.hireloop.core.MemorySessionStore
import io.github.rlinv1.hireloop.core.SavedSwipes
import io.github.rlinv1.hireloop.core.ServerAddress
import io.github.rlinv1.hireloop.core.Stats
import io.github.rlinv1.hireloop.core.Swipe
import io.github.rlinv1.hireloop.core.SwipeDeck
import io.github.rlinv1.hireloop.core.SwipeSender
import io.github.rlinv1.hireloop.core.Unreachable
import io.github.rlinv1.hireloop.core.WebAddress
import io.github.rlinv1.hireloop.core.WebSignIn
import io.github.rlinv1.hireloop.core.WebSignOut
import io.github.rlinv1.hireloop.core.autoApplySource
import io.github.rlinv1.hireloop.core.deckSource
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import java.io.IOException

private val swipeSender = SwipeSender(CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate))

/** Where the website's sign-out goes: not the view model's scope, which a closed screen would cancel. */
private val webSignOuts = CoroutineScope(SupervisorJob() + Dispatchers.IO)

sealed interface Screen {
    data object Starting : Screen
    data object SignIn : Screen
    /** Signed in, but the server couldn't be reached at launch: the session is kept for Try again. */
    data class Offline(val why: String) : Screen
    data class SignedIn(val account: Account) : Screen
}

data class SignInState(val busy: Boolean = false, val error: String? = null)

/** The Filters dialog's Location, Role and Start Date choices, read from the server when it first opens. */
data class FilterOptions(
    val loading: Boolean = false,
    /** The choices by the list the shared file names (`JobFilter.optionsFrom`). */
    val lists: Map<String, List<Choice>> = emptyMap(),
    val error: String? = null,
    val loaded: Boolean = false,
)

data class StatsState(val loading: Boolean = false, val stats: Stats? = null, val error: String? = null)

class AppViewModel(app: Application) : AndroidViewModel(app) {
    private val settings = Settings(app)
    private val sessions = EncryptedSessionStore(app)
    private var api: HireLoopApi? = null

    /** The deck's company logos, from the signed-in server. */
    val logos = Logos { api }
    // Declared before init, which sets it: a property declared after init would be reset to null.
    /** The store of the client in use; retired with it, so an old client's late request can't touch the next session. */
    private var clientStore: ClientSessionStore? = null
    /** The statistics read in flight, if any. */
    private var statsJob: Job? = null
    /** The deck's unsent swipes and Undo on the phone, for the signed-in account; retired at sign-out. */
    private var savedSwipes: SavedSwipes? = null

    private val _screen = MutableStateFlow<Screen>(Screen.Starting)
    val screen: StateFlow<Screen> = _screen.asStateFlow()

    private val _signIn = MutableStateFlow(SignInState())
    val signIn: StateFlow<SignInState> = _signIn.asStateFlow()

    private val _stats = MutableStateFlow(StatsState())
    val stats: StateFlow<StatsState> = _stats.asStateFlow()

    private val autoApplyPanel = AutoApplyPanel()
    /** The Auto Apply tab's switches (the website's Settings > Auto Apply). */
    val autoApply: StateFlow<AutoApplyState> = autoApplyPanel.state

    var deck: SwipeDeck? = null
        private set

    var autoApplyShowing = false

    private val _signingOut = MutableStateFlow(false)
    /** Sign out waits on the server (it ends the session there too); the buttons show it. */
    val signingOut: StateFlow<Boolean> = _signingOut.asStateFlow()

    private val _webAddress = MutableStateFlow(settings.webAddress)
    /** The website the HireLoop tab shows, or null until the API names one or the user types it. */
    val webAddress: StateFlow<String?> = _webAddress.asStateFlow()

    private val _contract = MutableStateFlow(settings.contract)
    /** The Jobs page's filters, as the signed-in server lists them (docs/app-parity.md). */
    val contract: StateFlow<AppContract> = _contract.asStateFlow()

    private val _postedWithin = MutableStateFlow(validDays(settings.postedWithin))
    /** The swipe deck's Date Posted choice, as the Jobs page's. */
    val postedWithin: StateFlow<Int?> = _postedWithin.asStateFlow()

    private val _filterOptions = MutableStateFlow(FilterOptions())
    val filterOptions: StateFlow<FilterOptions> = _filterOptions.asStateFlow()

    private val _filters = MutableStateFlow(settings.deckFilters)
    /** The swipe deck's filters past Date Posted, as the Jobs page's All Filters. */
    val filters: StateFlow<DeckFilters> = _filters.asStateFlow()

    val savedAddress: String get() = settings.serverAddress.orEmpty()

    init {
        val address = settings.serverAddress
        if (address != null && sessions.load() != null) {
            api = client(address)
            viewModelScope.launch { openAccount() }
        } else {
            _screen.value = Screen.SignIn
        }
    }

    fun signIn(address: String, email: String, password: String) {
        val parsed = try {
            ServerAddress.parse(address)
        } catch (e: ServerAddress.Invalid) {
            _signIn.value = SignInState(error = e.message)
            return
        }
        enter(parsed) { it.signIn(email, password) }
    }

    private val _browserPage = MutableStateFlow<String?>(null)
    val browserPage: StateFlow<String?> = _browserPage.asStateFlow()

    fun signInOnWebsite(address: String) {
        val parsed = try {
            ServerAddress.parse(address)
        } catch (e: ServerAddress.Invalid) {
            _signIn.value = SignInState(error = e.message)
            return
        }
        _signIn.value = SignInState(busy = true)
        viewModelScope.launch {
            try {
                val web = WebAddress.guess(HireLoopApi(parsed, MemorySessionStore()).checked().webUrl, parsed)
                if (web == null) {
                    _signIn.value = SignInState(error = "Your server doesn't name its website. Sign in with your password.")
                    return@launch
                }
                val verifier = WebSignIn.verifier()
                settings.pendingSignIn = parsed to verifier
                _browserPage.value = WebSignIn.page(web, WebSignIn.challenge(verifier))
                _signIn.value = SignInState()
            } catch (e: IOException) {
                _signIn.value = SignInState(error = e.message ?: "Couldn't reach that address.")
            }
        }
    }

    fun browserOpened(found: Boolean) {
        _browserPage.value = null
        if (!found) _signIn.value = SignInState(error = "No browser on this phone opens that page. Sign in with your password.")
    }

    fun finishWebsiteSignIn(link: String?) {
        val code = WebSignIn.code(link) ?: return
        if (_screen.value !is Screen.SignIn || _signIn.value.busy) return
        val (server, verifier) = settings.pendingSignIn ?: return
        settings.pendingSignIn = null
        enter(server) { it.signInWithCode(code, verifier) }
    }

    private var websiteSignedInAt: Long? = null

    fun signWebsiteIn(web: String, next: String, open: (String) -> Unit) {
        val client = api ?: return
        val now = SystemClock.elapsedRealtime()
        if (websiteSignedInAt?.let { now - it < 60_000 } == true) return
        websiteSignedInAt = now
        viewModelScope.launch {
            try {
                val code = client.webViewCode()
                if (api === client) open(WebSignIn.handOver(web, code, next))
            } catch (_: IOException) {
                return@launch
            }
        }
    }

    private fun enter(parsed: String, signIn: suspend (HireLoopApi) -> Unit) {
        _signIn.value = SignInState(busy = true)
        viewModelScope.launch {
            try {
                val client = client(parsed)
                signIn(client)
                if (settings.serverAddress != parsed) {
                    settings.webAddress = null
                    _webAddress.value = null
                }
                settings.serverAddress = parsed
                api = client
                openAccount()
                _signIn.value = SignInState()
            } catch (e: IOException) {
                _signIn.value = SignInState(error = e.message ?: "Couldn't reach that address.")
            }
        }
    }

    /** A new client for [address], retiring the last one. */
    private fun client(address: String): HireLoopApi {
        clientStore?.retire()
        val store = ClientSessionStore(sessions)
        clientStore = store
        // A retired client's late refusal must not sign out the session that replaced it.
        return HireLoopApi(address, store, onSignedOut = { if (clientStore === store) sessionEnded() })
    }

    /**
     * The server refused the refresh token (the session was signed out
     * elsewhere, or expired): back to sign-in with the reason, instead of
     * every screen saying "Signed out" on its own.
     */
    private fun sessionEnded() {
        viewModelScope.launch(Dispatchers.Main) {
            if (_screen.value is Screen.SignIn) return@launch
            leave()
            _signIn.value = SignInState(error = "Your session ended. Sign in again.")
        }
    }

    /** Opens the account again after the server couldn't be reached, with the saved session. */
    fun retry() {
        if (_screen.value !is Screen.Offline) return
        val address = settings.serverAddress ?: return
        api = client(address)
        _screen.value = Screen.Starting
        viewModelScope.launch { openAccount() }
    }

    private suspend fun openAccount() {
        val client = api ?: return
        swipeSender.settle()
        if (api !== client) return
        try {
            val account = client.me()
            if (account.accountType != "applicant") {
                client.signOut()
                leave()
                _signIn.value = SignInState(error = "Sign in with an applicant account.")
                return
            }
            val saved = SavedSwipes(sessions.deck, SavedSwipes.owner(settings.serverAddress.orEmpty(), account.id))
            savedSwipes = saved
            deck = SwipeDeck(
                client.deckSource(account.id, postedWithin = { _postedWithin.value }, filters = { _filters.value }),
                saved = saved,
            )
            _screen.value = Screen.SignedIn(account)
            if (_webAddress.value == null) findWebAddress(client)
            viewModelScope.launch { readContract(client) }
            deck?.load()
            refreshStats()
        } catch (e: ApiException) {
            if (e.status == 401) {
                // leave() here, not only in sessionEnded(): that one runs later and
                // finds the sign-in screen already up, so the website's cookies stayed.
                leave()
                _signIn.value = SignInState(error = "Signed out. Sign in again.")
            } else {
                offline(e.message ?: Unreachable.MESSAGE)
            }
        } catch (e: IOException) {
            offline(Unreachable.MESSAGE)
        }
    }

    /** The website from the API's /autofill/config, unless the user typed one. */
    private suspend fun findWebAddress(client: HireLoopApi) {
        val server = settings.serverAddress ?: return
        try {
            val guess = WebAddress.guess(client.config().webUrl, server) ?: return
            // Signed out (or a new client took over) while the config was on its way: the
            // old server's website must not come back for the next sign-in.
            if (api !== client) return
            settings.webAddress = guess
            _webAddress.value = guess
        } catch (_: IOException) {
            // The HireLoop tab asks for the address.
        }
    }

    /** The address the user typed for the website; a sentence when it isn't one. */
    fun setWebAddress(input: String): String? = try {
        val parsed = WebAddress.parse(input)
        settings.webAddress = parsed
        _webAddress.value = parsed
        null
    } catch (e: ServerAddress.Invalid) {
        e.message
    }

    /** A Date Posted choice the list still has, else none. */
    private fun validDays(days: Int?): Int? = days?.takeIf { d -> _contract.value.datePosted.any { it.first == d } }

    /** Reads the server's filters. A choice it no longer offers is dropped, which deals a new deck. */
    private suspend fun readContract(client: HireLoopApi) {
        val text = try {
            client.contract()
        } catch (_: IOException) {
            return
        }
        if (api !== client) return
        settings.keepContract(text)
        _contract.value = settings.contract
        setPostedWithin(validDays(_postedWithin.value))
        setFilters(_filters.value.kept(_contract.value))
    }

    /** A new Date Posted choice deals a new deck. */
    fun setPostedWithin(days: Int?) {
        val valid = validDays(days)
        if (valid == _postedWithin.value) return
        settings.postedWithin = valid
        _postedWithin.value = valid
        val d = deck ?: return
        viewModelScope.launch { d.restart() }
    }

    /** Counts filter-list reads; sign-out bumps it, so a read from before can't land. */
    private var filterReads = 0

    /** Reads the Location, Role and Start Date choices once per sign-in; again only after a failure. */
    fun loadFilterOptions() {
        val client = api ?: return
        val now = _filterOptions.value
        if (now.loading || now.loaded) return
        _filterOptions.value = now.copy(loading = true, error = null)
        val read = ++filterReads
        viewModelScope.launch {
            val result = try {
                val places = FilterChoices.places(client.locations())
                val facets = client.facets()
                FilterOptions(
                    lists = mapOf(
                        JobFilter.PLACES to places,
                        JobFilter.ROLES to FilterChoices.roles(facets.role),
                        JobFilter.SEASONS to FilterChoices.seasons(facets.startTerm),
                    ),
                    loaded = true,
                )
            } catch (e: IOException) {
                FilterOptions(error = e.message ?: Unreachable.MESSAGE)
            }
            // Sign-out reset the lists while this was on its way: keep them reset.
            if (read != filterReads) return@launch
            // A new client (Try again after Offline) took over: read again from it next time,
            // never with the old client's lists marked loaded.
            _filterOptions.value = if (api === client) result else FilterOptions()
        }
    }

    /** New filters deal a new deck, as a new Date Posted choice does. */
    fun setFilters(filters: DeckFilters) {
        if (filters == _filters.value) return
        settings.deckFilters = filters
        _filters.value = filters
        val d = deck ?: return
        viewModelScope.launch { d.restart() }
    }

    /**
     * The server couldn't be reached at launch. The session stays: the
     * Offline screen's Try again opens it with no password, and its Sign out
     * ends it.
     */
    private fun offline(why: String) {
        deck = null
        _screen.value = Screen.Offline(why)
    }

    fun swipe(direction: Swipe) {
        val d = deck ?: return
        swipeSender.launch {
            d.swipe(direction)
            if (direction == Swipe.RIGHT && autoApplyShowing) refreshStats()
        }
    }

    fun undo() {
        val d = deck ?: return
        swipeSender.launch {
            d.undo()
            if (autoApplyShowing) refreshStats()
        }
    }

    fun reloadDeck() {
        val d = deck ?: return
        viewModelScope.launch { d.load() }
    }

    fun clearDeckMessage() = deck?.clearMessage()

    /**
     * The app is in front again (it may have sat in the background for
     * hours): an empty deck looks for new matches, and the Auto Apply tab,
     * when it is the one showing, reads its numbers again. Cards still on
     * the deck stay as they are.
     */
    fun cameBack() {
        if (_screen.value !is Screen.SignedIn) return
        if (deck?.state?.value?.needsReload == true) reloadDeck()
        if (autoApplyShowing) {
            refreshStats()
            refreshAutoApply()
        }
    }

    fun refreshStats() {
        val client = api ?: return
        val account = (screen.value as? Screen.SignedIn)?.account ?: return
        _stats.update { it.copy(loading = true, error = null) }
        // The newest read wins: an older one still in flight (a swipe, then a tab press) is
        // cancelled, so it can't land later and show stale counts.
        statsJob?.cancel()
        statsJob = viewModelScope.launch {
            try {
                val stats = Stats.from(client.stages(account.id))
                _stats.value = StatsState(stats = stats)
            } catch (e: IOException) {
                _stats.update { it.copy(loading = false, error = e.message ?: "Couldn't load your statistics.") }
            }
        }
    }

    /** Reads Auto Apply's settings, as the Auto Apply tab opens. */
    fun refreshAutoApply() {
        val client = api ?: return
        val account = (screen.value as? Screen.SignedIn)?.account ?: return
        viewModelScope.launch { autoApplyPanel.refresh(client.autoApplySource(account.id)) }
    }

    /**
     * Saves one switch (`AutoApplyPanel.set`): it flips at once and goes back
     * if the save fails; a second tap while one is on its way does nothing.
     */
    fun setAutoApply(switch: AutoApplySwitch, on: Boolean) {
        val client = api ?: return
        val account = (screen.value as? Screen.SignedIn)?.account ?: return
        viewModelScope.launch { autoApplyPanel.set(client.autoApplySource(account.id), switch, on) }
    }

    fun signOut() {
        val client = api
        _signingOut.value = true
        viewModelScope.launch {
            client?.signOut()
            leave()
            _signingOut.value = false
        }
    }

    /**
     * The in-app view's disk cache holds the signed-in website's pages (the
     * applicant's resumes, applications, profile). It belongs to the app, not
     * to one view, so a short-lived view clears it.
     */
    private fun clearWebCache() {
        try {
            WebView(getApplication()).apply {
                clearCache(true)
                destroy()
            }
        } catch (_: Exception) {
            // No WebView on this phone (it can't have cached anything).
        }
    }

    /**
     * The website tabs' pages and history, by tab, from an activity Android
     * recreated, for the next activity's tabs to open again (#695). Memory
     * only, on the main thread; sign-out drops them.
     */
    val keptPages = mutableMapOf<String, KeptPage>()

    /**
     * The website tabs' own session (from the hand-over or a password sign-in
     * in a tab) ends at the website too, as the desktop app's does (#694):
     * their cookies are read before [leave] clears them and sent to
     * `POST /api/sign-out` in the background, with a 5 second limit
     * ([WebSignOut]). A website that is off or slow changes nothing here:
     * Sign out has already finished. Downloads still waiting in the phone's
     * DownloadManager carry the same cookies (`WebScreen.download`), so they
     * are removed; a finished download is kept.
     */
    private fun endWebsiteSession() {
        val web = _webAddress.value
        val cookie = web?.let {
            try {
                CookieManager.getInstance().getCookie(it)
            } catch (_: Exception) {
                // No WebView on this phone: there are no website cookies.
                null
            }
        }
        if (web != null && !cookie.isNullOrBlank()) webSignOuts.launch { WebSignOut.send(web, cookie) }
        removePendingDownloads()
    }

    /** The app's own downloads not yet finished: DownloadManager lists only this app's. */
    private fun removePendingDownloads() {
        try {
            val downloads = getApplication<Application>().getSystemService(Context.DOWNLOAD_SERVICE) as? DownloadManager ?: return
            val waiting = DownloadManager.Query().setFilterByStatus(
                DownloadManager.STATUS_PENDING or DownloadManager.STATUS_RUNNING or DownloadManager.STATUS_PAUSED,
            )
            val ids = downloads.query(waiting)?.use { rows ->
                val column = rows.getColumnIndexOrThrow(DownloadManager.COLUMN_ID)
                buildList { while (rows.moveToNext()) add(rows.getLong(column)) }
            }.orEmpty()
            if (ids.isNotEmpty()) downloads.remove(*ids.toLongArray())
        } catch (_: Exception) {
            // A phone with no download service has nothing waiting.
        }
    }

    /** Signed out here: the HireLoop tab's website session goes too. */
    private fun leave() {
        keptPages.clear()
        clientStore?.retire()
        clientStore = null
        // The saved tokens go too, straight from the encrypted store (the retired client's
        // store no longer writes): a 401 from /auth/me after a refresh that worked would
        // otherwise leave them for the next launch to open again.
        sessions.save(null)
        websiteSignedInAt = null
        // The account's unsent swipes go with its session; one still on its way can't save them again.
        savedSwipes?.retire()
        savedSwipes = null
        sessions.deck.write(null)
        statsJob?.cancel()
        statsJob = null
        filterReads++
        _filterOptions.value = FilterOptions()
        logos.clear()
        endWebsiteSession()
        CookieManager.getInstance().removeAllCookies(null)
        CookieManager.getInstance().flush()
        WebStorage.getInstance().deleteAllData()
        clearWebCache()
        api = null
        deck = null
        _stats.value = StatsState()
        autoApplyPanel.clear()
        _screen.value = Screen.SignIn
    }
}
