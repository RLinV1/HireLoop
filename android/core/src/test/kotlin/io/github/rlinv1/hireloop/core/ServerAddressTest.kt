package io.github.rlinv1.hireloop.core

import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFailsWith
import kotlin.test.assertFalse
import kotlin.test.assertTrue

class ServerAddressTest {
    @Test
    fun httpsAnywhereAndNoTrailingSlash() {
        assertEquals("https://api.example.com", ServerAddress.parse(" https://api.example.com/ "))
        assertEquals("https://api.example.com/hireloop", ServerAddress.parse("https://api.example.com/hireloop/"))
    }

    @Test
    fun aBareNameIsHttps() {
        assertEquals("https://api.example.com", ServerAddress.parse("api.example.com"))
        assertEquals("https://8.8.8.8:8000", ServerAddress.parse("8.8.8.8:8000"))
    }

    @Test
    fun aBareHomeAddressIsHttpAsInTheExtension() {
        assertEquals("http://192.168.1.20:8000", ServerAddress.parse("192.168.1.20:8000"))
        assertEquals("http://10.0.2.2:8000", ServerAddress.parse(" 10.0.2.2:8000/ "))
        assertEquals("http://nas.local:8000", ServerAddress.parse("nas.local:8000"))
        assertEquals("http://localhost:8000", ServerAddress.parse("localhost:8000"))
        assertEquals("http://[::1]:8000", ServerAddress.parse("[::1]:8000"))
        // A home address typed with https keeps it.
        assertEquals("https://192.168.1.20:8443", ServerAddress.parse("https://192.168.1.20:8443"))
    }

    @Test
    fun plainHttpOnlyOnThisDeviceOrAPrivateNetwork() {
        assertEquals("http://192.168.1.20:8000", ServerAddress.parse("http://192.168.1.20:8000"))
        assertEquals("http://10.0.2.2:8000", ServerAddress.parse("http://10.0.2.2:8000"))
        assertEquals("http://localhost:8000", ServerAddress.parse("http://localhost:8000"))
        assertEquals("http://nas.local:8000", ServerAddress.parse("http://nas.local:8000"))
        assertFailsWith<ServerAddress.Invalid> { ServerAddress.parse("http://api.example.com") }
        assertFailsWith<ServerAddress.Invalid> { ServerAddress.parse("http://8.8.8.8") }
        assertFailsWith<ServerAddress.Invalid> { ServerAddress.parse("http://172.32.0.1") }
    }

    @Test
    fun noUserInfoQueryOrOtherScheme() {
        assertFailsWith<ServerAddress.Invalid> { ServerAddress.parse("https://me:pw@api.example.com") }
        assertFailsWith<ServerAddress.Invalid> { ServerAddress.parse("https://api.example.com/?next=x") }
        assertFailsWith<ServerAddress.Invalid> { ServerAddress.parse("ftp://api.example.com") }
        assertFailsWith<ServerAddress.Invalid> { ServerAddress.parse("") }
    }

    @Test
    fun aSingleWordNameIsAHomeServerButANumberIsNot() {
        assertEquals("http://nas:8000", ServerAddress.parse("http://nas:8000"))
        assertEquals("http://hireloop-1:8000", ServerAddress.parse("hireloop-1:8000"))
        for (number in listOf("134744072", "0x08080808", "0X08080808")) {
            assertFalse(ServerAddress.isPrivate(number), number)
            assertFailsWith<ServerAddress.Invalid> { ServerAddress.parse("http://$number") }
        }
    }

    @Test
    fun privateHosts() {
        assertTrue(ServerAddress.isPrivate("172.16.0.5"))
        assertTrue(ServerAddress.isPrivate("::1"))
        assertFalse(ServerAddress.isPrivate("fd.example.com"))
        assertFalse(ServerAddress.isPrivate("192.169.0.1"))
    }

    @Test
    fun aNameThatStartsWithFcOrFdIsANameNotIpv6() {
        assertEquals("http://fdnas:8000", ServerAddress.parse("http://fdnas:8000"))
        assertEquals("http://fcserver:8000", ServerAddress.parse("fcserver:8000"))
        assertTrue(ServerAddress.isPrivate("fdnas"))
        assertTrue(ServerAddress.isPrivate("fd00::1"))
        assertTrue(ServerAddress.isPrivate("[fc00::5]"))
        assertTrue(ServerAddress.isPrivate("fe80::1"))
        assertFalse(ServerAddress.isPrivate("2001:db8::1"))
        assertFalse(ServerAddress.isPrivate("fc.example.com"))
        assertFailsWith<ServerAddress.Invalid> { ServerAddress.parse("http://[2001:db8::1]:8000") }
    }

    @Test
    fun aNameWithAnUnderscoreWorksAsInBrowsers() {
        assertEquals("http://my_server:8000", ServerAddress.parse("http://my_server:8000"))
        assertEquals("http://my_server:8000", ServerAddress.parse("my_server:8000/"))
        assertEquals("https://my_server.example.com", ServerAddress.parse("my_server.example.com"))
        assertFailsWith<ServerAddress.Invalid> { ServerAddress.parse("http://my_server.example.com") }
    }

    @Test
    fun anEmptyQueryOrFragmentIsStillRefused() {
        assertFailsWith<ServerAddress.Invalid> { ServerAddress.parse("https://api.example.com/?") }
        assertFailsWith<ServerAddress.Invalid> { ServerAddress.parse("https://api.example.com#") }
        assertFailsWith<ServerAddress.Invalid> { ServerAddress.parse("https://@api.example.com") }
        assertFailsWith<ServerAddress.Invalid> { ServerAddress.parse("https://api.example.com:99999") }
        assertFailsWith<ServerAddress.Invalid> { ServerAddress.parse("https://") }
    }
}
