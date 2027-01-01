package io.github.rlinv1.hireloop.core

import okhttp3.HttpUrl
import okhttp3.HttpUrl.Companion.toHttpUrlOrNull

/**
 * The HireLoop website's address, which the app's HireLoop tab shows in an
 * in-app view, and the check that keeps that view on the website.
 *
 * The API names the website in /autofill/config (`web_url`, the server's
 * WEB_URL). A self-hosted stack's default is http://localhost:3000, which on
 * a phone means the phone itself, so when the website names this machine
 * and the API was reached at another host, the guess is the API's host with
 * the website's port (http://192.168.1.20:8000 gives http://192.168.1.20:3000).
 */
object WebAddress {
    /** The website's address for this API, or null when `web_url` isn't one. */
    fun guess(webUrl: String, serverAddress: String): String? {
        if (webUrl.isBlank()) return null
        val parsed = try {
            ServerAddress.parse(webUrl)
        } catch (_: ServerAddress.Invalid) {
            return null
        }
        val web = parsed.toHttpUrlOrNull() ?: return null
        val server = serverAddress.toHttpUrlOrNull() ?: return parsed
        if (!isLoopback(web.host) || isLoopback(server.host)) return parsed
        val port = if (web.port == HttpUrl.defaultPort(web.scheme)) "" else ":${web.port}"
        val scheme = if (ServerAddress.isPrivate(server.host)) web.scheme else "https"
        val host = if (':' in server.host) "[${server.host}]" else server.host
        return "$scheme://$host$port${web.encodedPath.trimEnd('/')}"
    }

    /** The address the user typed for the website, checked as the API's is. */
    fun parse(input: String): String = try {
        ServerAddress.parse(input)
    } catch (_: ServerAddress.Invalid) {
        throw ServerAddress.Invalid("Enter your HireLoop website's address, such as http://192.168.1.20:3000.")
    }

    /**
     * Whether [url] is a page of the website at [web]: same scheme, host and
     * port. Anything else (another site, a sign-in with Google, a Storage
     * download link) leaves the in-app view for the phone's browser.
     */
    fun sameSite(url: String, web: String): Boolean {
        // HttpUrl, as ServerAddress: java.net.URI gives no host for a name with "_" (#697).
        if (!url.contains("://")) return false
        val a = url.toHttpUrlOrNull() ?: return false
        val b = web.toHttpUrlOrNull() ?: return false
        if (a.username.isNotEmpty() || a.password.isNotEmpty()) return false
        return a.scheme == b.scheme && a.host == b.host && a.port == b.port
    }

    /** scheme://host[:port], the form a web view's origin rule takes, or null when [web] isn't an address. */
    fun origin(web: String): String? {
        val u = web.toHttpUrlOrNull() ?: return null
        val port = if (u.port == HttpUrl.defaultPort(u.scheme)) "" else ":${u.port}"
        val host = if (':' in u.host) "[${u.host}]" else u.host
        return "${u.scheme}://$host$port"
    }

    private fun isLoopback(host: String): Boolean {
        val h = host.lowercase().trim('[', ']')
        return h == "localhost" || h.endsWith(".localhost") || h == "::1" || h.startsWith("127.")
    }
}
