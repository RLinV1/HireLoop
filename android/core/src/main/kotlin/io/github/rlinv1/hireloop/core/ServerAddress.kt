package io.github.rlinv1.hireloop.core

import okhttp3.HttpUrl
import okhttp3.HttpUrl.Companion.toHttpUrlOrNull

/**
 * The HireLoop API address the user types, checked the way the extension
 * checks it: https anywhere, plain http only for this device and private
 * networks (a home server at 192.168.x.x, the emulator's 10.0.2.2), never
 * a user name, password, query or fragment.
 *
 * Parsed with OkHttp's [HttpUrl], the parser the app's requests use, not
 * `java.net.URI`: URI gives no host for a name with `_` (`http://my_server:8000`),
 * which browsers, the iPhone app and the desktop app all accept (#697).
 */
object ServerAddress {
    class Invalid(message: String) : IllegalArgumentException(message)

    /** The address with no trailing slash, or throws [Invalid] with a sentence for the user. */
    fun parse(input: String): String {
        val trimmed = input.trim()
        val raw = if ("://" in trimmed) trimmed else "${defaultScheme(trimmed)}://$trimmed"
        // Checked on the text too: HttpUrl keeps an empty "?" or "#" only as "", and a
        // user name hides in the part before the first "/".
        if ('?' in raw || '#' in raw || AUTHORITY_AT.containsMatchIn(raw)) {
            throw Invalid("Enter the address alone, with no user name, ? or #.")
        }
        val scheme = raw.substringBefore("://").lowercase()
        if (scheme != "https" && scheme != "http") {
            throw Invalid("Enter your HireLoop API address, such as https://hireloop.example.com.")
        }
        val url = raw.toHttpUrlOrNull() ?: throw Invalid("That isn't a web address.")
        val host = url.host.lowercase().trim('[', ']')
        if (host.isEmpty()) {
            throw Invalid("Enter your HireLoop API address, such as https://hireloop.example.com.")
        }
        if (url.username.isNotEmpty() || url.password.isNotEmpty() || url.encodedQuery != null || url.encodedFragment != null) {
            throw Invalid("Enter the address alone, with no user name, ? or #.")
        }
        if (url.scheme == "http" && !isPrivate(host)) {
            throw Invalid("Use https:// for a server outside your home network.")
        }
        val port = if (url.port == HttpUrl.defaultPort(url.scheme)) "" else ":${url.port}"
        val path = url.encodedPath.trimEnd('/')
        val shownHost = if (':' in host) "[$host]" else host
        return "${url.scheme}://$shownHost$port$path"
    }

    /** A "@" before the first "/" after the scheme: a user name. */
    private val AUTHORITY_AT = Regex("^[A-Za-z][A-Za-z0-9+.-]*://[^/]*@")

    /**
     * The scheme for an address typed without one, as the extension picks it:
     * http for this device or a private network (a home server rarely has a
     * certificate), https anywhere else.
     */
    private fun defaultScheme(typed: String): String {
        val host = "http://$typed".toHttpUrlOrNull()?.host ?: return "https"
        return if (isPrivate(host)) "http" else "https"
    }

    private val SINGLE_WORD = Regex("(?!0x)[a-z0-9_-]*[a-z][a-z0-9_-]*")

    /**
     * This device or a private network: loopback, RFC 1918, link-local, .local, .lan and single-word names.
     * The IPv6 ranges (::1, fe80::/10's fe80:, fc00::/7) count only for an IPv6 literal, one with a
     * ":", so a name that merely starts with "fc" or "fd" (`fdnas`) is read as a name (#697).
     */
    fun isPrivate(host: String): Boolean {
        val h = host.lowercase().trim('[', ']')
        if (':' in h) return h == "::1" || h.startsWith("fe80:") || h.startsWith("fc") || h.startsWith("fd")
        if (h == "localhost" || h.endsWith(".localhost") || h.endsWith(".local") || h.endsWith(".lan")) return true
        if (SINGLE_WORD.matches(h)) return true
        val parts = h.split('.')
        if (parts.size != 4) return false
        val n = parts.map { it.toIntOrNull() ?: return false }
        if (n.any { it !in 0..255 }) return false
        return n[0] == 127 || n[0] == 10 ||
            (n[0] == 172 && n[1] in 16..31) ||
            (n[0] == 192 && n[1] == 168) ||
            (n[0] == 169 && n[1] == 254)
    }
}
