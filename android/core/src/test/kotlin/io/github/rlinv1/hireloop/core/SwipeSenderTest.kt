package io.github.rlinv1.hireloop.core

import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.awaitCancellation
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.test.currentTime
import kotlinx.coroutines.test.runCurrent
import kotlinx.coroutines.test.runTest
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue

class SwipeSenderTest {
    @Test
    fun aSwipeStillOnItsWayLandsBeforeTheNextDeckOpens() = runTest {
        val sender = SwipeSender(CoroutineScope(coroutineContext))
        val done = mutableListOf<String>()
        sender.launch {
            delay(1_000)
            done += "a"
        }
        sender.launch {
            delay(2_000)
            done += "b"
        }
        sender.settle()
        assertEquals(listOf("a", "b"), done)
        assertEquals(2_000, currentTime)
    }

    @Test
    fun aSwipeTheServerNeverAnswersIsGivenUpSoTheAppOpens() = runTest {
        val sender = SwipeSender(CoroutineScope(coroutineContext))
        var stopped = false
        sender.launch {
            try {
                awaitCancellation()
            } finally {
                stopped = true
            }
        }
        runCurrent()
        sender.settle()
        assertTrue(stopped)
        assertEquals(5_000, currentTime)
    }

    @Test
    fun nothingOnItsWayWaitsForNothing() = runTest {
        val sender = SwipeSender(CoroutineScope(coroutineContext))
        sender.launch {}
        runCurrent()
        sender.settle()
        assertEquals(0, currentTime)
    }

    @Test
    fun aSwipeOutlivesTheScreenThatMadeIt() = runTest {
        val sender = SwipeSender(CoroutineScope(coroutineContext))
        val answer = CompletableDeferred<Unit>()
        var landed = false
        val screen = launch {
            sender.launch {
                answer.await()
                landed = true
            }
            awaitCancellation()
        }
        runCurrent()
        screen.cancel()
        answer.complete(Unit)
        sender.settle()
        assertTrue(landed)
    }
}
