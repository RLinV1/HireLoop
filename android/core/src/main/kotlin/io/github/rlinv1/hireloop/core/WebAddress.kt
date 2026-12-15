package io.github.rlinv1.hireloop.core

import java.net.URI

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
        val web = try {
            URI(ServerAddress.parse(webUrl))
        } catch (_: ServerAddress.Invalid) {
            return null
        }
        val server = try {
            URI(serverAddress)
        } catch (_: Exception) {
            return web.toString()
        }
        val webHost = web.host ?: return null
        val serverHost = server.host ?: return web.toString()
        if (!isLoopback(webHost) || isLoopback(serverHost)) return web.toString()
        val port = if (web.port == -1) "" else ":${web.port}"
        val scheme = if (ServerAddress.isPrivate(serverHost)) web.scheme else "https"
        return "$scheme://$serverHost$port${web.rawPath ?: ""}"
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
        val a = try { URI(url) } catch (_: Exception) { return false }
        val b = try { URI(web) } catch (_: Exception) { return false }
        val schemeA = a.scheme?.lowercase() ?: return false
        val schemeB = b.scheme?.lowercase() ?: return false
        if (schemeA != schemeB || (schemeA != "https" && schemeA != "http")) return false
        if (a.rawUserInfo != null) return false
        val hostA = a.host?.lowercase() ?: return false
        val hostB = b.host?.lowercase() ?: return false
        return hostA == hostB && port(a) == port(b)
    }

    private fun port(u: URI): Int = when {
        u.port != -1 -> u.port
        u.scheme.equals("https", ignoreCase = true) -> 443
        else -> 80
    }

    private fun isLoopback(host: String): Boolean {
        val h = host.lowercase().trim('[', ']')
        return h == "localhost" || h.endsWith(".localhost") || h == "::1" || h.startsWith("127.")
    }
}
