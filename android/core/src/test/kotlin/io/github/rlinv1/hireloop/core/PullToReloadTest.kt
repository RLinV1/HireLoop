package io.github.rlinv1.hireloop.core

import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertTrue

class PullToReloadTest {
    private val pull = PullToReload(distance = 100f, slop = 10f, holdMillis = 400)

    private fun drag(vararg points: Pair<Float, Float>, mayPull: Boolean? = true, firstMoveAt: Long = 100): Boolean {
        val touch = pull.down(0f, 0f, 0)
        mayPull?.let { pull.answer(touch, it) }
        points.forEachIndexed { i, (x, y) -> pull.move(x, y, firstMoveAt + i * 16L) }
        return pull.up()
    }

    @Test
    fun `a long pull from the top reloads and a short one does not`() {
        assertTrue(drag(0f to 40f, 0f to 120f))
        assertFalse(drag(0f to 40f, 0f to 90f))
        assertFalse(drag(0f to 40f, 0f to 120f, 0f to 20f))
    }

    @Test
    fun `a page that is scrolled down or has not answered never reloads`() {
        assertFalse(drag(0f to 40f, 0f to 300f, mayPull = false))
        assertFalse(drag(0f to 40f, 0f to 300f, mayPull = null))
    }

    @Test
    fun `scrolling up, a sideways swipe and a held finger are no pull`() {
        assertFalse(drag(0f to -40f, 0f to 300f))
        assertFalse(drag(40f to 20f, 40f to 300f))
        assertFalse(drag(0f to 40f, 0f to 300f, firstMoveAt = 500))
    }

    @Test
    fun `an answer to an older touch counts for nothing`() {
        val first = pull.down(0f, 0f, 0)
        pull.cancel()
        pull.down(0f, 0f, 50)
        pull.answer(first, true)
        assertEquals(0f, pull.move(0f, 300f, 100))
        assertFalse(pull.up())
    }

    @Test
    fun `an answer that comes during the pull counts`() {
        val touch = pull.down(0f, 0f, 0)
        assertEquals(0f, pull.move(0f, 40f, 100))
        pull.answer(touch, true)
        assertEquals(0.5f, pull.move(0f, 50f, 120))
        pull.move(0f, 150f, 140)
        assertTrue(pull.up())
        assertFalse(pull.up())
    }
}
