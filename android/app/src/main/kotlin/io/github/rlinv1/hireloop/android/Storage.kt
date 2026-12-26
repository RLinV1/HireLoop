package io.github.rlinv1.hireloop.android

import android.content.Context
import android.content.SharedPreferences
import androidx.security.crypto.EncryptedSharedPreferences
import androidx.security.crypto.MasterKeys
import io.github.rlinv1.hireloop.core.AppContract
import io.github.rlinv1.hireloop.core.DeckFilters
import io.github.rlinv1.hireloop.core.DeckStore
import io.github.rlinv1.hireloop.core.HireLoopApi
import io.github.rlinv1.hireloop.core.Session
import io.github.rlinv1.hireloop.core.SessionStore
import java.security.KeyStore

/**
 * The session's tokens, encrypted with a key kept in the Android Keystore,
 * and the server address (not a secret) beside them.
 *
 * A store this phone can't read is started afresh, signed out, rather than
 * crashing the app at every launch: its key never leaves the phone it was
 * made on, so a copy from another phone (or a damaged file) can't be opened.
 * The backup rules keep it from being copied in the first place.
 */
class EncryptedSessionStore(context: Context) : SessionStore {
    private val prefs: SharedPreferences = open(context.applicationContext)

    override fun load(): Session? = prefs.getString(KEY, null)?.let {
        try {
            HireLoopApi.JSON.decodeFromString(Session.serializer(), it)
        } catch (_: Exception) {
            null
        }
    }

    override fun save(session: Session?) {
        prefs.edit().apply {
            if (session == null) remove(KEY) else putString(KEY, HireLoopApi.JSON.encodeToString(Session.serializer(), session))
        }.apply()
    }

    /**
     * The swipe deck's unsent swipes and last Undo (`SavedSwipes`), beside
     * the tokens: the jobs a user swiped are theirs, so they are encrypted
     * too and leave with the session at sign-out.
     */
    val deck: DeckStore = object : DeckStore {
        override fun read(): String? = prefs.getString(DECK, null)
        override fun write(text: String?) {
            prefs.edit().apply { if (text == null) remove(DECK) else putString(DECK, text) }.apply()
        }
    }

    private companion object {
        const val KEY = "session"
        const val DECK = "deck"
        const val FILE = "hireloop_session"

        fun create(context: Context): SharedPreferences = EncryptedSharedPreferences.create(
            FILE,
            MasterKeys.getOrCreate(MasterKeys.AES256_GCM_SPEC),
            context,
            EncryptedSharedPreferences.PrefKeyEncryptionScheme.AES256_SIV,
            EncryptedSharedPreferences.PrefValueEncryptionScheme.AES256_GCM,
        )

        /** Drops the file's keys and session (the user signs in again). */
        fun forget(context: Context) {
            context.getSharedPreferences(FILE, Context.MODE_PRIVATE).edit().clear().commit()
        }

        fun open(context: Context): SharedPreferences = try {
            create(context)
        } catch (_: Exception) {
            forget(context)
            try {
                create(context)
            } catch (_: Exception) {
                // The Keystore's own key is the one that can't be used: make a new one.
                KeyStore.getInstance("AndroidKeyStore").apply {
                    load(null)
                    deleteEntry(MasterKeys.AES256_GCM_SPEC.keystoreAlias)
                }
                forget(context)
                create(context)
            }
        }
    }
}

class Settings(context: Context) {
    private val prefs = context.getSharedPreferences("hireloop_settings", Context.MODE_PRIVATE)

    var serverAddress: String?
        get() = prefs.getString("server", null)
        set(value) = prefs.edit().putString("server", value).apply()

    var pendingSignIn: Pair<String, String>?
        get() {
            val server = prefs.getString("sign_in_server", null) ?: return null
            return prefs.getString("sign_in_verifier", null)?.let { server to it }
        }
        set(value) = prefs.edit()
            .putString("sign_in_server", value?.first)
            .putString("sign_in_verifier", value?.second)
            .apply()

    /** The website the HireLoop tab shows: the API's guess, or what the user typed. */
    var webAddress: String?
        get() = prefs.getString("web", null)
        set(value) = prefs.edit().apply { if (value == null) remove("web") else putString("web", value) }.apply()

    /** The swipe deck's Date Posted choice in days, or null for the whole two weeks. */
    var postedWithin: Int?
        get() = prefs.getInt("posted_within", 0).takeIf { it > 0 }
        set(value) = prefs.edit().putInt("posted_within", value ?: 0).apply()

    /** The filters the server last listed (GET /app-contract), or the ones this app came with. */
    val contract: AppContract
        get() = prefs.getString("contract", null)?.let { AppContract.parse(it) } ?: AppContract.BUNDLED

    fun keepContract(text: String?) =
        prefs.edit().apply { if (text == null) remove("contract") else putString("contract", text) }.apply()

    /** The swipe deck's other filters, as `DeckFilters.encode()` wrote them. */
    var deckFilters: DeckFilters
        get() = DeckFilters.decode(prefs.getString("deck_filters", null), contract)
        set(value) = prefs.edit().putString("deck_filters", value.encode()).apply()
}
