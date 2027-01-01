package io.github.rlinv1.hireloop.core

import okhttp3.HttpUrl.Companion.toHttpUrlOrNull
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import java.util.concurrent.TimeUnit

/**
 * Ends the website tabs' own session at the website (#694), as the desktop
 * app's File > Change Server does: `POST /api/sign-out` with the tabs'
 * cookies, so the Supabase session they hold (from the hand-over or a
 * password sign-in in a tab) is over at the server, not only forgotten when
 * Sign out clears the cookies. The website answers 204 and revokes only
 * that session (frontend/src/app/api/sign-out/route.ts).
 *
 * Best effort: a website that is off, slow (over [TIMEOUT_SECONDS]) or too
 * old to have the route changes nothing, and Sign out goes on all the same.
 */
object WebSignOut {
    const val TIMEOUT_SECONDS = 5L

    /**
     * No redirect (the cookies are the website's alone), no cookie jar (the
     * answer's cookie deletions are moot), and a short limit on the whole call.
     */
    private val CLIENT: OkHttpClient = HireLoopApi.defaultClient().newBuilder()
        .callTimeout(TIMEOUT_SECONDS, TimeUnit.SECONDS)
        .connectTimeout(TIMEOUT_SECONDS, TimeUnit.SECONDS)
        .readTimeout(TIMEOUT_SECONDS, TimeUnit.SECONDS)
        .build()

    /** The request, or null when there is no session to end or [web] isn't an http(s) address. */
    fun request(web: String, cookie: String?): Request? {
        if (cookie.isNullOrBlank()) return null
        // A Cookie header is one line: a value with a line break is never sent.
        if ('\r' in cookie || '\n' in cookie) return null
        val base = web.toHttpUrlOrNull() ?: return null
        if (base.username.isNotEmpty() || base.password.isNotEmpty()) return null
        val url = base.newBuilder()
            .encodedPath(base.encodedPath.trimEnd('/') + "/api/sign-out")
            .query(null)
            .fragment(null)
            .build()
        return try {
            Request.Builder()
                .url(url)
                .post(ByteArray(0).toRequestBody(null))
                .header("Cookie", cookie)
                .header("Cache-Control", "no-store")
                .build()
        } catch (_: IllegalArgumentException) {
            // OkHttp refuses a header value it can't send as is (a character outside ASCII).
            null
        }
    }

    /**
     * Sends it and waits for the answer, on the caller's thread (run it off
     * the main thread). True when the website answered 2xx; every failure is
     * false, never an exception, so Sign out always finishes.
     */
    fun send(web: String, cookie: String?, client: OkHttpClient = CLIENT): Boolean {
        val request = request(web, cookie) ?: return false
        return try {
            client.newCall(request).execute().use { it.isSuccessful }
        } catch (_: Exception) {
            false
        }
    }
}
