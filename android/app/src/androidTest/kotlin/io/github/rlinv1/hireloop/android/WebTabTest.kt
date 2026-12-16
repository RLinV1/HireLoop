package io.github.rlinv1.hireloop.android

import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.semantics.getOrNull
import androidx.compose.ui.test.hasClickAction
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.junit4.createEmptyComposeRule
import androidx.compose.ui.test.performClick
import androidx.test.espresso.web.model.Atoms.getCurrentUrl
import androidx.test.espresso.web.sugar.Web.onWebView
import androidx.test.espresso.web.webdriver.DriverAtoms.clearElement
import androidx.test.espresso.web.webdriver.DriverAtoms.findElement
import androidx.test.espresso.web.webdriver.DriverAtoms.webClick
import androidx.test.espresso.web.webdriver.DriverAtoms.webKeys
import androidx.test.espresso.web.webdriver.Locator
import androidx.test.ext.junit.runners.AndroidJUnit4
import org.junit.Assert.assertFalse
import org.junit.Before
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith

/**
 * The HireLoop tab against the test stack: the in-app view opens the
 * website at the API's host with the website's port (WebAddress.guess),
 * and the website's own sign-in works inside it.
 */
@RunWith(AndroidJUnit4::class)
class WebTabTest {
    @get:Rule
    val compose = createEmptyComposeRule()

    @Before
    fun setUp() {
        E2e.assumeServer()
        E2e.clearApp()
    }

    /** Why the last look at the in-app view's address found none. */
    private var lastMiss: String? = null

    /** The in-app view's address, or null while there is no page to ask. */
    private fun currentUrl(): String? = try {
        onWebView().perform(getCurrentUrl()).get() as? String
    } catch (e: Throwable) {
        lastMiss = "${e.javaClass.simpleName}: ${e.message?.lineSequence()?.firstOrNull()}"
        null
    }

    /** The HireLoop tab's own words on screen (its address form or failure), for a timeout's message. */
    private fun tabText(): String = compose.onAllNodes(hasText("website", substring = true, ignoreCase = true))
        .fetchSemanticsNodes()
        .flatMap { node -> node.config.getOrNull(SemanticsProperties.Text).orEmpty().map { it.text } }
        .joinToString(" | ")

    private fun waitForUrl(what: String, condition: (String) -> Boolean) {
        val until = System.currentTimeMillis() + 60_000
        var last: String? = null
        while (System.currentTimeMillis() < until) {
            // The view's own failure screen (AddressForm) means the page never opened.
            if (compose.exists(hasText("Try again")) || compose.exists(hasText("Open") and hasClickAction())) {
                throw AssertionError("The HireLoop tab showed its address form instead of the website: ${tabText()}")
            }
            last = currentUrl()
            if (last != null && condition(last)) return
            Thread.sleep(500)
        }
        throw AssertionError("Timed out waiting for $what; the view is at $last (${lastMiss}); on screen: ${tabText()}")
    }

    @Test
    fun opensTheWebsiteAndSignsInThere() {
        E2e.launch().use {
            compose.signIn()
            // The HireLoop tab is the first one, shown at sign-in; press it anyway.
            compose.onNode(tab("HireLoop")).performClick()
            assertFalse(
                "The tab asked for the website's address instead of guessing ${E2e.webUrl}",
                compose.exists(hasText("Enter your HireLoop website's address to open it here.")),
            )

            // Signed out of the website, /home sends the view to its sign-in page.
            waitForUrl("the website's sign-in page") { it.startsWith(E2e.webUrl) && "/login" in it }
            onWebView()
                .withElement(findElement(Locator.ID, "email")).perform(clearElement()).perform(webKeys(E2e.email))
                .withElement(findElement(Locator.ID, "password")).perform(clearElement()).perform(webKeys(E2e.password))
                .withElement(findElement(Locator.CSS_SELECTOR, "form#sign-in button[type=submit]")).perform(webClick())

            // Signed in, the website leaves /login and stays on its own address.
            waitForUrl("the website past its sign-in page") { it.startsWith(E2e.webUrl) && "/login" !in it }
        }
    }
}
