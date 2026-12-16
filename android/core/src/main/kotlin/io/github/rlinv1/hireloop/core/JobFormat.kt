package io.github.rlinv1.hireloop.core

import java.net.URI
import java.time.LocalDate
import java.time.format.DateTimeFormatter
import java.util.Locale
import kotlin.math.roundToLong

/** How a job card says its facts, one short line each. */
object JobFormat {
    private val WORK_STYLE = mapOf("remote" to "Remote", "hybrid" to "Hybrid", "on_site" to "On site", "onsite" to "On site")
    private val JOB_TYPE = mapOf(
        "internship" to "Internship", "full_time" to "Full time", "part_time" to "Part time",
        "contract" to "Contract", "temporary" to "Temporary",
    )
    private val PERIOD = mapOf("year" to "year", "month" to "month", "week" to "week", "hour" to "hour", "day" to "day")

    /** Place and work style, the job type and start, the pay, when it was posted. Empty facts are left out. */
    fun facts(card: JobCard, today: LocalDate = LocalDate.now()): List<String> = listOfNotNull(
        listOfNotNull(card.place, card.workStyle?.let { WORK_STYLE[it] ?: it }).joinToString(" · ").ifEmpty { null },
        listOfNotNull(card.jobType?.let { JOB_TYPE[it] ?: it }, card.startTerm).joinToString(" · ").ifEmpty { null },
        pay(card),
        posted(card.postedAt, today),
    )

    /** "$120k to $150k a year", "$45 an hour". Null when the posting names no pay. */
    fun pay(card: JobCard): String? {
        val low = card.salaryMin ?: card.salary
        val high = card.salaryMax?.takeIf { it != low }
        low ?: high ?: return null
        val sign = if (card.salaryCurrency == null || card.salaryCurrency == "USD") "$" else "${card.salaryCurrency} "
        fun money(v: Double) = when {
            v >= 1000 && v % 1000 == 0.0 -> "$sign${(v / 1000).roundToLong()}k"
            v >= 1000 -> "$sign${String.format(Locale.US, "%.1f", v / 1000)}k"
            v % 1 == 0.0 -> "$sign${v.roundToLong()}"
            else -> "$sign${String.format(Locale.US, "%.2f", v)}"
        }
        val amount = if (low != null && high != null) "${money(low)} to ${money(high)}" else money((low ?: high)!!)
        val period = card.salaryPeriod?.let { PERIOD[it] } ?: return amount
        return "$amount ${if (period == "hour") "an" else "a"} $period"
    }

    /** "Posted today", "Posted 3 days ago", else "Posted Dec 2". */
    fun posted(iso: String?, today: LocalDate): String? {
        val day = iso?.takeIf { it.length >= 10 }?.let {
            try {
                LocalDate.parse(it.substring(0, 10))
            } catch (_: Exception) {
                null
            }
        } ?: return null
        val days = today.toEpochDay() - day.toEpochDay()
        return when {
            days <= 0 -> "Posted today"
            days == 1L -> "Posted yesterday"
            days < 7 -> "Posted $days days ago"
            else -> "Posted ${day.format(DateTimeFormatter.ofPattern("MMM d", Locale.US))}"
        }
    }

    /** Only an http or https address opens in the browser. */
    fun isWebAddress(url: String): Boolean = try {
        URI(url).scheme?.lowercase() in setOf("http", "https") && URI(url).host != null
    } catch (_: Exception) {
        false
    }
}
