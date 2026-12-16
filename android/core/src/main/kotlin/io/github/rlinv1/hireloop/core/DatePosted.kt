package io.github.rlinv1.hireloop.core

/**
 * The Jobs page's Date Posted choices (frontend jobs/filter-query.ts
 * DATE_POSTED_OPTIONS), in days. The server only lists jobs from the last
 * two weeks (backend queries/jobs/filters.py RECENT_DAYS), so no choice
 * reaches further back, and picking none shows that whole window.
 */
object DatePosted {
    val OPTIONS: List<Pair<Int, String>> = listOf(
        1 to "Past 24 Hours",
        3 to "Past 3 Days",
        7 to "Past Week",
        14 to "Past 2 Weeks",
    )

    /** A saved choice that is still one of [OPTIONS], else none (an older app's 30 days reads as none). */
    fun valid(days: Int?): Int? = days?.takeIf { d -> OPTIONS.any { it.first == d } }
}
