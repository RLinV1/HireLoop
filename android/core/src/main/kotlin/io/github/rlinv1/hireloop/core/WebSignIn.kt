package io.github.rlinv1.hireloop.core

import okhttp3.HttpUrl.Companion.toHttpUrlOrNull
import java.net.URLEncoder
import java.security.MessageDigest
import java.security.SecureRandom
import java.util.Base64

object WebSignIn {
    private val CODE = Regex("hireloop://signed-in/?\\?code=([A-Za-z0-9_-]{43})")
    private val BASE64 = Base64.getUrlEncoder().withoutPadding()

    fun verifier(): String = BASE64.encodeToString(ByteArray(32).also { SecureRandom().nextBytes(it) })

    fun challenge(verifier: String): String =
        BASE64.encodeToString(MessageDigest.getInstance("SHA-256").digest(verifier.toByteArray()))

    fun page(web: String, challenge: String): String = "$web/app-sign-in?challenge=$challenge&app=app"

    fun code(link: String?): String? = link?.let { CODE.matchEntire(it)?.groupValues?.get(1) }

    fun handOver(web: String, code: String, next: String): String =
        "$web/app-session#code=$code&next=${URLEncoder.encode(next, "UTF-8")}"

    fun isLogin(url: String?, web: String): Boolean {
        if (url == null || !WebAddress.sameSite(url, web)) return false
        val page = url.toHttpUrlOrNull() ?: return false
        val base = web.toHttpUrlOrNull()?.encodedPath?.trimEnd('/') ?: return false
        return page.encodedPath == "$base/login" &&
            page.encodedQuery.orEmpty().split('&').none { it == "error=app_session" }
    }
}
