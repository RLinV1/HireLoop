package io.github.rlinv1.hireloop.core

import kotlin.math.abs

/**
 * A pull down on a website tab that reloads its page. The website scrolls
 * inside boxes of its own, so the app's view always looks scrolled to the top:
 * only the page can say whether what is under the finger may be pulled
 * ([mayPull]). Its answer comes a moment after the touch.
 */
class PullToReload(private val distance: Float, private val slop: Float, private val holdMillis: Long) {
    private var touch = 0
    private var startX = 0f
    private var startY = 0f
    private var startedAt = 0L
    private var moving = false
    private var ruledOut = true
    private var allowed = false
    private var pulled = 0f

    /** A finger went down. Returns the touch's number, for [answer]. */
    fun down(x: Float, y: Float, at: Long): Int {
        startX = x
        startY = y
        startedAt = at
        moving = false
        ruledOut = false
        allowed = false
        pulled = 0f
        return ++touch
    }

    fun answer(number: Int, mayPull: Boolean) {
        if (number == touch) allowed = mayPull
    }

    /** How far the pull is, 0 to 1. A sideways start, or a finger held still first, is no pull. */
    fun move(x: Float, y: Float, at: Long): Float {
        val down = y - startY
        val side = abs(x - startX)
        if (!moving && !ruledOut && (abs(down) > slop || side > slop)) {
            moving = true
            ruledOut = down <= side || at - startedAt >= holdMillis
        }
        pulled = if (moving && !ruledOut && allowed) (down / distance).coerceIn(0f, 1f) else 0f
        return pulled
    }

    /** The finger left. True when the page should reload. */
    fun up(): Boolean {
        val reload = pulled >= 1f
        cancel()
        return reload
    }

    fun cancel() {
        touch++
        ruledOut = true
        allowed = false
        pulled = 0f
    }

    companion object {
        /** Whether the page may be pulled at a point of the view: nothing there is scrolled down, open over the page, or drags by itself. */
        fun mayPull(x: Float, y: Float): String = """
            (() => {
              const s = devicePixelRatio * (window.visualViewport ? visualViewport.scale : 1);
              let e = document.elementFromPoint($x / s, $y / s);
              if (!e || e.closest('input, textarea, select, iframe, [contenteditable], [role=dialog], [role=slider]')) return false;
              for (; e; e = e.parentElement) {
                if (e.scrollTop > 0 || getComputedStyle(e).touchAction === 'none') return false;
              }
              return true;
            })()
        """.trimIndent()
    }
}
