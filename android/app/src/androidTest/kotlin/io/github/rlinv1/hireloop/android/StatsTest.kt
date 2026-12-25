package io.github.rlinv1.hireloop.android

import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.hasAnyDescendant
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasTestTag
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.isEnabled
import androidx.compose.ui.test.junit4.createEmptyComposeRule
import androidx.compose.ui.test.performClick
import androidx.test.ext.junit.runners.AndroidJUnit4
import io.github.rlinv1.hireloop.core.Stages
import org.junit.After
import org.junit.Before
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith

/**
 * The Auto Apply tab's statistics against the seeded history (android/e2e/seed.py: one
 * application applied, one interviewing, one rejected, all today), and its
 * queue count after a right swipe.
 */
@RunWith(AndroidJUnit4::class)
class StatsTest {
    @get:Rule
    val compose = createEmptyComposeRule()

    @Before
    fun setUp() {
        E2e.assumeServer()
        E2e.clearApp()
        E2e.server.resetSwipes()
    }

    @After
    fun tearDown() {
        if (E2e.apiUrl.isNotBlank()) E2e.server.resetSwipes()
    }

    private fun tile(label: String, value: String): SemanticsMatcher =
        hasTestTag("tile:$label") and hasAnyDescendant(hasText(value))

    private fun stage(label: String, count: Int): SemanticsMatcher =
        hasTestTag("stage:$label") and hasAnyDescendant(hasText(count.toString()))

    private fun shows(what: String, matcher: SemanticsMatcher) =
        compose.waitFor(what) { compose.exists(matcher, unmerged = true) }

    @Test
    fun showsTheSeededHistoryAndTheQueueAfterASwipe() {
        E2e.launch().use {
            compose.signIn()
            compose.onNode(tab("Auto Apply")).performClick()

            shows("Applied 3", tile("Applied", "3"))
            shows("3 in the last 7 days", tile("Applied", "3 in the last 7 days"))
            shows("an empty queue", tile("In the queue", "0"))
            // Interviewing and rejected heard back: 2 of 3. Only interviewing reached an interview: 1 of 3.
            shows("Heard back 67%", tile("Heard back", "67%"))
            shows("Interview rate 33%", tile("Interview rate", "33%"))
            shows("1 interviewing", stage("Interviewing", 1))
            shows("1 rejected", stage("Rejected", 1))
            shows("no offers", stage("Offers", 0))
            shows("no skips", stage("Skipped", 0))
            shows("none in progress", stage("In progress", 0))

            compose.onNode(tab("Swipe")).performClick()
            val first = E2e.server.topMatch()
            compose.waitFor("the first card") { compose.exists(topCardIs(first)) }
            compose.onNode(hasContentDescription("Add to the auto-apply queue") and isEnabled()).performClick()
            compose.waitFor("$first to be queued") { E2e.server.stageOf(first) == Stages.QUEUED }

            compose.onNode(tab("Auto Apply")).performClick()
            shows("one job in the queue", tile("In the queue", "1"))
            shows("Applied still 3", tile("Applied", "3"))
        }
    }
}
