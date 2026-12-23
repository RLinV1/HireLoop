package io.github.rlinv1.hireloop.android

import android.content.pm.ActivityInfo
import android.content.res.Configuration
import android.os.ParcelFileDescriptor
import android.view.View
import android.view.ViewGroup
import android.webkit.WebView
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.toPixelMap
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.semantics.getOrNull
import androidx.compose.ui.test.hasClickAction
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.captureToImage
import androidx.compose.ui.test.junit4.createEmptyComposeRule
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import androidx.test.core.app.ActivityScenario
import androidx.test.espresso.web.sugar.Web.onWebView
import androidx.test.espresso.web.webdriver.DriverAtoms.clearElement
import androidx.test.espresso.web.webdriver.DriverAtoms.findElement
import androidx.test.espresso.web.webdriver.DriverAtoms.webClick
import androidx.test.espresso.web.webdriver.DriverAtoms.webKeys
import androidx.test.espresso.web.webdriver.Locator
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import androidx.lifecycle.Lifecycle
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertSame
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit

/**
 * The HireLoop tab against the test stack: the in-app view opens the
 * website at the API's host with the website's port (WebAddress.guess),
 * and the website's own sign-in works inside it. A dark phone gets the
 * dark theme, in the app and on the website.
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

    /** What the in-app view showed at the last look, for a timeout's message. */
    private var lastSeen: String = "no web view yet"

    /**
     * The in-app view's address, read from the WebView itself on the main
     * thread (no JavaScript, so it answers while a page is still loading).
     */
    private fun currentUrl(scenario: ActivityScenario<MainActivity>): String? {
        var url: String? = null
        scenario.onActivity { activity ->
            val view = findWebView(activity.window.decorView)
            lastSeen = if (view == null) "no web view yet" else "${view.url} at ${view.progress}%"
            url = view?.url
        }
        return url
    }

    private fun findWebView(view: View): WebView? = when (view) {
        is WebView -> view
        is ViewGroup -> (0 until view.childCount).firstNotNullOfOrNull { findWebView(view.getChildAt(it)) }
        else -> null
    }

    /** The HireLoop tab's own words on screen (its address form or failure), for a timeout's message. */
    private fun tabText(): String = compose.onAllNodes(hasText("website", substring = true, ignoreCase = true))
        .fetchSemanticsNodes()
        .flatMap { node -> node.config.getOrNull(SemanticsProperties.Text).orEmpty().map { it.text } }
        .joinToString(" | ")

    private fun waitForUrl(scenario: ActivityScenario<MainActivity>, what: String, condition: (String) -> Boolean) {
        val until = System.currentTimeMillis() + 60_000
        while (System.currentTimeMillis() < until) {
            // The view's own failure screen (AddressForm) means the page never opened.
            if (compose.exists(hasText("Try again")) || compose.exists(hasText("Open") and hasClickAction())) {
                throw AssertionError("The HireLoop tab showed its address form instead of the website: ${tabText()}")
            }
            val url = currentUrl(scenario)
            if (url != null && condition(url)) return
            Thread.sleep(500)
        }
        throw AssertionError("Timed out waiting for $what; the view showed $lastSeen; on screen: ${tabText()}")
    }

    @Test
    fun opensTheWebsiteAndSignsInThere() {
        E2e.launch().use { scenario ->
            compose.signIn()
            // The HireLoop tab is the first one, shown at sign-in; press it anyway.
            compose.onNode(tab("HireLoop")).performClick()
            assertFalse(
                "The tab asked for the website's address instead of guessing ${E2e.webUrl}",
                compose.exists(hasText("Enter your HireLoop website's address to open it here.")),
            )

            // Signed out of the website, /home sends the view to its sign-in page.
            waitForUrl(scenario, "the website's sign-in page") { it.startsWith(E2e.webUrl) && "/login" in it }
            onWebView()
                .withElement(findElement(Locator.ID, "email")).perform(clearElement()).perform(webKeys(E2e.email))
                .withElement(findElement(Locator.ID, "password")).perform(clearElement()).perform(webKeys(E2e.password))
                .withElement(findElement(Locator.CSS_SELECTOR, "form#sign-in button[type=submit]")).perform(webClick())

            // Signed in, the website leaves /login and stays on its own address.
            waitForUrl(scenario, "the website past its sign-in page") { it.startsWith(E2e.webUrl) && "/login" !in it }
        }
    }

    @Test
    fun aRotationKeepsTheSamePageAndView() {
        E2e.launch().use { scenario ->
            compose.signIn()
            compose.onNode(tab("HireLoop")).performClick()
            waitForUrl(scenario, "the website's sign-in page") { it.startsWith(E2e.webUrl) && "/login" in it }
            val before = currentUrl(scenario)
            var activityBefore: MainActivity? = null
            var viewBefore: WebView? = null
            scenario.onActivity {
                activityBefore = it
                viewBefore = findWebView(it.window.decorView)
                it.requestedOrientation = ActivityInfo.SCREEN_ORIENTATION_LANDSCAPE
            }
            compose.waitFor("the screen to turn") {
                var landscape = false
                scenario.onActivity { landscape = it.resources.configuration.orientation == Configuration.ORIENTATION_LANDSCAPE }
                landscape
            }
            compose.waitForIdle()
            scenario.onActivity {
                // The same activity and the same in-app view: nothing was rebuilt or reloaded.
                assertSame(activityBefore, it)
                assertSame(viewBefore, findWebView(it.window.decorView))
                it.requestedOrientation = ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED
            }
            assertEquals(before, currentUrl(scenario))
        }
    }

    @Test
    fun backOnAnotherTabGoesToTheHireLoopTab() {
        E2e.launch().use { scenario ->
            compose.signIn()
            compose.onNode(tab("Statistics")).performClick()
            compose.waitFor("the Statistics tab") { compose.exists(hasText("Signed in as ${E2e.email}")) }
            scenario.onActivity { it.onBackPressedDispatcher.onBackPressed() }
            // Still in the app, on the HireLoop tab.
            compose.waitFor("the HireLoop tab") { currentUrl(scenario) != null }
            assertFalse(compose.exists(hasText("Signed in as ${E2e.email}")))
            assertEquals(Lifecycle.State.RESUMED, scenario.state)
        }
    }

    @Test
    fun signOutSignsTheWebsiteOutToo() {
        E2e.launch().use { scenario ->
            compose.signIn()
            compose.onNode(tab("HireLoop")).performClick()
            waitForUrl(scenario, "the website's sign-in page") { it.startsWith(E2e.webUrl) && "/login" in it }
            onWebView()
                .withElement(findElement(Locator.ID, "email")).perform(clearElement()).perform(webKeys(E2e.email))
                .withElement(findElement(Locator.ID, "password")).perform(clearElement()).perform(webKeys(E2e.password))
                .withElement(findElement(Locator.CSS_SELECTOR, "form#sign-in button[type=submit]")).perform(webClick())
            waitForUrl(scenario, "the website past its sign-in page") { it.startsWith(E2e.webUrl) && "/login" !in it }

            compose.onNode(tab("Statistics")).performClick()
            compose.onNode(hasText("Sign out") and hasClickAction()).performScrollTo().performClick()
            compose.waitFor("the sign-in screen") { compose.exists(hasText("Sign in") and hasClickAction()) }

            // Signed in to the app again, the website asks for its own sign-in: nothing of the last session is left.
            compose.signIn()
            compose.onNode(tab("HireLoop")).performClick()
            waitForUrl(scenario, "the website's sign-in page again") { it.startsWith(E2e.webUrl) && "/login" in it }
        }
    }

    /** Sets the phone's dark mode, as Settings > Display would, and waits until the app sees it. */
    private fun night(on: Boolean) {
        val instrumentation = InstrumentationRegistry.getInstrumentation()
        ParcelFileDescriptor.AutoCloseInputStream(
            instrumentation.uiAutomation.executeShellCommand("cmd uimode night ${if (on) "yes" else "no"}"),
        ).use { it.readBytes() }
        val want = if (on) Configuration.UI_MODE_NIGHT_YES else Configuration.UI_MODE_NIGHT_NO
        val until = System.currentTimeMillis() + 10_000
        while (System.currentTimeMillis() < until) {
            if ((instrumentation.targetContext.resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK) == want) return
            Thread.sleep(200)
        }
    }

    /** A script's answer in the in-app view, as JSON ("true", "\"text\""). */
    private fun script(scenario: ActivityScenario<MainActivity>, js: String): String? {
        val done = CountDownLatch(1)
        var answer: String? = null
        scenario.onActivity { activity ->
            findWebView(activity.window.decorView)!!.evaluateJavascript(js) {
                answer = it
                done.countDown()
            }
        }
        done.await(10, TimeUnit.SECONDS)
        return answer
    }

    /** How light a screenshot is on the whole, 0 (black) to 1 (white), from a grid of its pixels. */
    private fun lightness(image: ImageBitmap): Double {
        val pixels = image.toPixelMap()
        val values = (1..19).flatMap { i ->
            (1..19).map { j ->
                val c = pixels[image.width * i / 20, image.height * j / 20]
                0.2126 * c.red + 0.7152 * c.green + 0.0722 * c.blue
            }
        }
        return values.average()
    }

    @Test
    fun aDarkPhoneGetsTheDarkThemeAndTheWebsiteSeesIt() {
        night(true)
        try {
            E2e.launch().use { scenario ->
                compose.signIn()
                compose.onNode(tab("Statistics")).performClick()
                compose.waitFor("the Statistics tab") { compose.exists(hasText("Signed in as ${E2e.email}")) }
                compose.waitForIdle()
                val light = lightness(compose.onRoot().captureToImage())
                assertTrue("The Statistics tab should be dark, but its lightness is $light", light < 0.3)

                // The website's System theme follows prefers-color-scheme, which the view takes from the app's theme.
                compose.onNode(tab("HireLoop")).performClick()
                waitForUrl(scenario, "the website") { it.startsWith(E2e.webUrl) }
                assertEquals("true", script(scenario, "matchMedia('(prefers-color-scheme: dark)').matches"))
            }
        } finally {
            night(false)
        }
    }
}
