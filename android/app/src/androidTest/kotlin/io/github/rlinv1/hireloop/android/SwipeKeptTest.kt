package io.github.rlinv1.hireloop.android

import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasTestTag
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.isEnabled
import androidx.compose.ui.test.junit4.createEmptyComposeRule
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import io.github.rlinv1.hireloop.core.HireLoopApi
import io.github.rlinv1.hireloop.core.MemorySessionStore
import io.github.rlinv1.hireloop.core.SavedDeck
import io.github.rlinv1.hireloop.core.SavedSwipe
import io.github.rlinv1.hireloop.core.SavedSwipes
import io.github.rlinv1.hireloop.core.Stages
import io.github.rlinv1.hireloop.core.Swipe
import io.github.rlinv1.hireloop.core.Unreachable
import kotlinx.coroutines.runBlocking
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith

/**
 * Swipes and Undo the app keeps through trouble: a server that goes away
 * after sign-in (the card comes back, Undo stays), the app closing (Undo is
 * still there at the next launch), and a swipe a killed app never sent (sent
 * at the next launch).
 */
@RunWith(AndroidJUnit4::class)
class SwipeKeptTest {
    @get:Rule
    val compose = createEmptyComposeRule()

    private val server get() = E2e.server
    private val context get() = InstrumentationRegistry.getInstrumentation().targetContext
    private val queueButton = hasContentDescription("Add to the auto-apply queue") and isEnabled()
    private val undoReady = hasText("Undo") and isEnabled()

    @Before
    fun setUp() {
        E2e.assumeServer()
        E2e.clearApp()
        server.resetSwipes()
    }

    @After
    fun tearDown() {
        if (E2e.apiUrl.isNotBlank()) server.resetSwipes()
    }

    private fun waitForStage(company: String, stage: String?) =
        compose.waitFor("$company's application to be ${stage ?: "gone"}") { server.stageOf(company) == stage }

    @Test
    fun aServerThatGoesAwayMidSessionPutsTheSwipeBackAndKeepsUndo() {
        val (first, second) = server.matchCompanies().take(2)
        Relay.toServer().use { relay ->
            E2e.launch().use {
                compose.submitSignIn(address = relay.address)
                compose.waitFor("the first card") { compose.exists(topCardIs(first)) }
                compose.onNode(queueButton).performClick()
                waitForStage(first, Stages.QUEUED)
                compose.waitFor("$second on top") { compose.exists(topCardIs(second)) }
                compose.waitFor("Undo to be ready") { compose.exists(undoReady) }

                // The server goes away after sign-in.
                relay.stop()
                compose.waitFor("the buttons to come back") { compose.exists(queueButton) }
                compose.onNode(queueButton).performClick()
                compose.waitFor("the plain reason") { compose.exists(hasText(Unreachable.MESSAGE)) }
                compose.waitFor("$second back on top") { compose.exists(topCardIs(second)) }
                assertEquals("The swipe never reached the server", null, server.stageOf(second))
                assertTrue("Undo still takes back the swipe before", compose.exists(undoReady))

                // Back again: Undo takes back the first swipe, the one the server took.
                relay.start()
                compose.onNodeWithText("Undo").performClick()
                waitForStage(first, null)
                compose.waitFor("$first back on top") { compose.exists(topCardIs(first)) }
            }
        }
    }

    @Test
    fun undoOutlivesTheAppClosing() {
        val first = server.topMatch()
        E2e.launch().use {
            compose.signIn()
            compose.waitFor("the first card") { compose.exists(topCardIs(first)) }
            compose.onNode(queueButton).performClick()
            waitForStage(first, Stages.QUEUED)
            compose.waitFor("Undo to be ready") { compose.exists(undoReady) }
        }
        E2e.launch().use {
            compose.waitFor("the signed-in tabs") { compose.exists(tab("Swipe")) }
            compose.waitFor("Undo kept from before") { compose.exists(undoReady) }
            compose.onNodeWithText("Undo").performClick()
            waitForStage(first, null)
            compose.waitFor("$first back on top") { compose.exists(topCardIs(first)) }
        }
    }

    @Test
    fun aSwipeAKilledAppNeverSentIsSentAtTheNextLaunch() {
        val card = runBlocking { server.api.matches(server.id, 20, null) }.first()
        // Signed in, with one right swipe still on its way when the system killed the app.
        val session = runBlocking {
            val store = MemorySessionStore()
            HireLoopApi(E2e.apiUrl, store).signIn(E2e.email, E2e.password)
            store.load()!!
        }
        val phone = EncryptedSessionStore(context)
        phone.save(session)
        Settings(context).serverAddress = E2e.apiUrl
        val left = SavedDeck(SavedSwipes.owner(E2e.apiUrl, server.id), unsent = listOf(SavedSwipe(card, Swipe.RIGHT)))
        phone.deck.write(HireLoopApi.JSON.encodeToString(SavedDeck.serializer(), left))

        E2e.launch().use {
            compose.waitFor("the signed-in tabs") { compose.exists(tab("Swipe")) }
            waitForStage(card.company, Stages.QUEUED)
            compose.waitFor("Undo for that swipe") { compose.exists(undoReady) }
            compose.waitFor("the deck") { compose.exists(hasTestTag("swipe-card")) }
            assertFalse("A job sent again isn't dealt again", compose.exists(topCardIs(card.company)))
        }
    }
}
