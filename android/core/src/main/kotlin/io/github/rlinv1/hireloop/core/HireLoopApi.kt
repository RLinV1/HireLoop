package io.github.rlinv1.hireloop.core

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.withContext
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.contentOrNull
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import kotlinx.serialization.json.put
import okhttp3.HttpUrl
import okhttp3.HttpUrl.Companion.toHttpUrl
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import java.io.IOException
import java.util.concurrent.TimeUnit

/** The API answered with an error. `message` is the API's own `detail` when it gave one. */
class ApiException(val status: Int, message: String) : IOException(message)

/**
 * True when the server has no such route: a HireLoop server older than the
 * feature asked for. FastAPI answers a missing route with 404 "Not Found" (or
 * 405 when only the method is missing); a 404 with its own words is a real answer.
 */
val IOException.olderServer: Boolean get() = this is ApiException && (status == 405 || (status == 404 && message == "Not Found"))

/**
 * The server couldn't be reached at all (no network, wrong address, server
 * down, a timeout). The message is a sentence for the user; OkHttp's own
 * ("Failed to connect to /192.168.1.20:8000") is kept only as the cause.
 */
class Unreachable(cause: IOException) : IOException(MESSAGE, cause) {
    companion object {
        const val MESSAGE = "Couldn't reach your HireLoop server. Check your connection and try again."
    }
}

/** Where the signed-in session lives between launches (the app keeps it encrypted). */
interface SessionStore {
    fun load(): Session?
    fun save(session: Session?)
}

class MemorySessionStore(private var session: Session? = null) : SessionStore {
    override fun load() = session
    override fun save(session: Session?) {
        this.session = session
    }
}

/**
 * One sign-in's view of the session store. After [retire] (signed out, or
 * a new client took over) it reads as signed out and writes nothing, so a
 * request still in flight from the old client can never pick up the next
 * sign-in's tokens (and send them to the old client's server) or clear
 * them.
 */
class ClientSessionStore(private val inner: SessionStore) : SessionStore {
    @Volatile
    private var retired = false

    fun retire() {
        retired = true
    }

    override fun load(): Session? = if (retired) null else inner.load()

    override fun save(session: Session?) {
        if (!retired) inner.save(session)
    }
}

/**
 * The HireLoop API, as the app uses it: the same sign-in the extension uses
 * (/autofill/session), the Auto Apply routes and the applications list.
 * Talks only to the one server the user typed.
 */
class HireLoopApi(
    baseUrl: String,
    private val sessions: SessionStore,
    private val client: OkHttpClient = defaultClient(),
    private val now: () -> Long = { System.currentTimeMillis() / 1000 },
    /** Called once when the server refuses the refresh token, so the app can show sign-in again. */
    private val onSignedOut: () -> Unit = {},
) {
    private val base: HttpUrl = ServerAddress.parse(baseUrl).toHttpUrl()
    private val refreshLock = Mutex()

    val signedIn: Boolean get() = sessions.load() != null

    suspend fun config(): ServerConfig = decode(send(get("/autofill/config"), auth = false))

    suspend fun checked(): ServerConfig {
        val config = try {
            config()
        } catch (e: ApiException) {
            throw ApiException(e.status, "That address didn't answer as a HireLoop API. Enter the API's address, such as http://192.168.1.20:8000.")
        }
        if (config.service != "workit-autofill") {
            throw ApiException(0, "That address isn't a HireLoop API.")
        }
        return config
    }

    /** Checks the address is a HireLoop API, then signs in with email and password. */
    suspend fun signIn(email: String, password: String): Session {
        checked()
        val body = buildJsonObject {
            put("email", email.trim())
            put("password", password)
        }
        val session: Session = decode(send(post("/autofill/session", body), auth = false))
        sessions.save(session)
        return session
    }

    suspend fun signInWithCode(code: String, verifier: String): Session {
        val body = buildJsonObject {
            put("code", code)
            put("verifier", verifier)
        }
        val session: Session = decode(send(post("/apply-app/session", body), auth = false))
        sessions.save(session)
        return session
    }

    suspend fun webViewCode(): String =
        decode<WebViewCode>(send(Request.Builder().url(url("/apply-app/web-view-code")).post(EMPTY))).code

    /** Ends the session at the server's sign-in service too, so its refresh token stops working. */
    suspend fun signOut() {
        try {
            send(Request.Builder().url(url("/autofill/session/logout")).post(EMPTY), auth = true, retry = false)
        } catch (_: IOException) {
            // Signed out here either way.
        } finally {
            sessions.save(null)
        }
    }

    suspend fun me(): Account = decode(send(get("/auth/me")))

    /**
     * The applicant's best matches. The server keeps to the Jobs page's
     * two-week window; [postedWithin] (days, one of [AppContract.datePosted])
     * narrows it as the Jobs page's Date Posted does, and [filters] as its
     * other filters do.
     */
    suspend fun matches(
        applicantId: String,
        size: Int = 20,
        postedWithin: Int? = null,
        filters: DeckFilters = DeckFilters(),
    ): List<JobCard> {
        val query = listOfNotNull("size" to size.toString(), postedWithin?.let { "posted_within" to it.toString() }) +
            filters.query()
        return decode(send(get("/applicants/$applicantId/auto-apply/matches", *query.toTypedArray())))
    }

    /** The filters the server lists for every app, as text to keep. Null from a server older than the list. */
    suspend fun contract(): String? = try {
        send(get("/app-contract"), auth = false).takeIf { AppContract.parse(it) != null }
    } catch (e: ApiException) {
        if (e.status == 404) null else throw e
    }

    /**
     * The places the Jobs page's Location filter offers (only those with a
     * job), and its roles and Start Date seasons (from /jobs/facets, also
     * only those with a job).
     * Anything the server sends that the API couldn't take back is dropped.
     */
    suspend fun locations(): List<LocationOption> =
        decode<List<LocationOption>>(send(get("/jobs/locations"))).filter { JobFilter.serverTakes(JobFilter.PLACES, it.code) }

    suspend fun facets(): Facets {
        val all = decode<Facets>(send(get("/jobs/facets")))
        return Facets(
            role = all.role.filter { JobFilter.serverTakes(JobFilter.ROLES, it.value) },
            startTerm = all.startTerm.filter { JobFilter.serverTakes(JobFilter.SEASONS, it.value) },
        )
    }

    /**
     * The company's logo as the server keeps it: its website's icon, read
     * by the server (`GET /company-logos/{domain}`), the same one the Jobs
     * page shows. Sent with no token, as the route is public. Null with no
     * logo, a domain the server wouldn't take, an answer that isn't an
     * image, or one over [MAX_LOGO_BYTES]: the card shows the company's
     * letter then. Only the user's own server is asked, never the
     * employer's own logo address, which is another site.
     */
    suspend fun logo(domain: String?): ByteArray? {
        val name = domain?.lowercase()?.takeIf { DOMAIN.matches(it) } ?: return null
        val request = get("/company-logos/$name").header("Accept", "image/*").build()
        return try {
            withContext(Dispatchers.IO) {
                client.newCall(request).execute().use { answer ->
                    val type = answer.body?.contentType()
                    if (!answer.isSuccessful || type?.type != "image") return@use null
                    val length = answer.body?.contentLength() ?: -1
                    if (length > MAX_LOGO_BYTES) return@use null
                    val bytes = answer.body?.source()?.let { src ->
                        src.request(MAX_LOGO_BYTES + 1L)
                        src.buffer.readByteArray(minOf(src.buffer.size, MAX_LOGO_BYTES + 1L))
                    } ?: return@use null
                    bytes.takeIf { it.isNotEmpty() && it.size <= MAX_LOGO_BYTES }
                }
            }
        } catch (_: IOException) {
            null
        }
    }

    /** Right swipe: puts the job in the auto-apply queue the extension fills. */
    suspend fun queue(applicantId: String, jobId: String): ApplicationStage =
        decode(send(post("/applicants/$applicantId/applications", buildJsonObject { put("job_id", jobId) })))

    suspend fun stage(applicantId: String, jobId: String): String? = try {
        decode<Application>(send(get("/applicants/$applicantId/applications/$jobId"))).stage
    } catch (e: ApiException) {
        if (e.status == 404) null else throw e
    }

    /** Undo on a right swipe: takes a still-queued job out of the queue. */
    suspend fun dequeue(applicantId: String, jobId: String) {
        send(Request.Builder().url(url("/applicants/$applicantId/applications/$jobId")).delete())
    }

    /** Left swipe: the job is skipped, so the matches never show it again. */
    suspend fun pass(applicantId: String, jobId: String): ApplicationStage =
        decode(send(Request.Builder().url(url("/applicants/$applicantId/applications/$jobId/pass")).post(EMPTY)))

    /** Undo on a left swipe. */
    suspend fun unpass(applicantId: String, jobId: String) {
        send(Request.Builder().url(url("/applicants/$applicantId/applications/$jobId/pass")).delete())
    }

    /** Auto Apply's settings (Submit for me, Tick terms boxes, the website's Swipe tab). */
    suspend fun autoApplySettings(applicantId: String): AutoApplySettings =
        decode(send(get("/applicants/$applicantId/auto-apply/settings")))

    /** Saves the whole object; answers what the server kept. */
    suspend fun saveAutoApplySettings(applicantId: String, settings: AutoApplySettings): AutoApplySettings {
        val body = buildJsonObject {
            put("submit_for_me", settings.submitForMe)
            put("tick_terms", settings.tickTerms)
            put("swipe_deck", settings.swipeDeck)
        }
        return decode(send(Request.Builder().url(url("/applicants/$applicantId/auto-apply/settings")).put(body.toString().toRequestBody(JSON_TYPE))))
    }

    suspend fun stages(applicantId: String): List<StageRow> = try {
        decode(send(get("/applicants/$applicantId/applications/stages")))
    } catch (e: ApiException) {
        if (e.status != 422 && !e.olderServer) throw e
        decode(send(get("/applicants/$applicantId/applications")))
    }

    /** Every application, any stage, with its job posting. */
    suspend fun applications(applicantId: String): List<Application> =
        decode(send(get("/applicants/$applicantId/applications")))

    // --- plumbing ---

    private fun url(path: String, vararg query: Pair<String, String>): HttpUrl {
        val b = base.newBuilder()
        path.trim('/').split('/').forEach { b.addPathSegment(it) }
        query.forEach { (k, v) -> b.addQueryParameter(k, v) }
        return b.build()
    }

    private fun get(path: String, vararg query: Pair<String, String>) =
        Request.Builder().url(url(path, *query)).get()

    private fun post(path: String, body: JsonObject) =
        Request.Builder().url(url(path)).post(body.toString().toRequestBody(JSON_TYPE))

    private suspend fun token(): String {
        val session = sessions.load() ?: throw ApiException(401, "Signed out. Sign in again.")
        // A minute early, so a request never leaves with a token about to expire.
        if (session.expiresAt != 0L && session.expiresAt - 60 <= now()) return refresh(session.accessToken)
        return session.accessToken
    }

    /** One refresh at a time; a caller whose token another call already replaced gets the new one. */
    private suspend fun refresh(stale: String): String = refreshLock.withLock {
        val current = sessions.load() ?: throw ApiException(401, "Signed out. Sign in again.")
        if (current.accessToken != stale) return current.accessToken
        val body = buildJsonObject { put("refresh_token", current.refreshToken) }
        val fresh: Session = try {
            decode(send(post("/autofill/session/refresh", body), auth = false))
        } catch (e: ApiException) {
            if (e.status == 401) {
                sessions.save(null)
                onSignedOut()
            }
            throw e
        }
        sessions.save(fresh.copy(email = fresh.email ?: current.email))
        fresh.accessToken
    }

    private suspend fun send(builder: Request.Builder, auth: Boolean = true, retry: Boolean = true): String {
        val used = if (auth) token() else null
        if (used != null) builder.header("Authorization", "Bearer $used")
        builder.header("Accept", "application/json")
        val (code, text) = try {
            withContext(Dispatchers.IO) {
                client.newCall(builder.build()).execute().use { it.code to (it.body?.string() ?: "") }
            }
        } catch (e: IOException) {
            throw Unreachable(e)
        }
        if (code == 401 && auth && retry && used != null) {
            refresh(used)
            builder.removeHeader("Authorization")
            return send(builder, auth = true, retry = false)
        }
        if (code !in 200..299) throw ApiException(code, detail(text) ?: defaultMessage(code))
        return text
    }

    /**
     * The answer as [T]. An answer that isn't the JSON the app expects (a
     * captive portal's page, a proxy's error, an older or newer server)
     * becomes an [ApiException], so callers that handle I/O errors handle it
     * too instead of the app crashing.
     */
    private inline fun <reified T> decode(text: String): T = try {
        JSON.decodeFromString(text)
    } catch (e: IllegalArgumentException) {
        // kotlinx.serialization's SerializationException is an IllegalArgumentException.
        throw ApiException(0, UNREADABLE)
    }

    companion object {
        val JSON = Json { ignoreUnknownKeys = true; explicitNulls = false }
        private val JSON_TYPE = "application/json".toMediaType()
        private val EMPTY = ByteArray(0).toRequestBody(null)
        const val UNREADABLE = "Your HireLoop server sent an answer this app can't read. Check the address, or update the app."

        /** The server's own cap on a logo (services/company_logos.py MAX_BYTES). */
        const val MAX_LOGO_BYTES = 512 * 1024

        /** A registered domain, as the server's company_logos.DOMAIN takes it. */
        private val DOMAIN = Regex("[a-z0-9]([a-z0-9-]*[a-z0-9])?(\\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+")

        fun defaultClient(): OkHttpClient = OkHttpClient.Builder()
            .connectTimeout(15, TimeUnit.SECONDS)
            .readTimeout(60, TimeUnit.SECONDS)
            // The one server the user typed: a redirect elsewhere would carry the token there.
            .followRedirects(false)
            .followSslRedirects(false)
            .build()

        /** FastAPI's `detail`: a sentence, or a list of validation errors. */
        fun detail(text: String): String? = try {
            when (val d = JSON.parseToJsonElement(text).jsonObject["detail"]) {
                is JsonPrimitive -> d.contentOrNull
                is JsonArray -> d.firstOrNull()?.jsonObject?.get("msg")?.jsonPrimitive?.contentOrNull
                else -> null
            }
        } catch (_: Exception) {
            null
        }

        private fun defaultMessage(code: Int) = when (code) {
            401 -> "Signed out. Sign in again."
            403 -> "Only applicant accounts can use this."
            404 -> "Not found."
            in 500..599 -> "Your HireLoop server had a problem. Try again."
            else -> "The server answered $code."
        }
    }
}
