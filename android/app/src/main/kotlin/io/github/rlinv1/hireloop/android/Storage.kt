package io.github.rlinv1.hireloop.android

import android.content.Context
import android.content.SharedPreferences
import androidx.security.crypto.EncryptedSharedPreferences
import androidx.security.crypto.MasterKeys
import io.github.rlinv1.hireloop.core.HireLoopApi
import io.github.rlinv1.hireloop.core.Session
import io.github.rlinv1.hireloop.core.SessionStore

/**
 * The session's tokens, encrypted with a key kept in the Android Keystore,
 * and the server address (not a secret) beside them.
 */
class EncryptedSessionStore(context: Context) : SessionStore {
    private val prefs: SharedPreferences = EncryptedSharedPreferences.create(
        "hireloop_session",
        MasterKeys.getOrCreate(MasterKeys.AES256_GCM_SPEC),
        context,
        EncryptedSharedPreferences.PrefKeyEncryptionScheme.AES256_SIV,
        EncryptedSharedPreferences.PrefValueEncryptionScheme.AES256_GCM,
    )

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

    private companion object {
        const val KEY = "session"
    }
}

class Settings(context: Context) {
    private val prefs = context.getSharedPreferences("hireloop_settings", Context.MODE_PRIVATE)

    var serverAddress: String?
        get() = prefs.getString("server", null)
        set(value) = prefs.edit().putString("server", value).apply()
}
