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
    private val WORK_STYLE = mapOf("remote" to "Remote", "hybrid" to "Hybrid", "on_site" to "On site", "onsite" to "On site")
    private val JOB_TYPE = mapOf(
        "internship" to "Internship", "full_time" to "Full time", "part_time" to "Part time",
        "contract" to "Contract", "temporary" to "Temporary",
    )
    private val PERIOD = mapOf("year" to "year", "month" to "month", "week" to "week", "hour" to "hour", "day" to "day")

    /** Place and work style, the job type and start, the pay, when it was posted. Empty facts are left out. */
    fun facts(card: JobCard, today: LocalDate = LocalDate.now(), zone: ZoneId = ZoneId.systemDefault()): List<String> = listOfNotNull(
        listOfNotNull(card.place, card.workStyle?.let { WORK_STYLE[it] ?: it }).joinToString(" · ").ifEmpty { null },
        listOfNotNull(card.jobType?.let { JOB_TYPE[it] ?: it }, card.startTerm).joinToString(" · ").ifEmpty { null },
        pay(card),
        listOfNotNull(posted(card.postedAt, today, zone), site(card.applyUrl)).joinToString(" · ").ifEmpty { null },
    )

    /**
     * The site a posting's link opens, as the web app's job card names it
     * (frontend lib/job-source.ts): the hiring system or job site when the
     * host is one of these, else "Company Site". Null for a link that isn't
     * a web address. Kept in step with that list.
     */
    fun site(applyUrl: String): String? {
        if (!isWebAddress(applyUrl)) return null
        val host = try {
            URI(applyUrl).host?.lowercase()
        } catch (_: Exception) {
            null
        } ?: return null
        return SITES.firstOrNull { host == it.first || host.endsWith("." + it.first) }?.second ?: "Company Site"
    }

    private val SITES = listOf(
        "greenhouse.io" to "Greenhouse", "lever.co" to "Lever", "ashbyhq.com" to "Ashby",
        "myworkdayjobs.com" to "Workday", "myworkdaysite.com" to "Workday", "workable.com" to "Workable",
        "smartrecruiters.com" to "SmartRecruiters", "rippling.com" to "Rippling", "oraclecloud.com" to "Oracle",
        "icims.com" to "iCIMS", "bamboohr.com" to "BambooHR", "eightfold.ai" to "Eightfold",
        "successfactors.com" to "SuccessFactors", "successfactors.eu" to "SuccessFactors",
        "jobs2web.com" to "SuccessFactors", "jobvite.com" to "Jobvite", "applytojob.com" to "JazzHR",
        "recruitee.com" to "Recruitee", "pinpointhq.com" to "Pinpoint", "lifeattiktok.com" to "TikTok",
        "jobright.ai" to "Jobright",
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
