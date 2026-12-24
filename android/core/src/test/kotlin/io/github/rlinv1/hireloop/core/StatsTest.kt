package io.github.rlinv1.hireloop.core

import java.time.LocalDate
import java.time.ZoneOffset
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertNull

class StatsTest {
    private fun app(stage: String, appliedAt: String? = null) = Application(
        job = JobCard(id = stage + appliedAt, title = "t", company = "c"),
        stage = stage,
        addedAt = "2026-12-01T00:00:00+00:00",
        appliedAt = appliedAt,
    )

    // A Tuesday.
    private val today = LocalDate.of(2026, 12, 15)

    @Test
    fun countsEachStageAndTheRates() {
        val stats = Stats.from(
            listOf(
                app(Stages.QUEUED), app(Stages.QUEUED), app(Stages.NEEDS_YOU), app(Stages.SKIPPED),
                app(Stages.SAVED), app(Stages.IN_PROGRESS),
                app(Stages.APPLIED, "2026-12-15T09:00:00+00:00"),
                app(Stages.APPLIED, "2026-12-09T09:00:00.123456+00:00"),
                app(Stages.INTERVIEWING, "2026-12-01T09:00:00Z"),
                app(Stages.REJECTED, "2026-11-20T09:00:00+00:00"),
            ),
            today = today, zone = ZoneOffset.UTC, weekCount = 4,
        )
        assertEquals(2, stats.queued)
        assertEquals(1, stats.needsYou)
        assertEquals(1, stats.skipped)
        // A saved job counts as In progress, as in the web app's Tracker.
        assertEquals(2, stats.inProgress)
        assertEquals(4, stats.applied)
        assertEquals(1, stats.interviewing)
        assertEquals(1, stats.rejected)
        assertEquals(2, stats.appliedLast7Days)
        assertEquals(0.5, stats.responseRate)
        assertEquals(0.25, stats.interviewRate)
        assertEquals(
            listOf(
                LocalDate.of(2026, 11, 23) to 0,
                LocalDate.of(2026, 11, 30) to 1,
                LocalDate.of(2026, 12, 7) to 1,
                LocalDate.of(2026, 12, 14) to 1,
            ),
            stats.weeks.map { it.start to it.applied },
        )
    }

    @Test
    fun noApplicationsHasNoRates() {
        val stats = Stats.from(emptyList(), today = today, zone = ZoneOffset.UTC)
        assertNull(stats.responseRate)
        assertEquals(8, stats.weeks.size)
        assertEquals(0, stats.weeks.sumOf { it.applied })
    }

    @Test
    fun anAppliedDayIsWhereTheUserIs() {
        // 02:00 UTC on Monday the 14th is still Sunday the 13th in New York.
        val stats = Stats.from(
            listOf(app(Stages.APPLIED, "2026-12-14T02:00:00+00:00")),
            today = today, zone = java.time.ZoneId.of("America/New_York"), weekCount = 2,
        )
        assertEquals(listOf(1, 0), stats.weeks.map { it.applied })
    }
}
