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
 * The HireLoop API, as the app uses it: the same sign-in the extension uses
 * (/autofill/session), the Auto Apply routes and the applications list.
 * Talks only to the one server the user typed.
 */
class HireLoopApi(
    baseUrl: String,
    private val sessions: SessionStore,
    private val client: OkHttpClient = defaultClient(),
    private val now: () -> Long = { System.currentTimeMillis() / 1000 },
) {
    private val base: HttpUrl = ServerAddress.parse(baseUrl).toHttpUrl()
    private val refreshLock = Mutex()

    val signedIn: Boolean get() = sessions.load() != null

    suspend fun config(): ServerConfig = decode(send(get("/autofill/config"), auth = false))

    /** Checks the address is a HireLoop API, then signs in with email and password. */
    suspend fun signIn(email: String, password: String): Session {
        val config = try {
            config()
        } catch (e: ApiException) {
            throw ApiException(e.status, "That address didn't answer as a HireLoop API. Enter the API's address, such as http://192.168.1.20:8000.")
        }
        if (config.service != "workit-autofill") {
            throw ApiException(0, "That address isn't a HireLoop API.")
        }
        val body = buildJsonObject {
            put("email", email.trim())
            put("password", password)
        }
        val session: Session = decode(send(post("/autofill/session", body), auth = false))
        sessions.save(session)
        return session
    }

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

    /** The best matches not yet queued, skipped or applied, best first (only jobs auto apply fills). */
    /**
     * The applicant's best matches. The server keeps to the Jobs page's
     * two-week window; [postedWithin] (days, one of [DatePosted.OPTIONS])
     * narrows it as the Jobs page's Date Posted does.
     */
    suspend fun matches(applicantId: String, size: Int = 20, postedWithin: Int? = null): List<JobCard> {
        val query = listOfNotNull("size" to size.toString(), postedWithin?.let { "posted_within" to it.toString() })
        return decode(send(get("/applicants/$applicantId/auto-apply/matches", *query.toTypedArray())))
    }

    /** Right swipe: puts the job in the auto-apply queue the extension fills. */
    suspend fun queue(applicantId: String, jobId: String): ApplicationStage =
        decode(send(post("/applicants/$applicantId/applications", buildJsonObject { put("job_id", jobId) })))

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

    /** Every application, any stage: what the statistics count. */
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
            if (e.status == 401) sessions.save(null)
            throw e
        }
        sessions.save(fresh.copy(email = fresh.email ?: current.email))
        fresh.accessToken
    }

    private suspend fun send(builder: Request.Builder, auth: Boolean = true, retry: Boolean = true): String {
        val used = if (auth) token() else null
        if (used != null) builder.header("Authorization", "Bearer $used")
        builder.header("Accept", "application/json")
        val (code, text) = withContext(Dispatchers.IO) {
            client.newCall(builder.build()).execute().use { it.code to (it.body?.string() ?: "") }
        }
        if (code == 401 && auth && retry && used != null) {
            refresh(used)
            builder.removeHeader("Authorization")
            return send(builder, auth = true, retry = false)
        }
        if (code !in 200..299) throw ApiException(code, detail(text) ?: defaultMessage(code))
        return text
    }

    private inline fun <reified T> decode(text: String): T = JSON.decodeFromString(text)

    companion object {
        val JSON = Json { ignoreUnknownKeys = true; explicitNulls = false }
        private val JSON_TYPE = "application/json".toMediaType()
        private val EMPTY = ByteArray(0).toRequestBody(null)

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
