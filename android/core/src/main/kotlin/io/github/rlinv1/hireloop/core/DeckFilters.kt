package io.github.rlinv1.hireloop.core

/**
 * The swipe deck's filters past Date Posted: the Jobs page's Workplace,
 * Job Type, Experience and Visa (frontend jobs/filter-query.ts
 * WORKPLACE_OPTIONS, JOB_TYPE_OPTIONS, EXPERIENCE_OPTIONS, VISA_OPTIONS),
 * sent as GET /jobs' own query names (backend routers/jobs.py read_filters),
 * which the matches route reads too. Within a group any choice matches;
 * groups combine.
 */
data class DeckFilters(
    val workStyles: Set<String> = emptySet(),
    val jobTypes: Set<String> = emptySet(),
    val levels: Set<String> = emptySet(),
    val sponsorsVisas: Boolean = false,
) {
    /** How many choices are on, for the Filters chip. */
    val count: Int get() = workStyles.size + jobTypes.size + levels.size + if (sponsorsVisas) 1 else 0

    /** The query pairs, in the options' order, so the same filters always make the same URL. */
    fun query(): List<Pair<String, String>> =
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

        /** Saved filters, keeping only today's choices (a value an older app saved is dropped). */
        fun decode(saved: String?): DeckFilters {
            if (saved.isNullOrBlank()) return DeckFilters()
            val pairs = saved.split('&').mapNotNull { part ->
                val i = part.indexOf('=')
                if (i <= 0) null else part.substring(0, i) to part.substring(i + 1)
            }
            fun values(key: String, options: List<Pair<String, String>>) =
                pairs.filter { it.first == key }.map { it.second }.filter { v -> options.any { it.first == v } }.toSet()
            return DeckFilters(
                workStyles = values("work_style", WORKPLACE),
                jobTypes = values("job_type", JOB_TYPE),
                levels = values("experience", EXPERIENCE),
                sponsorsVisas = pairs.any { it == ("visa" to "sponsors") },
            )
        }
    }
}
