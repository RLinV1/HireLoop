package io.github.rlinv1.hireloop.core

import kotlin.test.Test
import kotlin.test.assertFalse
import kotlin.test.assertTrue

class FailedLoadsTest {
    @Test
    fun aFailedLoadRestsForAMinuteThenMayBeAskedAgain() {
        var now = 1_000L
        val failed = FailedLoads(now = { now })
        assertFalse(failed.resting("acme.com"))
        failed.add("acme.com")
        assertTrue(failed.resting("acme.com"))
        assertFalse(failed.resting("other.com"))
        now += 59_999
        assertTrue(failed.resting("acme.com"))
        now += 1
        assertFalse(failed.resting("acme.com"))
    }
}
