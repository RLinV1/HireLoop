package io.github.rlinv1.hireloop.core

import java.net.URI

/**
 * The HireLoop API address the user types, checked the way the extension
 * checks it: https anywhere, plain http only for this device and private
 * networks (a home server at 192.168.x.x, the emulator's 10.0.2.2), never
 * a user name, password, query or fragment.
 */
object ServerAddress {
    class Invalid(message: String) : IllegalArgumentException(message)

    /** The address with no trailing slash, or throws [Invalid] with a sentence for the user. */
    fun parse(input: String): String {
        val raw = input.trim().let { if ("://" in it) it else "${defaultScheme(it)}://$it" }
        val uri = try {
            URI(raw)
        } catch (e: Exception) {
            throw Invalid("That isn't a web address.")
        }
        val scheme = uri.scheme?.lowercase()
        val host = uri.host?.lowercase()?.trim('[', ']')
        if (host.isNullOrEmpty() || (scheme != "https" && scheme != "http")) {
            throw Invalid("Enter your HireLoop API address, such as https://hireloop.example.com.")
        }
        if (uri.rawUserInfo != null || uri.rawQuery != null || uri.rawFragment != null) {
            throw Invalid("Enter the address alone, with no user name, ? or #.")
        }
        if (scheme == "http" && !isPrivate(host)) {
            throw Invalid("Use https:// for a server outside your home network.")
        }
        val port = if (uri.port == -1) "" else ":${uri.port}"
        val path = (uri.rawPath ?: "").trimEnd('/')
        val shownHost = if (':' in host) "[$host]" else host
        return "$scheme://$shownHost$port$path"
    }

    /**
     * The scheme for an address typed without one, as the extension picks it:
     * http for this device or a private network (a home server rarely has a
     * certificate), https anywhere else.
     */
    private fun defaultScheme(typed: String): String {
        val host = try {
            URI("http://$typed").host
        } catch (_: Exception) {
            null
        } ?: return "https"
        return if (isPrivate(host)) "http" else "https"
    }

    private val SINGLE_WORD = Regex("(?!0x)[a-z0-9_-]*[a-z][a-z0-9_-]*")

    /** This device or a private network: loopback, RFC 1918, link-local, .local, .lan and single-word names. */
    fun isPrivate(host: String): Boolean {
        val h = host.lowercase().trim('[', ']')
        if (h == "localhost" || h.endsWith(".localhost") || h.endsWith(".local") || h.endsWith(".lan")) return true
        if (h == "::1" || h.startsWith("fe80:") || h.startsWith("fc") || h.startsWith("fd")) return ':' in h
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
