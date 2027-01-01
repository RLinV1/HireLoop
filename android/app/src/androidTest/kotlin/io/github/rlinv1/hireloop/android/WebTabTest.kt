package io.github.rlinv1.hireloop.android

import android.content.ContentUris
import android.content.pm.ActivityInfo
import android.content.res.Configuration
import android.net.Uri
import android.os.ParcelFileDescriptor
import android.provider.MediaStore
import android.os.SystemClock
import android.view.MotionEvent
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
                throw AssertionError("The website tab showed its address form instead of the website: ${tabText()}")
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
            // Documents is a tab of the website; Swipe is the one shown at sign-in.
            compose.onNode(tab("Documents")).performClick()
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
            compose.onNode(tab("Documents")).performClick()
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

    /** One finger, from a third of the way down the in-app view to near its foot. */
    private fun pullDown(scenario: ActivityScenario<MainActivity>) {
        val at = IntArray(2)
        var width = 0
        var height = 0
        scenario.onActivity { activity ->
            val view = findWebView(activity.window.decorView)!!
            view.getLocationOnScreen(at)
            width = view.width
            height = view.height
        }
        val instrumentation = InstrumentationRegistry.getInstrumentation()
        val x = at[0] + width / 2f
        val from = at[1] + height * 0.3f
        val to = at[1] + height * 0.9f
        val start = SystemClock.uptimeMillis()
        fun send(action: Int, y: Float) {
            val event = MotionEvent.obtain(start, SystemClock.uptimeMillis(), action, x, y, 0)
            instrumentation.sendPointerSync(event)
            event.recycle()
        }
        send(MotionEvent.ACTION_DOWN, from)
        for (step in 1..40) {
            Thread.sleep(25)
            send(MotionEvent.ACTION_MOVE, from + (to - from) * step / 40)
        }
        send(MotionEvent.ACTION_UP, to)
    }

    @Test
    fun aPullFromTheTopReloadsAndScrollingBackUpDoesNot() {
        E2e.launch().use { scenario ->
            compose.signIn()
            compose.onNode(tab("Documents")).performClick()
            waitForUrl(scenario, "the website's sign-in page") { it.startsWith(E2e.webUrl) && "/login" in it }
            compose.waitFor("the page to load") { script(scenario, "document.readyState") == "\"complete\"" }
            script(
                scenario,
                """
                window.samePage = true;
                const box = document.createElement('div');
                box.id = 'box';
                box.style = 'position:fixed;inset:0;z-index:9999;overflow:auto;background:white';
                box.innerHTML = '<div style="height:9000px">A long page</div>';
                document.body.append(box);
                box.scrollTop = 5000;
                """.trimIndent(),
            )

            pullDown(scenario)
            Thread.sleep(2_000)
            assertEquals("true", script(scenario, "window.samePage === true"))

            script(scenario, "document.getElementById('box').scrollTop = 0")
            pullDown(scenario)
            compose.waitFor("the page to reload") { script(scenario, "window.samePage === true") == "false" }
        }
    }

    @Test
    fun backOnAnotherTabGoesToTheSwipeTab() {
        E2e.launch().use { scenario ->
            compose.signIn()
            compose.onNode(tab("Auto Apply")).performClick()
            compose.waitFor("the Auto Apply tab") { compose.exists(hasText("Statistics")) }
            scenario.onActivity { it.onBackPressedDispatcher.onBackPressed() }
            // Still in the app, on the Swipe tab, the main screen.
            compose.waitFor("the Swipe tab") { !compose.exists(hasText("Statistics")) }
            assertEquals(null, currentUrl(scenario))
            assertEquals(Lifecycle.State.RESUMED, scenario.state)
        }
    }

    @Test
    fun signOutSignsTheWebsiteOutToo() {
        E2e.launch().use { scenario ->
            compose.signIn()
            compose.onNode(tab("Documents")).performClick()
            waitForUrl(scenario, "the website's sign-in page") { it.startsWith(E2e.webUrl) && "/login" in it }
            onWebView()
                .withElement(findElement(Locator.ID, "email")).perform(clearElement()).perform(webKeys(E2e.email))
                .withElement(findElement(Locator.ID, "password")).perform(clearElement()).perform(webKeys(E2e.password))
                .withElement(findElement(Locator.CSS_SELECTOR, "form#sign-in button[type=submit]")).perform(webClick())
            waitForUrl(scenario, "the website past its sign-in page") { it.startsWith(E2e.webUrl) && "/login" !in it }

            compose.onNode(tab("Profile")).performClick()
            compose.onNode(hasText("Sign out") and hasClickAction()).performClick()
            compose.waitFor("the sign-in screen") { compose.exists(hasText("Sign in") and hasClickAction()) }

            // Signed in to the app again, the website asks for its own sign-in: nothing of the last session is left.
            compose.signIn()
            compose.onNode(tab("Documents")).performClick()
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

    /** Sets the phone's font size, as Settings > Display > Font size would, and waits until the app sees it. */
    private fun fontScale(scale: Float) {
        val instrumentation = InstrumentationRegistry.getInstrumentation()
        ParcelFileDescriptor.AutoCloseInputStream(
            instrumentation.uiAutomation.executeShellCommand("settings put system font_scale $scale"),
        ).use { it.readBytes() }
        val until = System.currentTimeMillis() + 10_000
        while (System.currentTimeMillis() < until) {
            if (instrumentation.targetContext.resources.configuration.fontScale == scale) return
            Thread.sleep(200)
        }
    }

    /** The activity and the in-app view of the moment. */
    private fun activityAndView(scenario: ActivityScenario<MainActivity>): Pair<MainActivity, WebView?> {
        var seen: Pair<MainActivity, WebView?>? = null
        scenario.onActivity { seen = it to findWebView(it.window.decorView) }
        return seen!!
    }

    /** Signed out of the website, the Documents tab shows its sign-in page, fully loaded. */
    private fun openDocuments(scenario: ActivityScenario<MainActivity>) {
        compose.signIn()
        compose.onNode(tab("Documents")).performClick()
        waitForUrl(scenario, "the website's sign-in page") { it.startsWith(E2e.webUrl) && "/login" in it }
        compose.waitFor("the page to load") { script(scenario, "document.readyState") == "\"complete\"" }
    }

    @Test
    fun darkModeAndAFontSizeKeepThePageAndWhatWasTyped() {
        E2e.launch().use { scenario ->
            openDocuments(scenario)
            onWebView().withElement(findElement(Locator.ID, "email")).perform(clearElement()).perform(webKeys("typed@example.com"))
            script(scenario, "window.samePage = true")
            val before = activityAndView(scenario)
            try {
                night(true)
                compose.waitForIdle()
                // The same activity and view, the page not reloaded, the typed address still there (#695).
                assertEquals(before, activityAndView(scenario))
                assertEquals("true", script(scenario, "window.samePage === true"))
                assertEquals("\"typed@example.com\"", script(scenario, "document.getElementById('email').value"))
                // The website's System theme follows the phone without a reload.
                compose.waitFor("the website to see dark mode") {
                    script(scenario, "matchMedia('(prefers-color-scheme: dark)').matches") == "true"
                }
                // The app's own screens follow it too.
                compose.onNode(tab("Auto Apply")).performClick()
                compose.waitFor("the Auto Apply tab") { compose.exists(hasText("Statistics")) }
                compose.waitForIdle()
                val light = lightness(compose.onRoot().captureToImage())
                assertTrue("The Auto Apply tab should turn dark, but its lightness is $light", light < 0.3)
                var statusBar = 0
                scenario.onActivity {
                    @Suppress("DEPRECATION")
                    statusBar = it.window.statusBarColor
                }
                assertEquals("The status bar should turn dark", 0xFF090A0F.toInt(), statusBar)

                compose.onNode(tab("Documents")).performClick()
                compose.waitForIdle()
                fontScale(1.3f)
                compose.waitForIdle()
                assertEquals(before, activityAndView(scenario))
                assertEquals("true", script(scenario, "window.samePage === true"))
                // The view's text grows as a view made at this font size would have it.
                var zoom = 0
                var fresh = 0
                compose.waitFor("the page's text size to follow the font size") {
                    scenario.onActivity {
                        zoom = findWebView(it.window.decorView)!!.settings.textZoom
                        fresh = WebView(it).run { settings.textZoom.also { destroy() } }
                    }
                    zoom == fresh && zoom != 100
                }
            } finally {
                fontScale(1.0f)
                night(false)
            }
        }
    }

    @Test
    fun aRecreatedActivityOpensTheSamePagesAgain() {
        E2e.launch().use { scenario ->
            openDocuments(scenario)
            script(scenario, "history.pushState({}, '', location.pathname + '?kept=1')")
            waitForUrl(scenario, "the page's new history entry") { "kept=1" in it }
            val (_, viewBefore) = activityAndView(scenario)

            // A change the manifest doesn't list (a new language) makes a new activity and a new view.
            scenario.recreate()
            waitForUrl(scenario, "the same page in the new view") { "kept=1" in it }
            scenario.onActivity {
                val view = findWebView(it.window.decorView)!!
                assertTrue("The new activity should have a new view", view !== viewBefore)
                assertTrue("The page's history should come back too", view.canGoBack())
            }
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
                compose.onNode(tab("Auto Apply")).performClick()
                compose.waitFor("the Auto Apply tab") { compose.exists(hasText("Statistics")) }
                compose.waitForIdle()
                val light = lightness(compose.onRoot().captureToImage())
                assertTrue("The Auto Apply tab should be dark, but its lightness is $light", light < 0.3)

                // The website's System theme follows prefers-color-scheme, which the view takes from the app's theme.
                compose.onNode(tab("Documents")).performClick()
                waitForUrl(scenario, "the website") { it.startsWith(E2e.webUrl) }
                assertEquals("true", script(scenario, "matchMedia('(prefers-color-scheme: dark)').matches"))
            }
        } finally {
            night(false)
        }
    }

    /** The app's own rows in the phone's Downloads whose names start with [prefix]. */
    private fun savedFiles(prefix: String): List<Uri> {
        val resolver = InstrumentationRegistry.getInstrumentation().targetContext.contentResolver
        val found = mutableListOf<Uri>()
        resolver.query(
            MediaStore.Downloads.EXTERNAL_CONTENT_URI,
            arrayOf(MediaStore.Downloads._ID),
            "${MediaStore.Downloads.DISPLAY_NAME} LIKE ?",
            arrayOf("$prefix%"),
            null,
        )?.use { rows ->
            while (rows.moveToNext()) found += ContentUris.withAppendedId(MediaStore.Downloads.EXTERNAL_CONTENT_URI, rows.getLong(0))
        }
        return found
    }

    private fun deleteSaved(prefix: String) {
        val resolver = InstrumentationRegistry.getInstrumentation().targetContext.contentResolver
        for (uri in savedFiles(prefix)) resolver.delete(uri, null, null)
    }

    /**
     * View Resume shows a PDF in a frame from a `blob:` address, which a web
     * view can't draw and hands to its downloads (#696). The app reads it
     * from the page and saves it, to open in the phone's PDF app. A file
     * posted with a token the app never gave is not saved.
     */
    @Test
    fun aPdfShownInAFrameIsSavedToOpen() {
        deleteSaved("Shown Resume")
        deleteSaved("Forged")
        try {
            E2e.launch().use { scenario ->
                compose.signIn()
                compose.onNode(tab("Documents")).performClick()
                waitForUrl(scenario, "the website") { it.startsWith(E2e.webUrl) }
                compose.waitFor("the page to load") { script(scenario, "document.readyState") == "\"complete\"" }
                val listenerBy = System.currentTimeMillis() + E2e.WAIT
                while (script(scenario, "typeof window.HireLoopFiles") != "\"object\"") {
                    if (System.currentTimeMillis() > listenerBy) throw AssertionError("The page never got the HireLoopFiles listener")
                    Thread.sleep(500)
                }

                // A frame of another site's blob: file is never read.
                script(scenario, "HireLoopFiles.postMessage(JSON.stringify({ frame: 'blob:https://other.example/1' }))")
                // A forged answer, with a token the app never gave, is dropped.
                script(
                    scenario,
                    "HireLoopFiles.postMessage(JSON.stringify({ token: 'not-asked', name: 'Forged.pdf', " +
                        "type: 'application/pdf', data: btoa('%PDF-1.4 forged') }))",
                )
                // Counts the app's reads of a blob: file, to say which step a failure stopped at.
                script(
                    scenario,
                    """
                    window.blobReads = 0;
                    const plainFetch = window.fetch;
                    window.fetch = function (url, ...rest) {
                      if (String(url).startsWith('blob:')) window.blobReads++;
                      return plainFetch.call(this, url, ...rest);
                    };
                    """.trimIndent(),
                )
                // What View Resume does: a PDF in a frame, from a blob: address.
                script(
                    scenario,
                    """
                    const pdf = new Blob(['%PDF-1.4\n%%EOF\n'], { type: 'application/pdf' });
                    const frame = document.createElement('iframe');
                    frame.title = 'Shown Resume.pdf';
                    frame.src = URL.createObjectURL(pdf);
                    document.body.append(frame);
                    """.trimIndent(),
                )
                val until = System.currentTimeMillis() + E2e.WAIT
                while (savedFiles("Shown Resume").isEmpty()) {
                    if (System.currentTimeMillis() > until) {
                        // No cause chained, so the runner's one line is this one.
                        val reads = script(scenario, "window.blobReads")
                        val listener = script(scenario, "typeof window.HireLoopFiles")
                        throw AssertionError(
                            "No PDF in Downloads after ${E2e.WAIT / 1000} s; the app read the blob $reads times " +
                                "(0: the view never handed it over); HireLoopFiles is $listener",
                        )
                    }
                    Thread.sleep(500)
                }
                assertEquals(emptyList<Uri>(), savedFiles("Forged"))
                // Read once, though both the frame and the view's downloads may name it.
                assertEquals("1", script(scenario, "window.blobReads"))
            }
        } finally {
            deleteSaved("Shown Resume")
            deleteSaved("Forged")
        }
    }
}
