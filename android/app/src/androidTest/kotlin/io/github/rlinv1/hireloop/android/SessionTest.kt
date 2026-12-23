package io.github.rlinv1.hireloop.android

import android.content.Context
import androidx.compose.ui.test.hasClickAction
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.junit4.createEmptyComposeRule
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import io.github.rlinv1.hireloop.core.HireLoopApi
import io.github.rlinv1.hireloop.core.MemorySessionStore
import io.github.rlinv1.hireloop.core.Session
import io.github.rlinv1.hireloop.core.SessionStore
import io.github.rlinv1.hireloop.core.Unreachable
import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Before
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith

/**
 * A saved session when the server can't be reached at launch (kept, with
 * Try again), and a session the server ends while the app is open (back to
 * sign-in with the reason), and a saved session this phone can't decrypt
 * (started afresh at sign-in, not a crash).
 */
@RunWith(AndroidJUnit4::class)
class SessionTest {
    @get:Rule
    val compose = createEmptyComposeRule()

    private val context get() = InstrumentationRegistry.getInstrumentation().targetContext

    @Before
    fun setUp() {
        E2e.assumeServer()
        E2e.clearApp()
    }

    /** A session of its own for the seeded applicant, as the app keeps one after signing in. */
    private fun savedSession(address: String): Session {
        val session = runBlocking {
            val store = MemorySessionStore()
            HireLoopApi(E2e.apiUrl, store).signIn(E2e.email, E2e.password)
            store.load()!!
        }
        EncryptedSessionStore(context).save(session)
        Settings(context).serverAddress = address
        return session
    }

    private fun waitForOffline() {
        compose.waitFor("the can't-reach screen") { compose.exists(hasText("Can't reach HireLoop")) }
        assertFalse(compose.exists(tab("Swipe")))
    }

    @Test
    fun anUnreachableServerAtLaunchKeepsTheSessionAndTryAgainOpensIt() {
        // Port 9 on the runner: nothing listens, so the connection is refused at once.
        savedSession("http://10.0.2.2:9")
        E2e.launch().use {
            waitForOffline()
            compose.waitFor("the plain reason") { compose.exists(hasText(Unreachable.MESSAGE)) }
            // Not signed out: the session is still on the phone.
            assertNotNull(EncryptedSessionStore(context).load())

            // The server is back (here: the right address), and Try again needs no password.
            Settings(context).serverAddress = E2e.apiUrl
            compose.onNodeWithText("Try again").performClick()
            compose.waitFor("the signed-in tabs") { compose.exists(tab("Swipe")) }
        }
    }

    @Test
    fun signOutFromTheUnreachableScreenEndsTheSession() {
        savedSession("http://10.0.2.2:9")
        E2e.launch().use {
            waitForOffline()
            compose.onNode(hasText("Sign out") and hasClickAction()).performClick()
            compose.waitFor("the sign-in screen") { compose.exists(hasText("Sign in") and hasClickAction()) }
            assertNull(EncryptedSessionStore(context).load())
        }
    }

    @Test
    fun aSessionTheServerEndsGoesBackToSignInWithTheReason() {
        E2e.launch().use {
            compose.signIn()
            val store: SessionStore = EncryptedSessionStore(context)
            val session = store.load()!!
            // Signed out at the server (as Sign out on another device would), and the
            // access token due for a refresh, so the app's next call asks for one.
            runBlocking { HireLoopApi(E2e.apiUrl, MemorySessionStore(session)).signOut() }
            store.save(session.copy(expiresAt = 1))

            compose.onNode(tab("Statistics")).performClick()
            compose.waitFor("the sign-in screen with the reason") {
                compose.exists(hasText("Your session ended. Sign in again."))
            }
            assertNull(store.load())
            assertFalse(compose.exists(tab("Swipe")))
            assertEquals(E2e.apiUrl, Settings(context).serverAddress)
        }
    }

    @Test
    fun aSessionStoreThisPhoneCantReadStartsAfreshAtSignIn() {
        savedSession(E2e.apiUrl)
        // As a store copied from another phone reads here: its key isn't in this phone's Keystore.
        context.getSharedPreferences("hireloop_session", Context.MODE_PRIVATE).edit()
            .putString("__androidx_security_crypto_encrypted_prefs_key_keyset__", "00ff00ff00ff")
            .putString("__androidx_security_crypto_encrypted_prefs_value_keyset__", "00ff00ff00ff")
            .commit()
        E2e.launch().use {
            compose.waitFor("the sign-in screen") { compose.exists(hasText("Sign in") and hasClickAction()) }
            assertFalse(compose.exists(tab("Swipe")))
            // A new store works: signing in saves the session again.
            compose.signIn()
            assertNotNull(EncryptedSessionStore(context).load())
        }
    }
}
