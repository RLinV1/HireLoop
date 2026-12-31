package io.github.rlinv1.hireloop.core

import kotlinx.coroutines.test.runTest
import okhttp3.mockwebserver.MockResponse
import okhttp3.mockwebserver.MockWebServer
import org.junit.After
import org.junit.Before
import java.io.IOException
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFailsWith
import kotlin.test.assertNull
import kotlin.test.assertTrue

class HireLoopApiTest {
    private lateinit var server: MockWebServer
    private val applicant = "0b8e8f3c-6a0e-4f43-9d55-6c1d7b0d9a11"
    private val job = "5a1d2c3e-0000-4000-8000-000000000001"

    @Before
    fun start() {
        server = MockWebServer()
        server.start()
    }

    @After
    fun stop() = server.shutdown()

    private fun json(body: String, code: Int = 200) =
        MockResponse().setResponseCode(code).setHeader("Content-Type", "application/json").setBody(body)

    private fun api(store: SessionStore, now: Long = 1_000) =
        HireLoopApi("http://127.0.0.1:${server.port}/", store, now = { now })

    private fun signedIn(expiresAt: Long = 10_000) =
        MemorySessionStore(Session("old-access", "old-refresh", expiresAt, "sam@example.com"))

    @Test
    fun signInChecksTheAddressThenKeepsTheTokens() = runTest {
        server.enqueue(json("""{"service":"workit-autofill","version":1,"web_url":"http://localhost:3000"}"""))
        server.enqueue(json("""{"access_token":"a","refresh_token":"r","expires_at":5000,"email":"sam@example.com"}"""))
        val store = MemorySessionStore()
        api(store).signIn(" sam@example.com ", "pw")
        assertEquals("/autofill/config", server.takeRequest().path)
        val signIn = server.takeRequest()
        assertEquals("/autofill/session", signIn.path)
        assertEquals("""{"email":"sam@example.com","password":"pw"}""", signIn.body.readUtf8())
        assertEquals("a", store.load()?.accessToken)
    }

    @Test
    fun signInRefusesAnAddressThatIsNotHireLoop() = runTest {
        server.enqueue(json("""{"hello":"world"}"""))
        val store = MemorySessionStore()
        assertFailsWith<ApiException> { api(store).signIn("sam@example.com", "pw") }
        assertNull(store.load())
        assertEquals(1, server.requestCount)
    }

    @Test
    fun aWrongPasswordSaysTheServersSentence() = runTest {
        server.enqueue(json("""{"service":"workit-autofill"}"""))
        server.enqueue(json("""{"detail":"Wrong email or password."}""", 401))
        val e = assertFailsWith<ApiException> { api(MemorySessionStore()).signIn("sam@example.com", "nope") }
        assertEquals(401, e.status)
        assertEquals("Wrong email or password.", e.message)
    }

    @Test
    fun aCodeFromTheWebsiteSignsInWithoutAPassword() = runTest {
        server.enqueue(json("""{"access_token":"a","refresh_token":"r","expires_at":5000,"email":"sam@example.com"}"""))
        val store = MemorySessionStore()
        api(store).signInWithCode("the-code", "the-verifier")
        val trade = server.takeRequest()
        assertEquals("/apply-app/session", trade.path)
        assertEquals("""{"code":"the-code","verifier":"the-verifier"}""", trade.body.readUtf8())
        assertNull(trade.getHeader("Authorization"))
        assertEquals("sam@example.com", store.load()?.email)
    }

    @Test
    fun aRefusedCodeKeepsTheAppSignedOut() = runTest {
        server.enqueue(json("""{"detail":"That sign-in is over. Start it again."}""", 400))
        val store = MemorySessionStore()
        assertFailsWith<ApiException> { api(store).signInWithCode("old", "v") }
        assertNull(store.load())
    }

    @Test
    fun theWebsiteTabsCodeIsAskedForWithTheAppsSession() = runTest {
        server.enqueue(json("""{"code":"c","expires_in":60}""", 201))
        assertEquals("c", api(signedIn()).webViewCode())
        val asked = server.takeRequest()
        assertEquals("POST /apply-app/web-view-code", "${asked.method} ${asked.path}")
        assertEquals("Bearer old-access", asked.getHeader("Authorization"))
    }

    @Test
    fun requestsCarryTheBearerToken() = runTest {
        server.enqueue(json("""[{"id":"$job","title":"SWE Intern","company":"Acme","apply_url":"https://boards.greenhouse.io/acme/jobs/1","match":87,"highlights":[{"text":"Kotlin","met":true}],"extra":"ignored"}]"""))
        val cards = api(signedIn()).matches(applicant, size = 5)
        val req = server.takeRequest()
        assertEquals("/applicants/$applicant/auto-apply/matches?size=5", req.path)
        assertEquals("Bearer old-access", req.getHeader("Authorization"))
        assertEquals(87, cards.single().match)
        assertEquals("Kotlin", cards.single().highlights.single().text)
    }

    @Test
    fun datePostedNarrowsTheMatches() = runTest {
        server.enqueue(json("[]"))
        server.enqueue(json("[]"))
        val api = api(signedIn())
        api.matches(applicant, size = 5, postedWithin = 3)
        assertEquals("/applicants/$applicant/auto-apply/matches?size=5&posted_within=3", server.takeRequest().path)
        api.matches(applicant, size = 5)
        assertEquals("/applicants/$applicant/auto-apply/matches?size=5", server.takeRequest().path)
    }

    @Test
    fun anOlderServerWithoutTheSettingsIsToldApart() = runTest {
        server.enqueue(MockResponse().setResponseCode(404).setBody("""{"detail":"Not Found"}"""))
        server.enqueue(MockResponse().setResponseCode(404).setBody("""{"detail":"Applicant not found."}"""))
        server.enqueue(MockResponse().setResponseCode(500).setBody("""{"detail":"boom"}"""))
        val api = api(signedIn())
        assertTrue(assertFailsWith<ApiException> { api.autoApplySettings(applicant) }.olderServer)
        repeat(2) { assertTrue(!assertFailsWith<ApiException> { api.autoApplySettings(applicant) }.olderServer) }
    }

    @Test
    fun autoApplySettingsAreReadAndSavedOneSwitchAtATime() = runTest {
        server.enqueue(json("""{"submit_for_me":true,"submit_without_review":true,"swipe_deck":false}"""))
        server.enqueue(json("""{"submit_for_me":false,"submit_without_review":true,"swipe_deck":false}"""))
        val api = api(signedIn())
        val read = api.autoApplySettings(applicant)
        assertEquals(AutoApplySettings(submitForMe = true, submitWithoutReview = true), read)
        val saved = api.saveAutoApplySwitch(applicant, AutoApplySwitch.SUBMIT_FOR_ME, false)
        assertEquals(false, saved.submitForMe)
        assertEquals("GET /applicants/$applicant/auto-apply/settings", server.takeRequest().let { "${it.method} ${it.path}" })
        server.takeRequest().let {
            assertEquals("PUT /applicants/$applicant/auto-apply/settings", "${it.method} ${it.path}")
            assertEquals("""{"submit_for_me":false}""", it.body.readUtf8())
        }
    }

    @Test
    fun aRightSwipeQueuesAndALeftSwipePasses() = runTest {
        server.enqueue(json("""{"job_id":"$job","stage":"queued"}"""))
        server.enqueue(json("""{"job_id":"$job","stage":"skipped"}"""))
        server.enqueue(MockResponse().setResponseCode(204))
        server.enqueue(MockResponse().setResponseCode(204))
        val api = api(signedIn())
        assertEquals("queued", api.queue(applicant, job).stage)
        assertEquals("skipped", api.pass(applicant, job).stage)
        api.dequeue(applicant, job)
        api.unpass(applicant, job)
        server.takeRequest().let {
            assertEquals("POST /applicants/$applicant/applications", "${it.method} ${it.path}")
            assertEquals("""{"job_id":"$job"}""", it.body.readUtf8())
        }
        assertEquals("POST /applicants/$applicant/applications/$job/pass", server.takeRequest().let { "${it.method} ${it.path}" })
        assertEquals("DELETE /applicants/$applicant/applications/$job", server.takeRequest().let { "${it.method} ${it.path}" })
        assertEquals("DELETE /applicants/$applicant/applications/$job/pass", server.takeRequest().let { "${it.method} ${it.path}" })
    }

    @Test
    fun aRefusedTokenIsRefreshedOnceAndTheRequestRetried() = runTest {
        server.enqueue(json("""{"detail":"expired"}""", 401))
        server.enqueue(json("""{"access_token":"new-access","refresh_token":"new-refresh","expires_at":10000}"""))
        server.enqueue(json("""{"id":"$applicant","email":"sam@example.com","full_name":"Sam","account_type":"applicant"}"""))
        val store = signedIn()
        val me = api(store).me()
        assertEquals(applicant, me.id)
        server.takeRequest()
        val refresh = server.takeRequest()
        assertEquals("/autofill/session/refresh", refresh.path)
        assertEquals("""{"refresh_token":"old-refresh"}""", refresh.body.readUtf8())
        assertEquals("Bearer new-access", server.takeRequest().getHeader("Authorization"))
        assertEquals("new-refresh", store.load()?.refreshToken)
        // The email the refresh didn't name is kept.
        assertEquals("sam@example.com", store.load()?.email)
    }

    @Test
    fun aTokenAboutToExpireIsRefreshedFirst() = runTest {
        server.enqueue(json("""{"access_token":"new-access","refresh_token":"new-refresh","expires_at":99999}"""))
        server.enqueue(json("[]"))
        api(signedIn(expiresAt = 1_030), now = 1_000).applications(applicant)
        assertEquals("/autofill/session/refresh", server.takeRequest().path)
        assertEquals("Bearer new-access", server.takeRequest().getHeader("Authorization"))
    }

    @Test
    fun stagesComeFromTheLightReadAndAnOlderServersFullList() = runTest {
        server.enqueue(json("""[{"job_id":"j1","stage":"applied","applied_at":"2026-12-01T00:00:00Z"}]"""))
        assertEquals(listOf(StageRow("applied", "2026-12-01T00:00:00Z")), api(signedIn()).stages(applicant))
        assertEquals("/applicants/$applicant/applications/stages", server.takeRequest().path)

        server.enqueue(json("""{"detail":[{"msg":"Input should be a valid UUID"}]}""", 422))
        server.enqueue(json("""[{"job":{"id":"j1","title":"t","company":"c"},"stage":"queued","added_at":"2026-12-01T00:00:00Z"}]"""))
        assertEquals(listOf(StageRow("queued")), api(signedIn()).stages(applicant))
        assertEquals("/applicants/$applicant/applications/stages", server.takeRequest().path)
        assertEquals("/applicants/$applicant/applications", server.takeRequest().path)
    }

    @Test
    fun aRefusedRefreshSignsOut() = runTest {
        server.enqueue(json("""{"detail":"expired"}""", 401))
        server.enqueue(json("""{"detail":"Signed out. Sign in again."}""", 401))
        val store = signedIn()
        val e = assertFailsWith<ApiException> { api(store).me() }
        assertEquals(401, e.status)
        assertNull(store.load())
    }

    @Test
    fun aRedirectIsNeverFollowed() = runTest {
        server.enqueue(MockResponse().setResponseCode(302).setHeader("Location", "https://evil.example.com/"))
        val e = assertFailsWith<ApiException> { api(signedIn()).applications(applicant) }
        assertEquals(302, e.status)
        assertEquals(1, server.requestCount)
    }

    @Test
    fun validationErrorsSayTheFirstMessage() {
        assertEquals("field required", HireLoopApi.detail("""{"detail":[{"msg":"field required","loc":["body"]}]}"""))
        assertNull(HireLoopApi.detail("<html>"))
    }

    @Test
    fun signOutForgetsTheSessionEvenWhenTheServerIsDown() = runTest {
        server.enqueue(json("", 502))
        val store = signedIn()
        api(store).signOut()
        assertNull(store.load())
        assertTrue(server.takeRequest().path!!.endsWith("/autofill/session/logout"))
    }

    @Test
    fun anAnswerThatIsntJsonIsAnApiErrorNotACrash() = runTest {
        // A captive portal or a proxy answers 200 with its own page.
        server.enqueue(MockResponse().setResponseCode(200).setHeader("Content-Type", "text/html").setBody("<html>Sign in to the Wi-Fi</html>"))
        val e = assertFailsWith<ApiException> { api(signedIn()).applications(applicant) }
        assertEquals(HireLoopApi.UNREADABLE, e.message)
    }

    @Test
    fun anAnswerOfTheWrongShapeIsAnApiError() = runTest {
        server.enqueue(json("""{"detail":"not a list"}"""))
        assertFailsWith<ApiException> { api(signedIn()).matches(applicant) }
    }

    @Test
    fun aServerThatIsntThereSaysSoInPlainWords() = runTest {
        val url = "http://127.0.0.1:${server.port}/"
        server.shutdown()
        val e = assertFailsWith<Unreachable> { HireLoopApi(url, signedIn(), now = { 1_000 }).applications(applicant) }
        assertEquals(Unreachable.MESSAGE, e.message)
        // OkHttp's own words stay out of the message, as the cause.
        assertTrue(e.cause is java.io.IOException)
    }

    @Test
    fun aRefusedRefreshTokenSignsOutAndSaysSoOnce() = runTest {
        server.enqueue(json("""{"detail":"Session expired."}""", 401))
        val store = signedIn(expiresAt = 1_000)
        var signedOut = 0
        val api = HireLoopApi("http://127.0.0.1:${server.port}/", store, now = { 1_000 }, onSignedOut = { signedOut++ })
        assertFailsWith<ApiException> { api.applications(applicant) }
        assertNull(store.load())
        assertEquals(1, signedOut)
        // Once signed out, a later call fails without asking the server or calling back again.
        assertFailsWith<ApiException> { api.applications(applicant) }
        assertEquals(1, signedOut)
        assertEquals(1, server.requestCount)
    }

    @Test
    fun aRefreshTheServerCantDoRightNowKeepsTheSession() = runTest {
        server.enqueue(json("""{"detail":"Sign-in service down."}""", 502))
        val store = signedIn(expiresAt = 1_000)
        var signedOut = 0
        val api = HireLoopApi("http://127.0.0.1:${server.port}/", store, now = { 1_000 }, onSignedOut = { signedOut++ })
        assertFailsWith<ApiException> { api.applications(applicant) }
        assertEquals("old-refresh", store.load()?.refreshToken)
        assertEquals(0, signedOut)
    }

    @Test
    fun aRetiredClientNeverUsesTheNextSignInsTokens() = runTest {
        val shared = MemorySessionStore(Session("old-access", "old-refresh", 1_000, "sam@example.com"))
        val oldStore = ClientSessionStore(shared)
        var signedOut = 0
        val old = HireLoopApi("http://127.0.0.1:${server.port}/", oldStore, now = { 1_000 }, onSignedOut = { signedOut++ })
        // Signed out, then signed in again (perhaps to another server): the shared store holds new tokens.
        oldStore.retire()
        shared.save(Session("new-access", "new-refresh", 10_000, "sam@example.com"))

        val e = assertFailsWith<ApiException> { old.applications(applicant) }
        assertEquals(401, e.status)
        // Nothing sent, nothing cleared, no sign-out callback for the new session.
        assertEquals(0, server.requestCount)
        assertEquals("new-access", shared.load()?.accessToken)
        assertEquals(0, signedOut)
        assertTrue(!old.signedIn)
    }

    @Test
    fun theDecksFiltersGoInTheMatchesQuery() = runTest {
        server.enqueue(json("[]"))
        api(signedIn()).matches(
            applicant, size = 20, postedWithin = 7,
            filters = DeckFilters(mapOf("work_style" to setOf("remote"), "job_type" to setOf("internship"), "custom_role" to setOf("UX & Research"))),
        )
        assertEquals(
            "/applicants/$applicant/auto-apply/matches?size=20&posted_within=7&custom_role=UX%20%26%20Research&job_type=internship&work_style=remote",
            server.takeRequest().path,
        )
    }

    @Test
    fun locationsRolesAndSeasonsAreTheJobsPagesOptions() = runTest {
        server.enqueue(json("""[{"code":"US","label":"United States","jobs":40},{"code":"US-CA","label":"California","jobs":12},{"code":"bad code","label":"x"}]"""))
        server.enqueue(json("""{"work_style":[],"role":[{"value":"software_engineer","label":"Software Engineer","jobs":30},{"value":"Bad!","label":"x"}],"experience":[],"start_term":[{"value":"summer-2027","jobs":9},{"value":"2028","jobs":2},{"value":"someday","jobs":1}]}"""))
        val api = api(signedIn())
        assertEquals(listOf("US", "US-CA"), api.locations().map { it.code })
        assertEquals("/jobs/locations", server.takeRequest().path)
        val facets = api.facets()
        assertEquals(listOf("Software Engineer"), facets.role.map { it.label })
        assertEquals(listOf("summer-2027", "2028"), facets.startTerm.map { it.value })
        assertEquals("/jobs/facets", server.takeRequest().path)
    }

    @Test
    fun payAndStartDateGoInTheMatchesQuery() = runTest {
        server.enqueue(json("[]"))
        api(signedIn()).matches(
            applicant, size = 20, postedWithin = null,
            filters = DeckFilters(mapOf("min_pay" to setOf("35"), "pay_per" to setOf("hour"), "start_term" to setOf("summer-2027"))),
        )
        assertEquals(
            "/applicants/$applicant/auto-apply/matches?size=20&min_pay=35&pay_per=hour&start_term=summer-2027",
            server.takeRequest().path,
        )
    }

    @Test
    fun aLogoComesFromTheServerWithNoToken() = runTest {
        val png = byteArrayOf(0x89.toByte(), 'P'.code.toByte(), 'N'.code.toByte(), 'G'.code.toByte(), 1, 2, 3)
        server.enqueue(MockResponse().setHeader("Content-Type", "image/png").setBody(okio.Buffer().write(png)))
        val bytes = api(signedIn()).logo("Acme.com")
        assertTrue(png.contentEquals(bytes))
        val request = server.takeRequest()
        assertEquals("/company-logos/acme.com", request.path)
        assertNull(request.getHeader("Authorization"))
    }

    @Test
    fun aLogoThatIsntASmallImageIsNone() = runTest {
        val api = api(signedIn())
        server.enqueue(json("""{"detail":"No logo"}""", 404))
        assertNull(api.logo("acme.com"))
        server.enqueue(MockResponse().setHeader("Content-Type", "text/html").setBody("<html>"))
        assertNull(api.logo("acme.com"))
        server.enqueue(
            MockResponse().setHeader("Content-Type", "image/png")
                .setBody(okio.Buffer().write(ByteArray(HireLoopApi.MAX_LOGO_BYTES + 1))),
        )
        assertNull(api.logo("acme.com"))
        // Not a domain the server takes: nothing is asked.
        assertNull(api.logo("../autofill/config"))
        assertNull(api.logo("localhost"))
        assertNull(api.logo(null))
        assertEquals(3, server.requestCount)
    }

    @Test
    fun aLogoTheServerCouldntSendIsAFailureNotNone() = runTest {
        server.enqueue(json("""{"detail":"down"}""", 503))
        assertEquals(503, assertFailsWith<ApiException> { api(signedIn()).logo("acme.com") }.status)
        val url = "http://127.0.0.1:${server.port}/"
        server.shutdown()
        assertFailsWith<IOException> { HireLoopApi(url, signedIn(), now = { 1_000 }).logo("acme.com") }
    }

    @Test
    fun placesAndRolesGoInTheMatchesQuery() = runTest {
        server.enqueue(json("[]"))
        api(signedIn()).matches(applicant, filters = DeckFilters(mapOf("location" to setOf("US-CA"), "role" to setOf("software_engineer"))))
        assertEquals(
            "/applicants/$applicant/auto-apply/matches?size=20&location=US-CA&role=software_engineer",
            server.takeRequest().path,
        )
    }

    @Test
    fun theSharedListIsReadWithNoTokenAndAnOlderServerHasNone() = runTest {
        val list = """{"version":1,"filters":[{"id":"visa","param":"visa","title":"Visa","kind":"one","options":[{"value":"sponsors","label":"Sponsors Visas"}]}]}"""
        server.enqueue(json(list))
        server.enqueue(json("""{"version":2,"filters":[]}"""))
        server.enqueue(MockResponse().setResponseCode(404).setBody("""{"detail":"Not Found"}"""))
        val api = api(signedIn())
        assertEquals(list, api.contract())
        val asked = server.takeRequest()
        assertEquals("/app-contract", asked.path)
        assertEquals(null, asked.getHeader("Authorization"))
        assertEquals(null, api.contract())
        assertEquals(null, api.contract())
    }
}
