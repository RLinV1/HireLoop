package io.github.rlinv1.hireloop.core

/**
 * The swipe deck's filters past Date Posted: the Jobs page's Location and
 * Role (codes and slugs from GET /jobs/locations and GET /jobs/facets), and
 * its Workplace, Job Type, Experience and Visa (frontend
 * jobs/filter-query.ts WORKPLACE_OPTIONS, JOB_TYPE_OPTIONS,
 * EXPERIENCE_OPTIONS, VISA_OPTIONS), its Salary presets (PAY_OPTIONS), Start
 * Date seasons (GET /jobs/facets' start_term) and Auto Apply Supported,
 * sent as GET /jobs' own query names (backend routers/jobs.py read_filters),
 * which the matches route reads too. Within a group any choice matches;
 * groups combine.
 */
data class DeckFilters(
    /** Place codes, "US" or "US-CA" (the API's PlaceCode). */
    val places: Set<String> = emptySet(),
    /** job_roles slugs, "software_engineer" (the API's RoleSlug). */
    val roles: Set<String> = emptySet(),
    val workStyles: Set<String> = emptySet(),
    val jobTypes: Set<String> = emptySet(),
    val levels: Set<String> = emptySet(),
    /** A minimum pay, by the hour or the year, as the Jobs page's Salary. */
    val pay: Pay? = null,
    /** Season keys, "summer-2027" or a bare year (the API's SeasonKey). */
    val startTerms: Set<String> = emptySet(),
    val sponsorsVisas: Boolean = false,
    /** Only postings auto apply can fill, as the Jobs page's Auto Apply Supported. */
    val autoApply: Boolean = false,
) {
    /** How many choices are on, for the Filters chip. */
    val count: Int get() = places.size + roles.size + workStyles.size + jobTypes.size + levels.size +
        (if (pay != null) 1 else 0) + startTerms.size + (if (sponsorsVisas) 1 else 0) + (if (autoApply) 1 else 0)

    /**
     * New job types, dropping a pay whose unit none of them is paid in (an
     * hourly minimum once only Full-Time is picked), as the Jobs page greys
     * that unit out.
     */
    fun withJobTypes(types: Set<String>): DeckFilters =
        copy(jobTypes = types, pay = pay?.takeIf { it.per in payUnits(types) })

    /** The query pairs, in the options' order, so the same filters always make the same URL. */
    fun query(): List<Pair<String, String>> =
        places.sorted().map { "location" to it } +
            roles.sorted().map { "role" to it } +
            WORKPLACE.filter { it.first in workStyles }.map { "work_style" to it.first } +
            JOB_TYPE.filter { it.first in jobTypes }.map { "job_type" to it.first } +
            EXPERIENCE.filter { it.first in levels }.map { "experience" to it.first } +
            (pay?.let { listOf("min_pay" to it.min.toString(), "pay_per" to it.per) } ?: emptyList()) +
            startTerms.sorted().map { "start_term" to it } +
            (if (sponsorsVisas) listOf("visa" to "sponsors") else emptyList()) +
            if (autoApply) listOf("auto_apply" to "true") else emptyList()

    /** For the phone's settings: the query, as `key=value` joined by `&`. */
    fun encode(): String = query().joinToString("&") { (k, v) -> "$k=$v" }

    companion object {
        val WORKPLACE = listOf("onsite" to "On-Site", "hybrid" to "Hybrid", "remote" to "Remote")
        val JOB_TYPE = listOf(
            "internship" to "Internship", "full_time" to "Full-Time",
            "part_time" to "Part-Time", "contract" to "Contract",
        )
        val EXPERIENCE = listOf("new_grad" to "Entry Level / New Grad", "experienced" to "Experienced")
        const val SPONSORS_VISAS = "Sponsors Visas"
        const val AUTO_APPLY = "Auto Apply Supported"

        const val HOUR = "hour"
        const val YEAR = "year"
        val PAY_UNITS = listOf(HOUR to "Hourly", YEAR to "Yearly")

        /** The Jobs page's Salary presets, picked from the feed's own pay. */
        val PAY_OPTIONS = mapOf(
            HOUR to listOf(25, 35, 45, 60),
            YEAR to listOf(80_000, 100_000, 120_000, 150_000),
        )

        /** How each job type is usually paid (filter-query.ts PAID_BY). */
        private val PAID_BY = mapOf(
            "internship" to setOf(HOUR), "part_time" to setOf(HOUR),
            "contract" to setOf(HOUR, YEAR), "full_time" to setOf(YEAR),
        )

        /** The pay units Salary offers for these job types: both when none is picked, hourly first. */
        fun payUnits(jobTypes: Set<String>): List<String> {
            if (jobTypes.isEmpty()) return listOf(HOUR, YEAR)
            val paid = jobTypes.flatMap { PAID_BY[it] ?: emptySet() }.toSet()
            return listOf(HOUR, YEAR).filter { it in paid }.ifEmpty { listOf(HOUR, YEAR) }
        }

        /** A Start Date season's words: "summer-2027" is "Summer 2027", a bare year says its season isn't stated. */
        fun seasonLabel(key: String): String {
            val i = key.indexOf('-')
            if (i < 0) return "$key (Season Not Stated)"
            return key.substring(0, i).replaceFirstChar { it.uppercase() } + " " + key.substring(i + 1)
        }

        /** The API's own limits (routers/jobs.py read_filters): more is a 422. */
        const val MAX_PLACES = 60
        const val MAX_ROLES = 60
        const val MAX_SEASONS = 12
        const val MAX_PAY = 10_000_000
        private val SEASON = Regex("^((winter|spring|summer|fall)-)?20[0-9]{2}$")
        private val PLACE = Regex("^[A-Z]{2}(-[A-Z0-9]{1,3})?$")
        private val ROLE = Regex("^[a-z][a-z0-9_]{0,63}$")

        fun isPlace(code: String) = PLACE.matches(code)
        fun isRole(slug: String) = ROLE.matches(slug)
        fun isSeason(key: String) = SEASON.matches(key)

        /** Saved filters, keeping only today's choices (a value an older app saved is dropped). */
        fun decode(saved: String?): DeckFilters {
            if (saved.isNullOrBlank()) return DeckFilters()
            val pairs = saved.split('&').mapNotNull { part ->
                val i = part.indexOf('=')
                if (i <= 0) null else part.substring(0, i) to part.substring(i + 1)
            }
            fun values(key: String, options: List<Pair<String, String>>) =
                pairs.filter { it.first == key }.map { it.second }.filter { v -> options.any { it.first == v } }.toSet()
            fun matching(key: String, ok: (String) -> Boolean, max: Int) =
                pairs.filter { it.first == key }.map { it.second }.filter(ok).toSortedSet().take(max).toSet()
            return DeckFilters(
                places = matching("location", ::isPlace, MAX_PLACES),
                roles = matching("role", ::isRole, MAX_ROLES),
                workStyles = values("work_style", WORKPLACE),
                jobTypes = values("job_type", JOB_TYPE),
                levels = values("experience", EXPERIENCE),
                pay = pay(pairs),
                startTerms = matching("start_term", ::isSeason, MAX_SEASONS),
                sponsorsVisas = pairs.any { it == ("visa" to "sponsors") },
                autoApply = pairs.any { it == ("auto_apply" to "true") },
            )
        }
    }
}

/** A minimum pay: [min] dollars [per] hour or year. */
data class Pay(val min: Int, val per: String) {
    /** "$25+/hr", "$100k+/yr", as the Jobs page's presets read. */
    val label: String get() {
        val amount = if (min >= 1000 && min % 1000 == 0) "${min / 1000}k" else String.format(java.util.Locale.US, "%,d", min)
        return "$$amount+/" + if (per == DeckFilters.HOUR) "hr" else "yr"
    }
}

private fun pay(pairs: List<Pair<String, String>>): Pay? {
    val min = pairs.firstOrNull { it.first == "min_pay" }?.second?.toIntOrNull() ?: return null
    val per = pairs.firstOrNull { it.first == "pay_per" }?.second ?: return null
    if (min <= 0 || min > DeckFilters.MAX_PAY || per !in setOf(DeckFilters.HOUR, DeckFilters.YEAR)) return null
    return Pay(min, per)
}

/** How the Filters dialog lists Location and Role, which can run long. */
object FilterChoices {
    /** The chips shown before "Show all": the busiest, by job count. */
    const val SHORT_LIST = 12

    /** Places by job count, a state as "California, US" so two countries' states can't be confused. */
    fun places(options: List<LocationOption>): List<Pair<String, String>> =
        options.sortedByDescending { it.jobs }.map { o ->
            o.code to if ('-' in o.code) "${o.label}, ${o.code.substringBefore('-')}" else o.label
        }

    fun roles(options: List<RoleOption>): List<Pair<String, String>> =
        options.sortedByDescending { it.jobs }.map { it.value to it.label }

    /** Seasons in the server's calendar order, each in words. */
    fun seasons(options: List<FacetCount>): List<Pair<String, String>> =
        options.map { it.value to DeckFilters.seasonLabel(it.value) }

    /**
     * The chips to show: the first [limit] options (all with null), then any
     * picked one past them, then any picked one the server no longer lists
     * (named by its code), so a choice that is on is always on screen to
     * turn off.
     */
    fun shown(options: List<Pair<String, String>>, picked: Set<String>, limit: Int?): List<Pair<String, String>> {
        val head = if (limit == null) options else options.take(limit)
        val later = options.drop(head.size).filter { it.first in picked }
        val listed = options.map { it.first }.toSet()
        val gone = picked.filter { it !in listed }.sorted().map { it to it }
        return head + later + gone
    }
}
