package io.github.rlinv1.hireloop.android

import androidx.compose.ui.test.hasClickAction
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.junit4.createEmptyComposeRule
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import androidx.test.ext.junit.runners.AndroidJUnit4
import io.github.rlinv1.hireloop.core.ApiException
import io.github.rlinv1.hireloop.core.HireLoopApi
import io.github.rlinv1.hireloop.core.MemorySessionStore
import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertFalse
import org.junit.Assert.fail
import org.junit.Before
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith

/** Sign-in against the test server: a wrong password, a company account, a session kept across launches, Sign out. */
@RunWith(AndroidJUnit4::class)
class SignInTest {
    @get:Rule
    val compose = createEmptyComposeRule()

    @Before
    fun setUp() {
        E2e.assumeServer()
        E2e.clearApp()
    }

    @Test
    fun wrongPasswordShowsTheServersReasonAndStaysOnSignIn() {
        val reason = try {
            runBlocking { HireLoopApi(E2e.apiUrl, MemorySessionStore()).signIn(E2e.email, "Wrong-password-1") }
            fail("The server took a wrong password")
            ""
        } catch (e: ApiException) {
            e.message.orEmpty()
        }
        E2e.launch().use {
            compose.submitSignIn(password = "Wrong-password-1")
            compose.waitFor("the server's reason: $reason") { compose.exists(hasText(reason)) }
            assertFalse(compose.exists(tab("Swipe")))
        }
    }

    @Test
    fun companyAccountIsToldToUseAnApplicantAccount() {
        E2e.launch().use {
            compose.submitSignIn(email = E2e.companyEmail)
            compose.waitFor("the applicant-account message") {
                compose.exists(hasText("Sign in with an applicant account."))
            }
            assertFalse(compose.exists(tab("Swipe")))
        }
    }

    @Test
    fun sessionSurvivesARelaunchAndSignOutEndsIt() {
        E2e.launch().use { compose.signIn() }
        // A new launch reads the encrypted session: straight to the tabs.
        E2e.launch().use {
            compose.waitFor("the tabs without signing in again") { compose.exists(tab("Swipe")) }
            compose.onNode(tab("Statistics")).performClick()
            compose.waitFor("the signed-in email") { compose.exists(hasText("Signed in as ${E2e.email}")) }
            compose.onNodeWithText("Sign out").performScrollTo().performClick()
            compose.waitFor("the sign-in screen") { compose.exists(hasText("Sign in") and hasClickAction()) }
        }
        // Signed out stays signed out.
        E2e.launch().use {
            compose.waitFor("the sign-in screen after a relaunch") { compose.exists(hasText("Sign in") and hasClickAction()) }
            assertFalse(compose.exists(tab("Swipe")))
        }
    }
}
