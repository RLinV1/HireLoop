package io.github.rlinv1.hireloop.core

import java.time.Instant
import java.time.LocalDate
import java.time.OffsetDateTime
import java.time.ZoneId
import java.time.temporal.ChronoUnit
import java.time.temporal.TemporalAdjusters
import java.time.DayOfWeek

/** One week's applications, for the bar chart. `start` is that week's Monday. */
data class WeekCount(val start: LocalDate, val applied: Int)

/** The statistics screen, worked out from the applications list (every stage). */
data class Stats(
    val queued: Int,
    val needsYou: Int,
    /**
     * Started at an employer's form (the extension filled it), not yet
     * submitted, or saved: the web app's Tracker shows a saved job as In
     * Progress (frontend applications/tracker-stage.ts), so this does too.
     */
    val inProgress: Int,
    val applied: Int,
    val interviewing: Int,
    val offers: Int,
    val rejected: Int,
    val skipped: Int,
    val appliedLast7Days: Int,
    /** Applications that heard back (an interview, an offer or a rejection), as a share of all applied. Null with none applied. */
    val responseRate: Double?,
    /** Applications that reached an interview or an offer, as a share of all applied. */
    val interviewRate: Double?,
    /** Oldest first, the current week last. */
    val weeks: List<WeekCount>,
) {
    companion object {
        fun from(
            applications: List<Application>,
            today: LocalDate = LocalDate.now(),
            zone: ZoneId = ZoneId.systemDefault(),
            weekCount: Int = 8,
        ): Stats {
            val by = applications.groupingBy { it.stage }.eachCount()
            fun n(stage: String) = by[stage] ?: 0
            val appliedDays = applications
                .filter { it.stage in Stages.APPLIED_STAGES }
                .mapNotNull { day(it.appliedAt, zone) }
            val applied = Stages.APPLIED_STAGES.sumOf { n(it) }
            val heard = n(Stages.INTERVIEWING) + n(Stages.OFFER) + n(Stages.REJECTED)
            val thisMonday = today.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY))
            val weeks = (weekCount - 1 downTo 0).map { back ->
                val start = thisMonday.minusWeeks(back.toLong())
                WeekCount(start, appliedDays.count { !it.isBefore(start) && it.isBefore(start.plusWeeks(1)) })
            }
            return Stats(
                queued = n(Stages.QUEUED),
                needsYou = n(Stages.NEEDS_YOU),
                inProgress = n(Stages.IN_PROGRESS) + n(Stages.SAVED),
                applied = applied,
                interviewing = n(Stages.INTERVIEWING),
                offers = n(Stages.OFFER),
                rejected = n(Stages.REJECTED),
                skipped = n(Stages.SKIPPED),
                appliedLast7Days = appliedDays.count { ChronoUnit.DAYS.between(it, today) in 0..6 },
                responseRate = if (applied > 0) heard.toDouble() / applied else null,
                interviewRate = if (applied > 0) (n(Stages.INTERVIEWING) + n(Stages.OFFER)).toDouble() / applied else null,
                weeks = weeks,
            )
        }

        /** The API's ISO times ("2026-12-15T20:32:35.123456+00:00") as a day where the user is. */
        private fun day(iso: String?, zone: ZoneId): LocalDate? {
            if (iso.isNullOrBlank()) return null
            return try {
                OffsetDateTime.parse(iso).atZoneSameInstant(zone).toLocalDate()
            } catch (_: Exception) {
                try {
                    Instant.parse(iso).atZone(zone).toLocalDate()
                } catch (_: Exception) {
                    null
                }
            }
        }
    }
}
