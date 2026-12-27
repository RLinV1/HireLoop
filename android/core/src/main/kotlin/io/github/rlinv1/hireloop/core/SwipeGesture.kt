package io.github.rlinv1.hireloop.core

import kotlin.math.abs

data class DragPoint(val x: Float, val at: Long)

object SwipeGesture {
    private const val FLICK_DISTANCE = 32f
    private const val FLICK_SPEED = 0.5f
    private const val FLICK_WINDOW = 100L

    fun speed(points: List<DragPoint>, now: Long): Float {
        val recent = points.filter { now - it.at <= FLICK_WINDOW }
        val first = recent.firstOrNull() ?: return 0f
        val last = recent.last()
        return if (last.at > first.at) (last.x - first.x) / (last.at - first.at) else 0f
    }

    fun way(dragged: Float, threshold: Float, speed: Float = 0f): Swipe? {
        val way = if (dragged > 0) Swipe.RIGHT else Swipe.LEFT
        val along = if (dragged > 0) speed else -speed
        return when {
            along <= -FLICK_SPEED -> null
            abs(dragged) > threshold -> way
            abs(dragged) >= FLICK_DISTANCE && along >= FLICK_SPEED -> way
            else -> null
        }
    }
}
