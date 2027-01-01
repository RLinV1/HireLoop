package io.github.rlinv1.hireloop.core

import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFailsWith
import kotlin.test.assertFalse
import kotlin.test.assertNull
import kotlin.test.assertTrue

class WebAddressTest {
    @Test
    fun aPublicWebsiteIsKept() {
        assertEquals("https://jobs.example.com", WebAddress.guess("https://jobs.example.com/", "https://api.example.com"))
    }

    @Test
    fun localhostBecomesTheServersHost() {
        assertEquals("http://192.168.1.20:3000", WebAddress.guess("http://localhost:3000", "http://192.168.1.20:8000"))
        assertEquals("http://10.0.2.2:3000", WebAddress.guess("http://127.0.0.1:3000", "http://10.0.2.2:8000"))
    }

    @Test
    fun localhostBehindAPublicApiUsesHttps() {
        assertEquals("https://api.example.com:3000", WebAddress.guess("http://localhost:3000", "https://api.example.com"))
    }

    @Test
    fun noWebUrlGivesNull() {
        assertNull(WebAddress.guess("", "http://192.168.1.20:8000"))
        assertNull(WebAddress.guess("ftp://x", "http://192.168.1.20:8000"))
    }

    @Test
    fun parseRefusesPlainHttpToAPublicHost() {
        assertEquals("http://192.168.1.20:3000", WebAddress.parse(" http://192.168.1.20:3000/ "))
        assertFailsWith<ServerAddress.Invalid> { WebAddress.parse("http://jobs.example.com") }
    }

    @Test
    fun sameSiteMatchesSchemeHostAndPort() {
        val web = "http://192.168.1.20:3000"
        assertTrue(WebAddress.sameSite("http://192.168.1.20:3000/jobs?x=1", web))
        assertFalse(WebAddress.sameSite("http://192.168.1.20:8000/jobs", web))
        assertFalse(WebAddress.sameSite("https://192.168.1.20:3000/jobs", web))
        assertFalse(WebAddress.sameSite("https://accounts.google.com/o/oauth2", web))
        assertFalse(WebAddress.sameSite("http://user@192.168.1.20:3000/", web))
        assertFalse(WebAddress.sameSite("javascript:alert(1)", web))
        assertTrue(WebAddress.sameSite("https://jobs.example.com/home", "https://jobs.example.com"))
        assertTrue(WebAddress.sameSite("https://jobs.example.com:443/home", "https://jobs.example.com"))
    }

    @Test
    fun aHomeNameWithAnUnderscoreIsTheWebsiteToo() {
        val web = "http://my_server:3000"
        assertEquals(web, WebAddress.guess("http://localhost:3000", "http://my_server:8000"))
        assertTrue(WebAddress.sameSite("http://my_server:3000/resumes", web))
        assertFalse(WebAddress.sameSite("http://my_server:8000/resumes", web))
        assertFalse(WebAddress.sameSite("http://other_server:3000/", web))
        assertTrue(WebSignIn.isLogin("$web/login", web))
    }

    @Test
    fun originIsSchemeHostAndPort() {
        assertEquals("http://my_server:3000", WebAddress.origin("http://my_server:3000/hireloop"))
        assertEquals("https://jobs.example.com", WebAddress.origin("https://jobs.example.com"))
        assertEquals("http://[fd00::1]:3000", WebAddress.origin("http://[fd00::1]:3000"))
        assertNull(WebAddress.origin("not an address"))
    }
}
