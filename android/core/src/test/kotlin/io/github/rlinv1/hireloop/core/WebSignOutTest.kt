package io.github.rlinv1.hireloop.core

import okhttp3.mockwebserver.MockResponse
import okhttp3.mockwebserver.MockWebServer
import okhttp3.mockwebserver.SocketPolicy
import org.junit.After
import org.junit.Before
import java.util.concurrent.TimeUnit
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertNull
import kotlin.test.assertTrue

class WebSignOutTest {
    private lateinit var server: MockWebServer

    @Before
    fun start() {
        server = MockWebServer()
        server.start()
    }

    @After
    fun stop() = server.shutdown()

    private val web get() = "http://127.0.0.1:${server.port}"

    @Test
    fun postsToTheWebsitesSignOutWithTheTabsCookies() {
        server.enqueue(MockResponse().setResponseCode(204))
        assertTrue(WebSignOut.send(web, "sb-access=a; sb-refresh=r"))
        val sent = server.takeRequest(1, TimeUnit.SECONDS)!!
        assertEquals("POST", sent.method)
        assertEquals("/api/sign-out", sent.path)
        assertEquals("sb-access=a; sb-refresh=r", sent.getHeader("Cookie"))
        assertNull(sent.getHeader("Authorization"))
    }

    @Test
    fun aWebsiteUnderAPathKeepsIt() {
        assertEquals(
            "https://jobs.example.com/hireloop/api/sign-out",
            WebSignOut.request("https://jobs.example.com/hireloop", "a=b")!!.url.toString(),
        )
        assertEquals("http://my_server:3000/api/sign-out", WebSignOut.request("http://my_server:3000", "a=b")!!.url.toString())
    }

    @Test
    fun noCookiesMeansNoSessionToEnd() {
        assertNull(WebSignOut.request(web, null))
        assertNull(WebSignOut.request(web, " "))
        assertFalse(WebSignOut.send(web, null))
        assertEquals(0, server.requestCount)
    }

    @Test
    fun nothingOddIsSent() {
        assertNull(WebSignOut.request("javascript:alert(1)", "a=b"))
        assertNull(WebSignOut.request("http://u:p@127.0.0.1:3000", "a=b"))
        assertNull(WebSignOut.request(web, "a=b\r\nX-Evil: 1"))
        assertNull(WebSignOut.request(web, "a=é"))
    }

    @Test
    fun aRedirectIsNotFollowed() {
        server.enqueue(MockResponse().setResponseCode(302).setHeader("Location", "/elsewhere"))
        assertFalse(WebSignOut.send(web, "a=b"))
        assertEquals(1, server.requestCount)
    }

    @Test
    fun aFailureIsFalseNeverAnException() {
        server.enqueue(MockResponse().setResponseCode(500))
        assertFalse(WebSignOut.send(web, "a=b"))
        server.enqueue(MockResponse().setSocketPolicy(SocketPolicy.DISCONNECT_AT_START))
        assertFalse(WebSignOut.send(web, "a=b"))
        val closed = java.net.ServerSocket(0).use { it.localPort }
        assertFalse(WebSignOut.send("http://127.0.0.1:$closed", "a=b"))
    }

    @Test
    fun aSlowWebsiteIsGivenUpOn() {
        server.enqueue(MockResponse().setResponseCode(204).setHeadersDelay(WebSignOut.TIMEOUT_SECONDS + 3, TimeUnit.SECONDS))
        val started = System.nanoTime()
        assertFalse(WebSignOut.send(web, "a=b"))
        assertTrue(TimeUnit.NANOSECONDS.toSeconds(System.nanoTime() - started) < WebSignOut.TIMEOUT_SECONDS + 2)
    }
}
