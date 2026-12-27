package io.github.rlinv1.hireloop.core

import java.net.URI
import java.time.Instant
import java.time.LocalDate
import java.time.OffsetDateTime
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.util.Locale
import kotlin.math.roundToLong

/** How a job card says its facts, one short line each. */
object JobFormat {
    private val PERIOD = mapOf("year" to "year", "month" to "month", "week" to "week", "hour" to "hour", "day" to "day")
    private val LEVEL = mapOf("student" to "Student", "new_grad" to "New Grad", "experienced" to "Experienced")
    private val VISA = mapOf(
        "sponsors" to "Sponsors Visas",
        "no_sponsorship" to "No Visa Sponsorship",
        "citizens_only" to "US Citizens Only",
    )

    /** Place and work style, the job type and start, the experience and visa, the pay, when it was posted and where. Empty facts are left out. */
    fun facts(
        card: JobCard,
        today: LocalDate = LocalDate.now(),
        zone: ZoneId = ZoneId.systemDefault(),
        contract: AppContract = AppContract.BUNDLED,
    ): List<String> = listOfNotNull(
        listOfNotNull(card.place, card.workStyle?.let { contract.label("work_style", it) ?: it }).joinToString(" · ").ifEmpty { null },
        listOfNotNull(card.jobType?.let { contract.label("job_type", it) ?: it }, card.startTerm).joinToString(" · ").ifEmpty { null },
        listOfNotNull(years(card), LEVEL[card.experienceLevel], VISA[card.sponsorship]).joinToString(" · ").ifEmpty { null },
        pay(card),
        listOfNotNull(posted(card.postedAt, today, zone), site(card, contract)).joinToString(" · ").ifEmpty { null },
    )

    private fun years(card: JobCard): String? =
        card.minYearsExperience?.takeIf { it > 0 && card.jobType != "internship" }?.let { "$it+ yrs exp" }

    /**
     * Where the posting came from and the site its link opens, as the web
     * app's job card says it (frontend lib/job-source.ts siteLabel). Null
     * when the server names no site the list has.
     */
    fun site(card: JobCard, contract: AppContract = AppContract.BUNDLED): String? {
        if (!isWebAddress(card.applyUrl)) return null
        fun name(value: String?) = value?.let { contract.label("job_site", it) }
        val site = name(card.site) ?: return null
        val source = if (card.source == null) "Company Job Board" else name(card.source)
        return if (source == null || source == site) site else "$source · $site"
    }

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

    /**
     * "Posted today", "Posted 3 days ago", else "Posted Dec 2". A time with
     * an offset counts on the phone's own calendar ([zone]): a posting from
     * 02:00 UTC is "yesterday" for someone in New York that evening. A bare
     * date is taken as it is.
     */
    fun posted(iso: String?, today: LocalDate, zone: ZoneId = ZoneId.systemDefault()): String? {
        val day = iso?.let { day(it, zone) } ?: return null
        val days = today.toEpochDay() - day.toEpochDay()
        return when {
            days <= 0 -> "Posted today"
            days == 1L -> "Posted yesterday"
            days < 7 -> "Posted $days days ago"
            else -> "Posted ${day.format(DateTimeFormatter.ofPattern("MMM d", Locale.US))}"
        }
    }

    private fun day(iso: String, zone: ZoneId): LocalDate? {
        if ('T' in iso) {
            try {
                return OffsetDateTime.parse(iso).atZoneSameInstant(zone).toLocalDate()
            } catch (_: Exception) {
            }
            try {
                return Instant.parse(iso).atZone(zone).toLocalDate()
            } catch (_: Exception) {
            }
        }
        return try {
            if (iso.length >= 10) LocalDate.parse(iso.substring(0, 10)) else null
        } catch (_: Exception) {
            null
        }
    }

    /** Only an http or https address opens in the browser. */
    fun isWebAddress(url: String): Boolean = try {
        URI(url).scheme?.lowercase() in setOf("http", "https") && URI(url).host != null
    } catch (_: Exception) {
        false
    }
}
