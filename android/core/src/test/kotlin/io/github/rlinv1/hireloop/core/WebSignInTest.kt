package io.github.rlinv1.hireloop.core

import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertNotEquals
import kotlin.test.assertNull
import kotlin.test.assertTrue

class WebSignInTest {
    private val web = "https://hireloop.example.com"
    private val code = "a".repeat(42) + "_"

    @Test
    fun theChallengeIsTheStandardsOwnExample() {
        assertEquals(
            "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM",
            WebSignIn.challenge("dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk"),
        )
    }

    @Test
    fun eachVerifierIsNewAndLongEnough() {
        val one = WebSignIn.verifier()
        assertTrue(Regex("[A-Za-z0-9_-]{43}").matches(one))
        assertNotEquals(one, WebSignIn.verifier())
    }

    @Test
    fun onlyTheAppsOwnLinkCarriesACode() {
        assertEquals(code, WebSignIn.code("hireloop://signed-in?code=$code"))
        for (bad in listOf(
            null, "", "hireloop://signed-in", "hireloop://other?code=$code", "https://signed-in?code=$code",
            "hireloop://signed-in?code=short", "hireloop://signed-in?code=$code&next=x", "hireloop://signed-in?code=$code\n",
        )) assertNull(WebSignIn.code(bad), "$bad")
    }

    @Test
    fun thePagesOnTheWebsite() {
        assertEquals("$web/app-sign-in?challenge=c&app=app", WebSignIn.page(web, "c"))
        assertEquals("$web/app-session#code=$code&next=%2Fresumes", WebSignIn.handOver(web, code, "/resumes"))
    }

    @Test
    fun theLoginPageIsKnownButAFailedHandOverIsLeftAlone() {
        assertTrue(WebSignIn.isLogin("$web/login", web))
        assertTrue(WebSignIn.isLogin("$web/login?next=%2Fresumes", web))
        assertFalse(WebSignIn.isLogin("$web/login?error=app_session", web))
        assertFalse(WebSignIn.isLogin("$web/resumes", web))
        assertFalse(WebSignIn.isLogin("https://evil.example.com/login", web))
        assertFalse(WebSignIn.isLogin(null, web))
    }
}
