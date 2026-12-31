package io.github.rlinv1.hireloop.core

import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Job
import kotlinx.coroutines.cancelAndJoin
import kotlinx.coroutines.joinAll
import kotlinx.coroutines.launch
import kotlinx.coroutines.withTimeoutOrNull

class SwipeSender(private val scope: CoroutineScope) {
    private val sending = mutableSetOf<Job>()

    fun launch(block: suspend () -> Unit): Job {
        val job = scope.launch { block() }
        sending += job
        job.invokeOnCompletion { sending -= job }
        return job
    }

    suspend fun settle(waitMs: Long = 5_000) {
        val left = sending.toList()
        withTimeoutOrNull(waitMs) { left.joinAll() }
        left.forEach { it.cancelAndJoin() }
    }
}
