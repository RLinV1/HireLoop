package io.github.rlinv1.hireloop.core

class FailedLoads(
    private val waitMs: Long = 60_000,
    private val now: () -> Long = { System.nanoTime() / 1_000_000 },
) {
    private val failedAt = HashMap<String, Long>()

    fun resting(key: String): Boolean = failedAt[key]?.let { now() - it < waitMs } ?: false

    fun add(key: String) {
        failedAt[key] = now()
    }

    fun clear() = failedAt.clear()
}
