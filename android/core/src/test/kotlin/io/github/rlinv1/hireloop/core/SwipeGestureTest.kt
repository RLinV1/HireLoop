package io.github.rlinv1.hireloop.core

import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertNull

class SwipeGestureTest {
    @Test
    fun aSlowDragSwipesOnlyPastTheThreshold() {
        assertEquals(Swipe.RIGHT, SwipeGesture.way(121f, 120f))
        assertEquals(Swipe.LEFT, SwipeGesture.way(-121f, 120f))
        assertNull(SwipeGesture.way(120f, 120f))
        assertNull(SwipeGesture.way(0f, 120f))
    }

    @Test
    fun aQuickFlickSwipesEarlyAndAQuickPullBackNever() {
        assertEquals(Swipe.RIGHT, SwipeGesture.way(32f, 120f, 0.5f))
        assertEquals(Swipe.LEFT, SwipeGesture.way(-32f, 120f, -0.5f))
        assertNull(SwipeGesture.way(50f, 120f, 0.2f))
        assertNull(SwipeGesture.way(31f, 120f, 3f))
        assertNull(SwipeGesture.way(50f, 120f, -1f))
        assertNull(SwipeGesture.way(121f, 120f, -1f))
        assertNull(SwipeGesture.way(-121f, 120f, 1f))
    }

    @Test
    fun theSpeedIsTheLastMomentsAndAPauseIsSlow() {
        val quick = listOf(DragPoint(0f, 0), DragPoint(10f, 400), DragPoint(60f, 450))
        assertEquals(1f, SwipeGesture.speed(quick, 450))
        assertEquals(0f, SwipeGesture.speed(quick, 700))
        assertEquals(0f, SwipeGesture.speed(quick.take(1), 0))
        assertEquals(0f, SwipeGesture.speed(emptyList(), 0))
    }
}
