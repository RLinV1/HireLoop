package io.github.rlinv1.hireloop.core

import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.joinAll
import kotlinx.coroutines.launch
import kotlinx.coroutines.test.runCurrent
import kotlinx.coroutines.test.runTest
import java.io.IOException
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFalse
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
    /** When set, the next matches call waits for it, then reads the jobs as they are by then. */
    var matchesHold: CompletableDeferred<Unit>? = null
    val calls = mutableListOf<String>()

    private fun check() = fail?.let { throw it }

    override suspend fun matches(): List<JobCard> {
        check(); calls += "matches"
        matchesHold?.let { matchesHold = null; it.await() }
        return stages.filterValues { it == null }.keys.take(3).map(::card)
    }

    /** When set, queue calls fail with it (the server went away for writes only). */
    var queueFail: Exception? = null

    override suspend fun queue(jobId: String): ApplicationStage {
        check(); calls += "queue $jobId"
        queueFail?.let { throw it }
        hold?.let { hold = null; it.await() }
        val stage = queueAnswer ?: Stages.QUEUED.also { stages[jobId] = it }
        return ApplicationStage(jobId, stage)
    }

    override suspend fun stage(jobId: String): String? {
        check()
        return stages[jobId]
    }

    /** When set, the next dequeue call waits for it: a slow Undo. */
    var dequeueHold: CompletableDeferred<Unit>? = null

    override suspend fun dequeue(jobId: String) {
        check(); calls += "dequeue $jobId"
        dequeueHold?.let { dequeueHold = null; it.await() }
        stages[jobId] = null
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

    @Test
    fun aFailedLoadKeepsItsReasonUntilALoadWorks() = runTest {
        val source = FakeSource(listOf("a", "b"))
        source.fail = Unreachable(IOException("timeout"))
        val deck = SwipeDeck(source)
        deck.load()
        // The snackbar shows it once; the empty deck keeps it.
        deck.clearMessage()
        assertNull(deck.state.value.message)
        assertEquals(Unreachable.MESSAGE, deck.state.value.loadError)
        assertTrue(deck.state.value.needsReload)

        source.fail = ApiException(404, "Your experience bank is empty.")
        deck.load()
        assertTrue(deck.state.value.loadError!!.startsWith("Add your experience"))

        source.fail = null
        deck.load()
        assertNull(deck.state.value.loadError)
        assertEquals(listOf("a", "b"), deck.state.value.cards.map { it.id })
        assertFalse(deck.state.value.needsReload)
    }

    @Test
    fun anEmptyDeckNeedsAReloadOnlyWhenNothingIsComing() = runTest {
        assertTrue(DeckState().needsReload)
        assertTrue(DeckState(exhausted = true).needsReload)
        assertFalse(DeckState(loading = true).needsReload)
        // A swipe on its way refills the deck when it lands.
        assertFalse(DeckState(writing = 1).needsReload)
        assertFalse(DeckState(cards = listOf(card("a"))).needsReload)
    }

    @Test
    fun aLoadWhileSwipesAreOnTheirWayIsNotTheEndOfTheMatches() = runTest {
        val source = FakeSource(listOf("a", "b", "c", "d", "e", "f"))
        val deck = SwipeDeck(source, refillBelow = 3)
        deck.load()
        val slow = CompletableDeferred<Unit>()
        source.hold = slow
        // Three swipes faster than the server answers: the deck is empty, all three on their way.
        val swipes = List(3) { launch { deck.swipe(Swipe.RIGHT) } }
        runCurrent()
        assertTrue(deck.state.value.cards.isEmpty())
        assertEquals(3, deck.state.value.writing)
        assertFalse(deck.state.value.needsReload)

        // Check again: the server still lists a, b and c, all shown already.
        deck.load()
        assertTrue(deck.state.value.cards.isEmpty())
        assertFalse(deck.state.value.exhausted)

        slow.complete(Unit)
        swipes.joinAll()
        // Once they landed, the deck refilled with what the server has left.
        assertEquals(listOf("d", "e", "f"), deck.state.value.cards.map { it.id })
        assertFalse(deck.state.value.exhausted)
        assertEquals(0, deck.state.value.writing)
    }

    @Test
    fun aSecondRefillAfterTheDeckFilledDoesNotEndTheMatches() = runTest {
        val source = FakeSource(listOf("a", "b", "c", "d", "e", "f", "g", "h"))
        val deck = SwipeDeck(source, refillBelow = 3)
        deck.load()
        // a's refill waits on a slow server; b lands meanwhile and asks for one too.
        val slow = CompletableDeferred<Unit>()
        source.matchesHold = slow
        val first = launch { deck.swipe(Swipe.LEFT) }
        runCurrent()
        val second = launch { deck.swipe(Swipe.LEFT) }
        runCurrent()
        assertEquals(listOf("c"), deck.state.value.cards.map { it.id })
        slow.complete(Unit)
        first.join(); second.join()
        assertEquals(listOf("c", "d", "e"), deck.state.value.cards.map { it.id })
        // b's refill found the deck full and read nothing, so the deck isn't marked done.
        assertFalse(deck.state.value.exhausted)
        deck.swipe(Swipe.LEFT)
        assertEquals(listOf("d", "e", "f"), deck.state.value.cards.map { it.id })
    }

    @Test
    fun theLastSwipeLandingWithNothingLeftEndsTheMatches() = runTest {
        val source = FakeSource(listOf("a", "b"))
        val deck = SwipeDeck(source, refillBelow = 3)
        deck.load()
        val slow = CompletableDeferred<Unit>()
        source.hold = slow
        val swipes = List(2) { launch { deck.swipe(Swipe.RIGHT) } }
        runCurrent()
        slow.complete(Unit)
        swipes.joinAll()
        assertTrue(deck.state.value.cards.isEmpty())
        assertTrue(deck.state.value.exhausted)
        assertTrue(deck.state.value.needsReload)
    }
}

/** The deck's unsent swipes and last Undo kept on the phone (SavedSwipes), as after the app was killed. */
class SavedSwipesTest {
    private val owner = SavedSwipes.owner("https://hl.example", "me")

    private fun stored(store: MemoryDeckStore): SavedDeck? =
        store.text?.let { HireLoopApi.JSON.decodeFromString(SavedDeck.serializer(), it).copy(savedAt = 0) }

    private fun killedWith(unsent: List<SavedSwipe>, undo: SavedSwipe? = null, savedAt: Long = System.currentTimeMillis()) = MemoryDeckStore(
        HireLoopApi.JSON.encodeToString(SavedDeck.serializer(), SavedDeck(owner, unsent, undo, savedAt)),
    )

    @Test
    fun aSwipeOnItsWayIsSavedUntilItLandsThenUndoIsSaved() = runTest {
        val source = FakeSource(listOf("a", "b", "c"))
        val store = MemoryDeckStore()
        val deck = SwipeDeck(source, refillBelow = 0, saved = SavedSwipes(store, owner))
        deck.load()
        val slow = CompletableDeferred<Unit>()
        source.hold = slow
        val swipe = launch { deck.swipe(Swipe.RIGHT) }
        runCurrent()
        assertEquals(listOf(SavedSwipe(card("a"), Swipe.RIGHT)), stored(store)!!.unsent)
        slow.complete(Unit)
        swipe.join()
        assertEquals(SavedDeck(owner, undo = SavedSwipe(card("a"), Swipe.RIGHT)), stored(store))
        // Undo taken: nothing left to keep.
        deck.undo()
        assertNull(store.text)
    }

    @Test
    fun aKilledAppsUnsentSwipesAreSentInOrderBeforeTheFirstDeal() = runTest {
        val source = FakeSource(listOf("a", "b", "c", "d"))
        val store = killedWith(listOf(SavedSwipe(card("a"), Swipe.RIGHT), SavedSwipe(card("b"), Swipe.LEFT)))
        val deck = SwipeDeck(source, refillBelow = 0, saved = SavedSwipes(store, owner))
        deck.load()
        assertEquals(listOf("queue a", "pass b", "matches"), source.calls)
        assertEquals(Stages.QUEUED, source.stages["a"])
        assertEquals(Stages.SKIPPED, source.stages["b"])
        assertEquals(listOf("c", "d"), deck.state.value.cards.map { it.id })
        // Undo takes back the last of them, as if the app had never closed.
        assertEquals("b" to Swipe.LEFT, deck.state.value.undo?.let { it.first.id to it.second })
        assertEquals(SavedDeck(owner, undo = SavedSwipe(card("b"), Swipe.LEFT)), stored(store))
        assertEquals(0, deck.state.value.writing)
        assertFalse(deck.state.value.exhausted)
        assertEquals("Sent 2 swipes from before.", deck.state.value.message)
    }

    @Test
    fun aSwipeTheServerHadAlreadyTakenIsNotSentAgainOrCounted() = runTest {
        val source = FakeSource(listOf("a", "b"))
        source.stages["a"] = Stages.QUEUED
        val store = killedWith(listOf(SavedSwipe(card("a"), Swipe.RIGHT)))
        val deck = SwipeDeck(source, refillBelow = 0, saved = SavedSwipes(store, owner))
        deck.load()
        assertEquals(listOf("b"), deck.state.value.cards.map { it.id })
        assertEquals(listOf("matches"), source.calls)
        assertNull(deck.state.value.message)
        assertEquals(Stages.QUEUED, source.stages["a"])
        assertEquals("a", deck.state.value.undo?.first?.id)
    }

    @Test
    fun aJobChangedOnTheWebsiteSinceTheKillIsLeftAsItIs() = runTest {
        val source = FakeSource(listOf("a", "b", "c"))
        source.stages["a"] = Stages.SAVED
        source.stages["b"] = Stages.APPLIED
        val store = killedWith(listOf(SavedSwipe(card("b"), Swipe.RIGHT), SavedSwipe(card("a"), Swipe.LEFT)))
        val deck = SwipeDeck(source, refillBelow = 0, saved = SavedSwipes(store, owner))
        deck.load()
        assertEquals(listOf("matches"), source.calls)
        assertEquals(Stages.SAVED, source.stages["a"])
        assertEquals(Stages.APPLIED, source.stages["b"])
        assertNull(deck.state.value.undo)
        assertEquals("You saved Role a at Co a.", deck.state.value.message)
        assertNull(store.text)
    }

    @Test
    fun theLastUndoComesBackAfterAKill() = runTest {
        val source = FakeSource(listOf("a", "b", "c"))
        source.stages["a"] = Stages.QUEUED
        val store = killedWith(emptyList(), undo = SavedSwipe(card("a"), Swipe.RIGHT))
        val deck = SwipeDeck(source, refillBelow = 0, saved = SavedSwipes(store, owner))
        deck.load()
        assertEquals("a", deck.state.value.undo?.first?.id)
        assertNull(deck.state.value.message)
        deck.undo()
        assertNull(source.stages["a"])
        assertEquals("a", deck.state.value.cards.first().id)
        assertNull(store.text)
    }

    @Test
    fun aJobUndoneAfterAKillIsNotDealtTwice() = runTest {
        // Fault (2026-12-31 audit): the saved Undo's job was not marked seen,
        // so a refill while Undo was landing dealt it again beside itself.
        val source = FakeSource(listOf("a", "b"))
        source.stages["a"] = Stages.QUEUED
        val store = killedWith(emptyList(), undo = SavedSwipe(card("a"), Swipe.RIGHT))
        val deck = SwipeDeck(source, refillBelow = 3, saved = SavedSwipes(store, owner))
        deck.load()
        val slow = CompletableDeferred<Unit>()
        source.dequeueHold = slow

        val undo = launch { deck.undo() }
        runCurrent()
        // The next card is swiped before Undo lands; its refill reads after it.
        val swipe = launch { deck.swipe(Swipe.RIGHT) }
        runCurrent()
        slow.complete(Unit)
        joinAll(undo, swipe)

        val ids = deck.state.value.cards.map { it.id }
        assertEquals(listOf("a"), ids)
    }

    @Test
    fun undoingASwipeFromBeforeTheKillNeverCountsBelowZero() = runTest {
        val source = FakeSource(listOf("a", "b"))
        source.stages["a"] = Stages.QUEUED
        val store = killedWith(emptyList(), undo = SavedSwipe(card("a"), Swipe.RIGHT))
        val deck = SwipeDeck(source, refillBelow = 0, saved = SavedSwipes(store, owner))
        deck.load()
        assertEquals(0, deck.state.value.queuedCount)
        deck.undo()
        assertEquals(0, deck.state.value.queuedCount)
        // A swipe after it counts from zero again.
        deck.swipe(Swipe.RIGHT)
        assertEquals(1, deck.state.value.queuedCount)
    }

    @Test
    fun anUndoSavedOverADayAgoIsDroppedAndItsUnsentSwipesAreKept() = runTest {
        val day = 24 * 60 * 60 * 1000L
        val undo = SavedSwipe(card("a"), Swipe.RIGHT)
        val unsent = listOf(SavedSwipe(card("b"), Swipe.LEFT))
        fun readAt(now: Long) = SavedSwipes(killedWith(unsent, undo, savedAt = 1_000), owner) { now }.read()!!
        assertEquals(undo, readAt(1_000 + day).undo)
        assertNull(readAt(1_001 + day).undo)
        assertEquals(unsent, readAt(1_001 + day).unsent)
        val older = MemoryDeckStore(HireLoopApi.JSON.encodeToString(SavedDeck.serializer(), SavedDeck(owner, unsent, undo)))
        assertNull(SavedSwipes(older, owner).read()!!.undo)
    }

    @Test
    fun aSwipeThatStillCantBeSentComesBackOnTopOnce() = runTest {
        val source = FakeSource(listOf("a", "b", "c"))
        source.queueFail = Unreachable(IOException("refused"))
        val store = killedWith(listOf(SavedSwipe(card("a"), Swipe.RIGHT)))
        val deck = SwipeDeck(source, refillBelow = 0, saved = SavedSwipes(store, owner))
        deck.load()
        // Back on top with the reason, and not dealt a second time beside itself.
        assertEquals(listOf("a", "b", "c"), deck.state.value.cards.map { it.id })
        assertEquals(Unreachable.MESSAGE, deck.state.value.message)
        assertNull(store.text)
    }

    @Test
    fun anotherAccountsSavedSwipesAreDroppedUnsent() = runTest {
        val source = FakeSource(listOf("a", "b"))
        val store = killedWith(listOf(SavedSwipe(card("a"), Swipe.RIGHT)), undo = SavedSwipe(card("b"), Swipe.LEFT))
        val deck = SwipeDeck(source, refillBelow = 0, saved = SavedSwipes(store, SavedSwipes.owner("https://hl.example", "someone-else")))
        deck.load()
        assertEquals(listOf("matches"), source.calls)
        assertNull(deck.state.value.undo)
        assertNull(store.text)
    }

    @Test
    fun aSavedDeckThePhoneCantReadIsDropped() = runTest {
        val source = FakeSource(listOf("a"))
        val store = MemoryDeckStore("{not json")
        val deck = SwipeDeck(source, refillBelow = 0, saved = SavedSwipes(store, owner))
        deck.load()
        assertEquals(listOf("matches"), source.calls)
        assertNull(store.text)
    }

    @Test
    fun aSwipeStillWaitingItsTurnWhenTheAppClosesStaysSaved() = runTest {
        val source = FakeSource(listOf("a", "b", "c"))
        val store = MemoryDeckStore()
        val deck = SwipeDeck(source, refillBelow = 0, saved = SavedSwipes(store, owner))
        deck.load()
        val slow = CompletableDeferred<Unit>()
        source.hold = slow
        val first = launch { deck.swipe(Swipe.RIGHT) }
        runCurrent()
        val second = launch { deck.swipe(Swipe.LEFT) }
        runCurrent()
        // The app closes: the second swipe never left the phone.
        second.cancel()
        second.join()
        slow.complete(Unit)
        first.join()
        assertEquals(listOf(SavedSwipe(card("b"), Swipe.LEFT)), stored(store)!!.unsent)
        assertEquals(0, deck.state.value.writing)
        assertFalse("pass b" in source.calls)

        // The next launch sends it.
        val again = SwipeDeck(source, refillBelow = 0, saved = SavedSwipes(store, owner))
        again.load()
        assertEquals(Stages.SKIPPED, source.stages["b"])
        assertEquals(SavedDeck(owner, undo = SavedSwipe(card("b"), Swipe.LEFT)), stored(store))
    }

    @Test
    fun signingOutClearsTheSavedSwipesAndALateLandingCantSaveThemAgain() = runTest {
        val source = FakeSource(listOf("a", "b"))
        val store = MemoryDeckStore()
        val saved = SavedSwipes(store, owner)
        val deck = SwipeDeck(source, refillBelow = 0, saved = saved)
        deck.load()
        val slow = CompletableDeferred<Unit>()
        source.hold = slow
        val swipe = launch { deck.swipe(Swipe.RIGHT) }
        runCurrent()
        assertTrue(store.text != null)
        saved.retire()
        assertNull(store.text)
        slow.complete(Unit)
        swipe.join()
        assertNull(store.text)
    }
}
