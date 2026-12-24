package io.github.rlinv1.hireloop.core

import kotlinx.coroutines.launch
import kotlinx.coroutines.test.runCurrent
import kotlinx.coroutines.test.runTest
import java.io.IOException
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertNull
import kotlin.test.assertTrue

private fun card(id: String) = JobCard(id = id, title = "Role $id", company = "Co $id")

/** A server: the matches are every job with no application yet, best first. */
private class FakeSource(jobs: List<String>) : DeckSource {
    val stages = linkedMapOf<String, String?>().apply { jobs.forEach { put(it, null) } }
    var fail: Exception? = null
    var queueAnswer: String? = null
    /** When set, the next queue call waits for it: a slow server. */
    var hold: kotlinx.coroutines.CompletableDeferred<Unit>? = null
    val calls = mutableListOf<String>()

    private fun check() = fail?.let { throw it }

    override suspend fun matches(): List<JobCard> {
        check(); calls += "matches"
        return stages.filterValues { it == null }.keys.take(3).map(::card)
    }

    override suspend fun queue(jobId: String): ApplicationStage {
        check(); calls += "queue $jobId"
        hold?.let { hold = null; it.await() }
        val stage = queueAnswer ?: Stages.QUEUED.also { stages[jobId] = it }
        return ApplicationStage(jobId, stage)
    }

    override suspend fun dequeue(jobId: String) {
        check(); calls += "dequeue $jobId"; stages[jobId] = null
    }

    override suspend fun pass(jobId: String): ApplicationStage {
        check(); calls += "pass $jobId"; stages[jobId] = Stages.SKIPPED
        return ApplicationStage(jobId, Stages.SKIPPED)
    }

    override suspend fun unpass(jobId: String) {
        check(); calls += "unpass $jobId"; stages[jobId] = null
    }
}

class SwipeDeckTest {
    @Test
    fun rightQueuesLeftSkipsAndTheDeckRefills() = runTest {
        val source = FakeSource(listOf("a", "b", "c", "d", "e"))
        val deck = SwipeDeck(source, refillBelow = 3)
        deck.load()
        assertEquals(listOf("a", "b", "c"), deck.state.value.cards.map { it.id })

        deck.swipe(Swipe.RIGHT)
        // Two left: below three, so the next match came in.
        assertEquals(listOf("b", "c", "d"), deck.state.value.cards.map { it.id })
        deck.swipe(Swipe.LEFT)
        assertEquals(listOf("c", "d", "e"), deck.state.value.cards.map { it.id })
        assertEquals(Stages.QUEUED, source.stages["a"])
        assertEquals(Stages.SKIPPED, source.stages["b"])
        assertEquals(1, deck.state.value.queuedCount)
    }

    @Test
    fun undoTakesBackTheLastSwipe() = runTest {
        val source = FakeSource(listOf("a", "b", "c", "d"))
        val deck = SwipeDeck(source, refillBelow = 0)
        deck.load()
        deck.swipe(Swipe.RIGHT)
        deck.undo()
        assertEquals("a", deck.state.value.cards.first().id)
        assertNull(source.stages["a"])
        assertEquals(0, deck.state.value.queuedCount)
        assertNull(deck.state.value.undo)

        deck.swipe(Swipe.LEFT)
        deck.undo()
        assertEquals("a", deck.state.value.cards.first().id)
        assertTrue("unpass a" in source.calls)
    }

    @Test
    fun anUnreachableServerPutsTheCardBack() = runTest {
        val source = FakeSource(listOf("a", "b", "c"))
        val deck = SwipeDeck(source, refillBelow = 0)
        deck.load()
        source.fail = IOException("down")
        deck.swipe(Swipe.RIGHT)
        assertEquals(listOf("a", "b", "c"), deck.state.value.cards.map { it.id })
        assertTrue(deck.state.value.message!!.startsWith("Couldn't reach"))
        assertNull(deck.state.value.undo)
    }

    @Test
    fun aDeckThatCantLoadSaysSoWithoutPromisingPullToRefresh() = runTest {
        val source = FakeSource(listOf("a"))
        source.fail = Unreachable(java.io.IOException("timeout"))
        val deck = SwipeDeck(source)
        deck.load()
        assertEquals(Unreachable.MESSAGE, deck.state.value.message)
        assertTrue(deck.state.value.cards.isEmpty())
    }

    @Test
    fun fastSwipesReachTheServerInOrderAndUndoTakesBackTheLast() = runTest {
        val source = FakeSource(listOf("a", "b", "c"))
        val deck = SwipeDeck(source, refillBelow = 0)
        deck.load()
        val slow = kotlinx.coroutines.CompletableDeferred<Unit>()
        source.hold = slow

        val first = launch { deck.swipe(Swipe.RIGHT) }
        runCurrent()
        val second = launch { deck.swipe(Swipe.LEFT) }
        val undo = launch { deck.undo() }
        runCurrent()
        // Both cards left at once, but the second write waits for the first.
        assertEquals(listOf("c"), deck.state.value.cards.map { it.id })
        assertEquals(listOf("matches", "queue a"), source.calls)

        slow.complete(Unit)
        first.join(); second.join(); undo.join()
        // In order, and Undo took back the left swipe on b, the last one.
        assertEquals(listOf("matches", "queue a", "pass b", "unpass b"), source.calls)
        assertEquals(listOf("b", "c"), deck.state.value.cards.map { it.id })
        assertEquals(Stages.QUEUED, source.stages["a"])
        assertNull(source.stages["b"])
    }

    @Test
    fun anUndoThatCantReachTheServerCanBeTriedAgain() = runTest {
        val source = FakeSource(listOf("a", "b", "c"))
        val deck = SwipeDeck(source, refillBelow = 0)
        deck.load()
        deck.swipe(Swipe.RIGHT)
        source.fail = Unreachable(IOException("Failed to connect to /10.0.2.2:8000"))
        deck.undo()
        // Nothing changed at the server, so Undo is still there, with a plain sentence.
        assertEquals("a", deck.state.value.undo?.first?.id)
        assertEquals(Unreachable.MESSAGE, deck.state.value.message)
        assertEquals(listOf("b", "c"), deck.state.value.cards.map { it.id })

        source.fail = null
        deck.undo()
        assertEquals("a", deck.state.value.cards.first().id)
        assertNull(source.stages["a"])
    }

    @Test
    fun anUndoTheServerRefusesIsDropped() = runTest {
        val source = FakeSource(listOf("a", "b", "c"))
        val deck = SwipeDeck(source, refillBelow = 0)
        deck.load()
        deck.swipe(Swipe.RIGHT)
        source.fail = ApiException(409, "The extension already started this application.")
        deck.undo()
        assertNull(deck.state.value.undo)
        assertEquals("The extension already started this application.", deck.state.value.message)
    }

    @Test
    fun aJobAutoApplyCantTakeLeavesWithTheServersReason() = runTest {
        val source = FakeSource(listOf("a", "b", "c"))
        val deck = SwipeDeck(source, refillBelow = 0)
        deck.load()
        source.fail = ApiException(404, "That job isn't open any more.")
        deck.swipe(Swipe.RIGHT)
        assertEquals(listOf("b", "c"), deck.state.value.cards.map { it.id })
        assertEquals("That job isn't open any more.", deck.state.value.message)
    }

    @Test
    fun aJobInProgressIsNotCalledApplied() = runTest {
        val source = FakeSource(listOf("a", "b"))
        source.queueAnswer = Stages.IN_PROGRESS
        val deck = SwipeDeck(source, refillBelow = 0)
        deck.load()
        deck.swipe(Swipe.RIGHT)
        assertEquals("You started applying to Role a at Co a.", deck.state.value.message)
    }

    @Test
    fun aJobAlreadyAppliedToCantBeUndone() = runTest {
        val source = FakeSource(listOf("a", "b"))
        source.queueAnswer = Stages.APPLIED
        val deck = SwipeDeck(source, refillBelow = 0)
        deck.load()
        deck.swipe(Swipe.RIGHT)
        assertNull(deck.state.value.undo)
        assertEquals(0, deck.state.value.queuedCount)
        assertEquals("You already applied to Role a at Co a.", deck.state.value.message)
    }

    @Test
    fun noMoreMatchesMeansExhaustedAndARefillNeverDealsACardTwice() = runTest {
        val source = FakeSource(listOf("a"))
        val deck = SwipeDeck(source, refillBelow = 3)
        deck.load()
        deck.swipe(Swipe.LEFT)
        assertTrue(deck.state.value.cards.isEmpty())
        assertTrue(deck.state.value.exhausted)
        source.unpass("a")
        deck.load()
        // Seen this session already.
        assertTrue(deck.state.value.cards.isEmpty())
    }

    @Test
    fun anEmptyExperienceBankSaysWhatToDo() = runTest {
        val source = FakeSource(emptyList())
        source.fail = ApiException(404, "Your experience bank is empty.")
        val deck = SwipeDeck(source)
        deck.load()
        assertTrue(deck.state.value.message!!.startsWith("Add your experience"))
    }

    @Test
    fun restartDealsANewDeckFromTheTop() = runTest {
        val source = FakeSource(listOf("a", "b", "c", "d"))
        val deck = SwipeDeck(source, refillBelow = 1)
        deck.load()
        deck.swipe(Swipe.LEFT)
        assertEquals(listOf("b", "c"), deck.state.value.cards.map { it.id })
        deck.restart()
        // b and c were shown, not swiped: a new deck deals them again; a stays skipped.
        assertEquals(listOf("b", "c", "d"), deck.state.value.cards.map { it.id })
    }

    @Test
    fun restartWaitsForASwipeStillOnItsWay() = runTest {
        val source = FakeSource(listOf("a", "b", "c", "d"))
        val deck = SwipeDeck(source, refillBelow = 0)
        deck.load()
        val slow = kotlinx.coroutines.CompletableDeferred<Unit>()
        source.hold = slow

        val swipe = launch { deck.swipe(Swipe.RIGHT) }
        runCurrent()
        val restart = launch { deck.restart() }
        runCurrent()
        // a is still a match at the server until its write lands: no new deck yet.
        assertEquals(listOf("matches", "queue a"), source.calls)

        slow.complete(Unit)
        swipe.join(); restart.join()
        assertEquals(listOf("b", "c", "d"), deck.state.value.cards.map { it.id })
        assertEquals("a", deck.state.value.undo?.first?.id)
    }

    @Test
    fun aSwipeThatFailsKeepsUndoForTheSwipeBefore() = runTest {
        val source = FakeSource(listOf("a", "b", "c"))
        val deck = SwipeDeck(source, refillBelow = 0)
        deck.load()
        deck.swipe(Swipe.RIGHT)
        source.fail = IOException("down")
        deck.swipe(Swipe.LEFT)
        // b came back on top, drawn afresh, and Undo still offers the right swipe on a.
        assertEquals(listOf("b", "c"), deck.state.value.cards.map { it.id })
        assertEquals(1, deck.state.value.returns)
        assertEquals("a" to Swipe.RIGHT, deck.state.value.undo?.let { it.first.id to it.second })

        source.fail = null
        deck.undo()
        assertEquals(listOf("a", "b", "c"), deck.state.value.cards.map { it.id })
        assertEquals(2, deck.state.value.returns)
        assertNull(source.stages["a"])
        assertEquals(0, deck.state.value.queuedCount)
    }

    @Test
    fun aSwipeThatChangesNothingKeepsUndoForTheSwipeBefore() = runTest {
        val source = FakeSource(listOf("a", "b", "c"))
        val deck = SwipeDeck(source, refillBelow = 0)
        deck.load()
        deck.swipe(Swipe.LEFT)
        source.queueAnswer = Stages.APPLIED
        deck.swipe(Swipe.RIGHT)
        assertEquals("You already applied to Role b at Co b.", deck.state.value.message)
        assertEquals("a" to Swipe.LEFT, deck.state.value.undo?.let { it.first.id to it.second })
    }

    @Test
    fun aSwipeUndoneIsNotOfferedAgainWhenTheNextSwipeFails() = runTest {
        val source = FakeSource(listOf("a", "b", "c"))
        val deck = SwipeDeck(source, refillBelow = 0)
        deck.load()
        deck.swipe(Swipe.RIGHT)
        deck.undo()
        source.fail = IOException("down")
        deck.swipe(Swipe.RIGHT)
        assertEquals(listOf("a", "b", "c"), deck.state.value.cards.map { it.id })
        assertNull(deck.state.value.undo)
    }
}

class DatePostedTest {
    @Test
    fun onlyTheJobsPagesChoicesAreKept() {
        assertEquals(listOf(1, 3, 7, 14), DatePosted.OPTIONS.map { it.first })
        assertEquals(7, DatePosted.valid(7))
        assertNull(DatePosted.valid(30))
        assertNull(DatePosted.valid(null))
    }
}
