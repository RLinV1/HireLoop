package io.github.rlinv1.hireloop.core

/**
 * The swipe deck's filters past Date Posted: the Jobs page's Location and
 * Role (codes and slugs from GET /jobs/locations and GET /jobs/facets), and
 * its Workplace, Job Type, Experience and Visa (frontend
 * jobs/filter-query.ts WORKPLACE_OPTIONS, JOB_TYPE_OPTIONS,
 * EXPERIENCE_OPTIONS, VISA_OPTIONS),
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
    val sponsorsVisas: Boolean = false,
) {
    /** How many choices are on, for the Filters chip. */
    val count: Int get() = places.size + roles.size + workStyles.size + jobTypes.size + levels.size + if (sponsorsVisas) 1 else 0

    /** The query pairs, in the options' order, so the same filters always make the same URL. */
    fun query(): List<Pair<String, String>> =
        places.sorted().map { "location" to it } +
            roles.sorted().map { "role" to it } +
            WORKPLACE.filter { it.first in workStyles }.map { "work_style" to it.first } +
            JOB_TYPE.filter { it.first in jobTypes }.map { "job_type" to it.first } +
            EXPERIENCE.filter { it.first in levels }.map { "experience" to it.first } +
            if (sponsorsVisas) listOf("visa" to "sponsors") else emptyList()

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

        /** The API's own limits (routers/jobs.py read_filters): more is a 422. */
        const val MAX_PLACES = 60
        const val MAX_ROLES = 60
        private val PLACE = Regex("^[A-Z]{2}(-[A-Z0-9]{1,3})?$")
        private val ROLE = Regex("^[a-z][a-z0-9_]{0,63}$")

        fun isPlace(code: String) = PLACE.matches(code)
        fun isRole(slug: String) = ROLE.matches(slug)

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
                sponsorsVisas = pairs.any { it == ("visa" to "sponsors") },
            )
        }
    }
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
