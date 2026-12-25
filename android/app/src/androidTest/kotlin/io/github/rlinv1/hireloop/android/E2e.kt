package io.github.rlinv1.hireloop.android

import android.webkit.CookieManager
import android.webkit.WebStorage
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.hasAnyDescendant
import androidx.compose.ui.test.hasClickAction
import androidx.compose.ui.test.hasTestTag
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.junit4.ComposeTestRule
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performTextReplacement
import androidx.test.core.app.ActivityScenario
import androidx.test.platform.app.InstrumentationRegistry
import io.github.rlinv1.hireloop.core.DeckFilters
import io.github.rlinv1.hireloop.core.HireLoopApi
import io.github.rlinv1.hireloop.core.MemorySessionStore
import io.github.rlinv1.hireloop.core.Stages
import kotlinx.coroutines.runBlocking
import org.junit.Assume.assumeTrue

/**
 * The emulator tests' shared set-up (android/CLAUDE.md, "Emulator tests").
 * They run against a real HireLoop stack that android/e2e/seed.py filled.
 * The stack's address and the throwaway accounts come in as runner
 * arguments, so a run with none (a laptop with no test server) skips them.
 */
object E2e {
    private val args get() = InstrumentationRegistry.getArguments()

    /** The API as the emulator reaches it: http://10.0.2.2:8000 in CI. */
    val apiUrl: String get() = args.getString("apiUrl").orEmpty()
    val email: String get() = args.getString("email").orEmpty()
    val password: String get() = args.getString("password").orEmpty()

    /** The website the HireLoop tab should open: the API's host with the website's port. */
    val webUrl: String get() = args.getString("webUrl") ?: "http://10.0.2.2:3000"

    const val WAIT = 30_000L

    fun assumeServer() = assumeTrue(
        "Needs a seeded HireLoop stack: pass -e apiUrl, -e email, -e password (android/CLAUDE.md)",
        apiUrl.isNotBlank() && email.isNotBlank() && password.isNotBlank(),
    )

    /** The app as just installed: no saved address, session, website or Date Posted, no website cookies. */
    fun clearApp() {
        val instrumentation = InstrumentationRegistry.getInstrumentation()
        val context = instrumentation.targetContext
        context.deleteSharedPreferences("hireloop_settings")
        context.deleteSharedPreferences("hireloop_session")
        instrumentation.runOnMainSync {
            CookieManager.getInstance().removeAllCookies(null)
            CookieManager.getInstance().flush()
            WebStorage.getInstance().deleteAllData()
        }
    }

    fun launch(): ActivityScenario<MainActivity> = ActivityScenario.launch(MainActivity::class.java)

    /** The tests' own API client, signed in as the seeded applicant, and the applicant's id. */
    val server: Server by lazy { Server() }

    class Server {
        val api = HireLoopApi(apiUrl, MemorySessionStore())
        val id: String = runBlocking {
            api.signIn(email, password)
            api.me().id
        }

        fun stageOf(company: String): String? = runBlocking {
            api.applications(id).firstOrNull { it.job.company == company }?.stage
        }

        /** The deck's first card as the app asks for it (size 20, best first). */
        fun topMatch(postedWithin: Int? = null): String = runBlocking {
            api.matches(id, 20, postedWithin).first().company
        }

        fun matchCompanies(postedWithin: Int? = null, filters: DeckFilters = DeckFilters()): List<String> = runBlocking {
            api.matches(id, 20, postedWithin, filters).map { it.company }
        }

        /** Takes back every queued and skipped job, so each test deals the whole seeded deck. */
        fun resetSwipes() = runBlocking {
            for (app in api.applications(id)) {
                when (app.stage) {
                    Stages.QUEUED -> api.dequeue(id, app.job.id)
                    Stages.SKIPPED -> api.unpass(id, app.job.id)
                }
            }
        }
    }
}

/** A tab in the bottom bar (the Auto Apply screen's own title has the same words, without a click). */
fun tab(label: String): SemanticsMatcher = hasText(label) and hasClickAction()

/** The top card of the swipe deck holds this company's name. */
fun topCardIs(company: String): SemanticsMatcher = hasTestTag("swipe-card") and hasAnyDescendant(hasText(company))

fun ComposeTestRule.waitFor(what: String, timeout: Long = E2e.WAIT, condition: () -> Boolean) {
    try {
        waitUntil(timeout) { condition() }
    } catch (e: Exception) {
        throw AssertionError("Timed out after ${timeout / 1000} s waiting for $what", e)
    }
}

fun ComposeTestRule.exists(matcher: SemanticsMatcher, unmerged: Boolean = false): Boolean =
    onAllNodes(matcher, useUnmergedTree = unmerged).fetchSemanticsNodes().isNotEmpty()

/** Fills the sign-in screen and presses Sign in. */
fun ComposeTestRule.submitSignIn(email: String = E2e.email, password: String = E2e.password, address: String = E2e.apiUrl) {
    waitFor("the sign-in screen") { exists(hasText("Sign in") and hasClickAction()) }
    onNodeWithText("HireLoop API address").performTextReplacement(address)
    onNodeWithText("Email").performTextReplacement(email)
    onNodeWithText("Password").performTextReplacement(password)
    onNode(hasText("Sign in") and hasClickAction()).performClick()
}

/** Signs in as the seeded applicant and waits for the signed-in tabs. */
fun ComposeTestRule.signIn() {
    submitSignIn()
    waitFor("the signed-in tabs") { exists(tab("Swipe")) }
}
