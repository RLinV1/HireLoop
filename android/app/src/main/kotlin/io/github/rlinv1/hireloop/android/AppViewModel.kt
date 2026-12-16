package io.github.rlinv1.hireloop.android

import android.app.Application
import android.webkit.CookieManager
import android.webkit.WebStorage
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import io.github.rlinv1.hireloop.core.Account
import io.github.rlinv1.hireloop.core.DatePosted
import io.github.rlinv1.hireloop.core.ApiException
import io.github.rlinv1.hireloop.core.HireLoopApi
import io.github.rlinv1.hireloop.core.ServerAddress
import io.github.rlinv1.hireloop.core.Stats
import io.github.rlinv1.hireloop.core.Swipe
import io.github.rlinv1.hireloop.core.SwipeDeck
import io.github.rlinv1.hireloop.core.WebAddress
import io.github.rlinv1.hireloop.core.deckSource
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import java.io.IOException

sealed interface Screen {
    data object Starting : Screen
    data object SignIn : Screen
    data class SignedIn(val account: Account) : Screen
}

data class SignInState(val busy: Boolean = false, val error: String? = null)

data class StatsState(val loading: Boolean = false, val stats: Stats? = null, val error: String? = null)

class AppViewModel(app: Application) : AndroidViewModel(app) {
    private val settings = Settings(app)
    private val sessions = EncryptedSessionStore(app)
    private var api: HireLoopApi? = null

    private val _screen = MutableStateFlow<Screen>(Screen.Starting)
    val screen: StateFlow<Screen> = _screen.asStateFlow()

    private val _signIn = MutableStateFlow(SignInState())
    val signIn: StateFlow<SignInState> = _signIn.asStateFlow()

    private val _stats = MutableStateFlow(StatsState())
    val stats: StateFlow<StatsState> = _stats.asStateFlow()

    var deck: SwipeDeck? = null
        private set

    private val _webAddress = MutableStateFlow(settings.webAddress)
    /** The website the HireLoop tab shows, or null until the API names one or the user types it. */
    val webAddress: StateFlow<String?> = _webAddress.asStateFlow()

    private val _postedWithin = MutableStateFlow(DatePosted.valid(settings.postedWithin))
    /** The swipe deck's Date Posted choice, as the Jobs page's. */
    val postedWithin: StateFlow<Int?> = _postedWithin.asStateFlow()

    val savedAddress: String get() = settings.serverAddress.orEmpty()

    init {
        val address = settings.serverAddress
        if (address != null && sessions.load() != null) {
            api = HireLoopApi(address, sessions)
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
        _signIn.value = SignInState(busy = true)
        viewModelScope.launch {
            try {
                val client = HireLoopApi(parsed, sessions)
                client.signIn(email, password)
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

    private suspend fun openAccount() {
        val client = api ?: return
        try {
            val account = client.me()
            if (account.accountType != "applicant") {
                client.signOut()
                _screen.value = Screen.SignIn
                _signIn.value = SignInState(error = "Sign in with an applicant account.")
                return
            }
            deck = SwipeDeck(client.deckSource(account.id, postedWithin = { _postedWithin.value }))
            _screen.value = Screen.SignedIn(account)
            if (_webAddress.value == null) findWebAddress(client)
            deck?.load()
            refreshStats()
        } catch (e: ApiException) {
            if (e.status == 401) {
                _screen.value = Screen.SignIn
                _signIn.value = SignInState(error = "Signed out. Sign in again.")
            } else {
                offline(e.message)
            }
        } catch (e: IOException) {
            offline("Couldn't reach your HireLoop server.")
        }
    }

    /** The website from the API's /autofill/config, unless the user typed one. */
    private suspend fun findWebAddress(client: HireLoopApi) {
        val server = settings.serverAddress ?: return
        try {
            val guess = WebAddress.guess(client.config().webUrl, server) ?: return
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

    /** A new Date Posted choice deals a new deck. */
    fun setPostedWithin(days: Int?) {
        val valid = DatePosted.valid(days)
        if (valid == _postedWithin.value) return
        settings.postedWithin = valid
        _postedWithin.value = valid
        val d = deck ?: return
        viewModelScope.launch { d.restart() }
    }

    private fun offline(why: String?) {
        _screen.value = Screen.SignIn
        _signIn.value = SignInState(error = "$why Check that your server is running, then sign in again.")
    }

    fun swipe(direction: Swipe) {
        val d = deck ?: return
        viewModelScope.launch {
            d.swipe(direction)
            if (direction == Swipe.RIGHT) refreshStats()
        }
    }

    fun undo() {
        val d = deck ?: return
        viewModelScope.launch {
            d.undo()
            refreshStats()
        }
    }

    fun reloadDeck() {
        val d = deck ?: return
        viewModelScope.launch { d.load() }
    }

    fun clearDeckMessage() = deck?.clearMessage()

    fun refreshStats() {
        val client = api ?: return
        val account = (screen.value as? Screen.SignedIn)?.account ?: return
        _stats.update { it.copy(loading = true, error = null) }
        viewModelScope.launch {
            try {
                val stats = Stats.from(client.applications(account.id))
                _stats.value = StatsState(stats = stats)
            } catch (e: IOException) {
                _stats.update { it.copy(loading = false, error = e.message ?: "Couldn't load your statistics.") }
            }
        }
    }

    fun signOut() {
        val client = api
        viewModelScope.launch {
            client?.signOut()
            // The HireLoop tab's website session goes too.
            CookieManager.getInstance().removeAllCookies(null)
            CookieManager.getInstance().flush()
            WebStorage.getInstance().deleteAllData()
            api = null
            deck = null
            _stats.value = StatsState()
            _screen.value = Screen.SignIn
        }
    }
}
