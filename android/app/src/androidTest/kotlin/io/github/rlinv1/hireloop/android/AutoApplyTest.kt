package io.github.rlinv1.hireloop.android

import androidx.compose.ui.test.assertIsOff
import androidx.compose.ui.test.assertIsOn
import androidx.compose.ui.test.hasTestTag
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.isEnabled
import androidx.compose.ui.test.junit4.createEmptyComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.performClick
import androidx.test.ext.junit.runners.AndroidJUnit4
import io.github.rlinv1.hireloop.core.AutoApplySettings
import io.github.rlinv1.hireloop.core.OLD_SERVER
import io.github.rlinv1.hireloop.core.olderServer
import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Before
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import java.io.IOException

/**
 * The Auto Apply tab's switches against the test server: a switch saves
 * there and settles on what the server kept. A server older than the
 * settings says so, with no switches to flip.
 */
@RunWith(AndroidJUnit4::class)
class AutoApplyTest {
    @get:Rule
    val compose = createEmptyComposeRule()

    private val server get() = E2e.server

    @Before
    fun setUp() {
        E2e.assumeServer()
        E2e.clearApp()
    }

    /** The server's settings, or null when it is older than them. */
    private fun kept(): AutoApplySettings? = runBlocking {
        try {
            server.api.autoApplySettings(server.id)
        } catch (e: IOException) {
            if (e.olderServer) null else throw e
        }
    }

    @Test
    fun tickTermsBoxesSavesToTheServerOrTheTabSaysTheServerIsOlder() {
        val before = kept()
        E2e.launch().use {
            compose.signIn()
            compose.onNode(tab("Auto Apply")).performClick()
            if (before == null) {
                compose.waitFor("the older server's sentence") { compose.exists(hasText(OLD_SERVER)) }
                assertFalse("No switches to flip", compose.exists(hasTestTag("switch:tick-terms")))
                return@use
            }
            try {
                compose.waitFor("the switches") { compose.exists(hasTestTag("switch:tick-terms") and isEnabled()) }
                compose.onNodeWithTag("switch:tick-terms").performClick()
                compose.waitFor("the save to reach the server") { kept()?.tickTerms == !before.tickTerms }
                compose.waitFor("the switch to settle") { compose.exists(hasTestTag("switch:tick-terms") and isEnabled()) }
                val switch = compose.onNodeWithTag("switch:tick-terms")
                if (before.tickTerms) switch.assertIsOff() else switch.assertIsOn()
                assertEquals("Submit for me left alone", before.submitForMe, kept()?.submitForMe)
            } finally {
                runBlocking { server.api.saveAutoApplySettings(server.id, before) }
            }
        }
    }
}
