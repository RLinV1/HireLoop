package io.github.rlinv1.hireloop.android

import androidx.compose.ui.test.hasAnyDescendant
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasTestTag
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.isEnabled
import androidx.compose.ui.test.junit4.createEmptyComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.swipeLeft
import androidx.compose.ui.test.swipeRight
import androidx.compose.ui.semantics.SemanticsActions
import androidx.test.platform.app.InstrumentationRegistry
import androidx.test.ext.junit.runners.AndroidJUnit4
import io.github.rlinv1.hireloop.core.DeckFilters
import io.github.rlinv1.hireloop.core.FilterChoices
import io.github.rlinv1.hireloop.core.Stages
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith

/**
 * The Swipe tab, the main screen, against the test server: the best match first, a right and
 * a left swipe (dragged and pressed) reaching the server, Undo taking each
 * back, and Date Posted narrowing the deck.
 */
@RunWith(AndroidJUnit4::class)
class SwipeTest {
    @get:Rule
    val compose = createEmptyComposeRule()

    private val server get() = E2e.server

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

    @Test
    fun swipeIsTheMainScreenWithFourTabsUnderIt() {
        E2e.launch().use {
            compose.signIn()
            // Straight to the deck, with no tab pressed.
            compose.waitFor("the first card on the main screen") { compose.exists(topCardIs(server.topMatch())) }
            for (label in listOf("Swipe", "Auto Apply", "Documents", "Profile")) {
                assertTrue("the $label tab", compose.exists(tab(label)))
            }
        }
    }

    private fun openSwipeTab() {
        compose.signIn()
        compose.onNode(tab("Swipe")).performClick()
        compose.waitFor("the first card") { compose.exists(topCardIs(server.topMatch())) }
    }

    private fun waitForStage(company: String, stage: String?) =
        compose.waitFor("$company's application to be ${stage ?: "gone"}") { server.stageOf(company) == stage }

    @Test
    fun dragRightQueuesTheJobAndUndoTakesItBack() {
        E2e.launch().use {
            openSwipeTab()
            val first = server.topMatch()
            val second = server.matchCompanies()[1]
            compose.onNodeWithTag("swipe-card").performTouchInput { swipeRight() }
            waitForStage(first, Stages.QUEUED)
            compose.waitFor("the next card") { compose.exists(topCardIs(second)) }
            compose.waitFor("the queued count") { compose.exists(hasText("1 queued")) }

            compose.waitFor("Undo to be ready") { compose.exists(hasText("Undo") and isEnabled()) }
            compose.onNodeWithText("Undo").performClick()
            waitForStage(first, null)
            compose.waitFor("$first back on top") { compose.exists(topCardIs(first)) }
        }
    }

    @Test
    fun twoFastSwipesBothReachTheServerAndUndoTakesBackTheSecond() {
        E2e.launch().use {
            openSwipeTab()
            val (first, second, third) = server.matchCompanies().take(3)
            // The second drag starts as soon as the next card is on top, before the first write may be done.
            compose.onNodeWithTag("swipe-card").performTouchInput { swipeRight() }
            compose.waitFor("the second card") { compose.exists(topCardIs(second)) }
            compose.onNodeWithTag("swipe-card").performTouchInput { swipeLeft() }
            compose.waitFor("the third card") { compose.exists(topCardIs(third)) }
            waitForStage(first, Stages.QUEUED)
            waitForStage(second, Stages.SKIPPED)

            compose.waitFor("Undo to be ready") { compose.exists(hasText("Undo") and isEnabled()) }
            compose.onNodeWithText("Undo").performClick()
            waitForStage(second, null)
            compose.waitFor("$second back on top") { compose.exists(topCardIs(second)) }
            assertEquals(Stages.QUEUED, server.stageOf(first))
        }
    }

    @Test
    fun dragLeftSkipsTheJobAndUndoTakesItBack() {
        E2e.launch().use {
            openSwipeTab()
            val first = server.topMatch()
            compose.onNodeWithTag("swipe-card").performTouchInput { swipeLeft() }
            waitForStage(first, Stages.SKIPPED)
            compose.waitFor("$first off the deck") { !compose.exists(topCardIs(first)) }
            assertTrue("A skipped job left the matches", first !in server.matchCompanies())

            compose.waitFor("Undo to be ready") { compose.exists(hasText("Undo") and isEnabled()) }
            compose.onNodeWithText("Undo").performClick()
            waitForStage(first, null)
            compose.waitFor("$first back on top") { compose.exists(topCardIs(first)) }
        }
    }

    /** One of the top card's TalkBack actions (SwipeScreen's customActions), by its label. */
    private fun cardAction(label: String): () -> Boolean =
        compose.onNodeWithTag("swipe-card").fetchSemanticsNode().config[SemanticsActions.CustomActions]
            .first { it.label == label }.action

    private fun onMain(block: () -> Unit) = InstrumentationRegistry.getInstrumentation().runOnMainSync { block() }

    @Test
    fun talkBacksActionsQueueAndSkipTheTopCard() {
        E2e.launch().use {
            openSwipeTab()
            val (first, second) = server.matchCompanies().take(2)
            val queue = cardAction("Add to the auto-apply queue")
            onMain { queue() }
            waitForStage(first, Stages.QUEUED)
            compose.waitFor("$second on top") { compose.exists(topCardIs(second)) }

            val skip = cardAction("Skip this job")
            onMain { skip() }
            waitForStage(second, Stages.SKIPPED)
            compose.waitFor("$second off the deck") { !compose.exists(topCardIs(second)) }
        }
    }

    @Test
    fun twoAsksAtOnceSwipeOnlyTheTopCard() {
        E2e.launch().use {
            openSwipeTab()
            val (first, second) = server.matchCompanies().take(2)
            val queue = cardAction("Add to the auto-apply queue")
            val skip = cardAction("Skip this job")
            // Both before the card has moved: it flies out once, the way it was asked first.
            onMain {
                queue()
                skip()
            }
            waitForStage(first, Stages.QUEUED)
            compose.waitFor("$second on top") { compose.exists(topCardIs(second)) }
            compose.waitForIdle()
            Thread.sleep(1_000)
            assertEquals("The card under it was left alone", null, server.stageOf(second))
            assertTrue(compose.exists(topCardIs(second)))
        }
    }

    @Test
    fun buttonsQueueAndSkip() {
        E2e.launch().use {
            openSwipeTab()
            val (first, second) = server.matchCompanies().take(2)
            compose.onNode(hasContentDescription("Add to the auto-apply queue") and isEnabled()).performClick()
            waitForStage(first, Stages.QUEUED)
            compose.waitFor("$second on top") { compose.exists(topCardIs(second)) }

            compose.waitFor("the buttons to come back") { compose.exists(hasContentDescription("Skip this job") and isEnabled()) }
            compose.onNode(hasContentDescription("Skip this job")).performClick()
            waitForStage(second, Stages.SKIPPED)
            compose.waitFor("$second off the deck") { !compose.exists(topCardIs(second)) }
        }
    }

    @Test
    fun pastThreeDaysDealsOnlyTheNewestPostingsThenSaysTheDeckIsDone() {
        E2e.launch().use {
            openSwipeTab()
            compose.onNodeWithText("Past 3 Days").performClick()
            val recent = server.matchCompanies(postedWithin = 3)
            assertEquals("The seeded postings from the last 3 days", Seed.FRESH.toSet(), recent.toSet())
            compose.waitFor("the Past 3 Days deck") { compose.exists(topCardIs(recent.first())) }

            val seen = mutableListOf<String>()
            while (!compose.exists(hasText("No more matches with these filters."))) {
                val top = recent.firstOrNull { compose.exists(topCardIs(it)) }
                    ?: throw AssertionError("The top card is none of $recent (seen so far: $seen)")
                seen += top
                compose.waitFor("the skip button") { compose.exists(hasContentDescription("Skip this job") and isEnabled()) }
                compose.onNode(hasContentDescription("Skip this job")).performClick()
                waitForStage(top, Stages.SKIPPED)
                compose.waitFor("$top to leave, or the end of the deck") {
                    !compose.exists(topCardIs(top)) || compose.exists(hasText("No more matches with these filters."))
                }
                assertTrue("Dealt more cards than Past 3 Days has: $seen", seen.size <= recent.size)
            }
            assertEquals("Every Past 3 Days posting, best first", recent, seen)
        }
    }

    @Test
    fun filtersNarrowTheDeckAndAreKept() {
        // Every seeded posting is on-site and full time.
        assertTrue(server.matchCompanies(filters = DeckFilters(mapOf("work_style" to setOf("remote")))).isEmpty())
        E2e.launch().use {
            openSwipeTab()
            compose.onNodeWithTag("deck-filters").performClick()
            compose.onNodeWithText("Remote").performScrollTo().performClick()
            compose.onNodeWithText("Show matches").performClick()
            compose.waitFor("the deck to empty") { compose.exists(hasText("No more matches with these filters.")) }
            compose.waitFor("the chip to count one filter") { compose.exists(hasText("Filters · 1")) }
        }
        // Kept across a relaunch, and Clear all deals the whole deck again.
        E2e.launch().use {
            compose.waitFor("the signed-in tabs") { compose.exists(tab("Swipe")) }
            compose.onNode(tab("Swipe")).performClick()
            compose.waitFor("the saved filter") { compose.exists(hasText("Filters · 1")) }
            compose.waitFor("the empty deck") { compose.exists(hasText("No more matches with these filters.")) }
            compose.onNodeWithTag("deck-filters").performClick()
            compose.onNodeWithText("Clear all").performClick()
            compose.waitFor("the first card again") { compose.exists(topCardIs(server.topMatch())) }
            compose.waitFor("the chip with no count") { compose.exists(hasText("Filters")) && !compose.exists(hasText("Filters · 1")) }
        }
        // On-site and full time match every seeded posting: the same deck as no filters.
        assertEquals(
            server.matchCompanies(),
            server.matchCompanies(filters = DeckFilters(mapOf("work_style" to setOf("onsite"), "job_type" to setOf("full_time")))),
        )
    }

    @Test
    fun locationFromTheServersListNarrowsTheDeck() {
        // The seeded postings are all in New York; the server lists the places it has jobs in.
        val places = FilterChoices.places(kotlinx.coroutines.runBlocking { server.api.locations() })
        val (code, label) = places.first { it.value.startsWith("US-") }
        val there = server.matchCompanies(filters = DeckFilters(mapOf("location" to setOf(code))))
        assertTrue("Seeded matches in $label", there.isNotEmpty())
        E2e.launch().use {
            openSwipeTab()
            compose.onNodeWithTag("deck-filters").performClick()
            compose.waitFor("the $label chip") { compose.exists(hasText(label)) }
            compose.onNodeWithText(label).performScrollTo().performClick()
            compose.onNodeWithText("Show matches").performClick()
            compose.waitFor("the chip to count one filter") { compose.exists(hasText("Filters · 1")) }
            compose.waitFor("the best match in $label") { compose.exists(topCardIs(there.first())) }
        }
    }

    @Test
    fun aYearlyMinimumPayLeavesNoSeededPosting() {
        // No seeded posting lists its pay, and a pay filter keeps only those that do.
        assertTrue(server.matchCompanies(filters = DeckFilters(mapOf("min_pay" to setOf("80000"), "pay_per" to setOf("year")))).isEmpty())
        E2e.launch().use {
            openSwipeTab()
            compose.onNodeWithTag("deck-filters").performClick()
            compose.onNodeWithText("Yearly").performScrollTo().performClick()
            compose.onNodeWithText("$80k+/yr").performScrollTo().performClick()
            compose.onNodeWithText("Show matches").performClick()
            compose.waitFor("the deck to empty") { compose.exists(hasText("No more matches with these filters.")) }
            compose.waitFor("the chip to count one filter") { compose.exists(hasText("Filters · 1")) }
        }
    }

    @Test
    fun theTopCardShowsItsCompanysLogoFromTheServer() {
        // seed.py gives every seeded company a website and keeps its icon in the stack.
        val top = server.topMatch()
        assertTrue("The server has a logo for $top", kotlinx.coroutines.runBlocking {
            server.api.logo(server.api.matches(server.id, 20, null).first().companyDomain)
        } != null)
        E2e.launch().use {
            openSwipeTab()
            compose.waitFor("$top's logo on the top card") {
                compose.exists(hasTestTag("swipe-card") and hasAnyDescendant(hasContentDescription("$top logo")))
            }
        }
    }
}

/** The companies android/e2e/seed.py posts. Keep both in step. */
object Seed {
    val FRESH = listOf("Acmeworks", "Brightwave", "Cobaltix", "Driftline", "Emberly", "Fernbrook")
    val OLDER = listOf("Glacierio", "Harborlight")
}
