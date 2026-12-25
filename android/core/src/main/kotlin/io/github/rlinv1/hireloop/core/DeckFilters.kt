package io.github.rlinv1.hireloop.core

import java.net.URLDecoder
import java.net.URLEncoder
import java.util.Locale

/**
 * The swipe deck's filters past Date Posted: what is picked, by query name.
 * Which filters there are, their choices and their limits come from the list
 * the website uses too ([AppContract], docs/app-parity.md), and the matches
 * route reads the same names as the Jobs page (backend routers/jobs.py
 * read_filters). Within a group any choice matches; groups combine.
 *
 * The Jobs page's Auto Apply Supported isn't here: the matches route only
 * deals postings auto apply can fill (auto_apply/pipeline.py get_matches),
 * so the deck is always that.
 */
data class DeckFilters(private val picks: Map<String, Set<String>> = emptyMap()) {
    operator fun get(param: String): Set<String> = picks[param].orEmpty()

    fun with(param: String, values: Set<String>): DeckFilters =
        DeckFilters(if (values.isEmpty()) picks - param else picks + (param to values))

    fun pay(filter: JobFilter): Pay? {
        val per = filter.unitParam?.let { this[it].firstOrNull() } ?: return null
        fun amount(param: String?) = param?.let { this[it].firstOrNull()?.toIntOrNull() }?.takeIf { it in 1..filter.maxAmount }
        val min = amount(filter.param)
        val max = amount(filter.maxParam)
        return if ((min == null && max == null) || filter.units.none { it.value == per }) null else Pay(min, per, max)
    }

    fun withPay(filter: JobFilter, pay: Pay?): DeckFilters {
        fun one(value: Any?) = setOfNotNull(value?.toString())
        var next = with(filter.param, one(pay?.min))
        filter.maxParam?.let { next = next.with(it, one(pay?.max)) }
        filter.unitParam?.let { next = next.with(it, one(pay?.per)) }
        return next
    }

    /** How many choices are on, for the Filters chip: a pay range is one. */
    fun count(contract: AppContract): Int = contract.deckFilters.sumOf { f ->
        if (f.kind == JobFilter.PAY) (if (pay(f) != null) 1 else 0) else f.kept(this[f.param].toList()).size
    }

    /** Only what [contract] offers, so a choice an older app or list saved is dropped, as is a pay the picked job types aren't paid in. */
    fun kept(contract: AppContract): DeckFilters {
        var next = DeckFilters()
        for (f in contract.deckFilters.filter { it.kind != JobFilter.PAY }) {
            next = next.with(f.param, next[f.param] + f.kept(this[f.param].toList()))
        }
        for (f in contract.deckFilters.filter { it.kind == JobFilter.PAY }) {
            next = next.withPay(f, pay(f)?.takeIf { p -> f.unitsFor(next).any { it.value == p.per } })
        }
        return next
    }

    /** The query pairs, by name, so the same filters always make the same URL. */
    fun query(): List<Pair<String, String>> =
        picks.toSortedMap().flatMap { (param, values) -> values.sorted().map { param to it } }

    /** For the phone's settings: the query, as `key=value` joined by `&`. */
    fun encode(): String = query().joinToString("&") { (k, v) -> "$k=${URLEncoder.encode(v, "UTF-8")}" }

    companion object {
        fun decode(saved: String?, contract: AppContract): DeckFilters {
            val pairs = saved.orEmpty().split('&').mapNotNull { part ->
                val i = part.indexOf('=')
                if (i <= 0) return@mapNotNull null
                try {
                    part.substring(0, i) to URLDecoder.decode(part.substring(i + 1), "UTF-8")
                } catch (_: IllegalArgumentException) {
                    null
                }
            }
            return DeckFilters(pairs.groupBy({ it.first }, { it.second }).mapValues { it.value.toSet() }).kept(contract)
        }
    }
}

/** A pay range in dollars [per] hour or year, open at the end that is null. */
data class Pay(val min: Int?, val per: String, val max: Int? = null) {
    /** "$25+/hr", "$100k+/yr", as the Jobs page's presets read; "$80k to $120k/yr" with a maximum. */
    val label: String get() {
        fun money(n: Int) = "$" + if (n >= 1000 && n % 1000 == 0) "${n / 1000}k" else String.format(Locale.US, "%,d", n)
        val unit = when (per) {
            "hour" -> "hr"
            "year" -> "yr"
            else -> per
        }
        return when {
            max == null -> "${money(min ?: 0)}+/$unit"
            min == null -> "Up to ${money(max)}/$unit"
            else -> "${money(min)} to ${money(max)}/$unit"
        }
    }
}

/** How the Filters dialog lists the choices the server counts (Location, Role, Start Date), which can run long. */
object FilterChoices {
    /** The chips shown before "Show all": the busiest, by job count. */
    const val SHORT_LIST = 12

    /** Places by job count, a state as "California, US" so two countries' states can't be confused. */
    fun places(options: List<LocationOption>): List<Choice> =
        options.sortedByDescending { it.jobs }.map { o ->
            Choice(o.code, if ('-' in o.code) "${o.label}, ${o.code.substringBefore('-')}" else o.label)
        }

    fun roles(options: List<RoleOption>): List<Choice> =
        options.sortedByDescending { it.jobs }.map { Choice(it.value, it.label) }

    /** Seasons in the server's calendar order, each in words. */
    fun seasons(options: List<FacetCount>): List<Choice> = options.map { Choice(it.value, seasonLabel(it.value)) }

    /** A Start Date season's words: "summer-2027" is "Summer 2027", a bare year says its season isn't stated. */
    fun seasonLabel(key: String): String {
        val i = key.indexOf('-')
        if (i < 0) return "$key (Season Not Stated)"
        return key.substring(0, i).replaceFirstChar { it.uppercase() } + " " + key.substring(i + 1)
    }

    /**
     * The chips to show: the first [limit] options (all with null), then any
     * picked one past them, then any picked one the server no longer lists
     * (named by its code), so a choice that is on is always on screen to
     * turn off.
     */
    fun shown(options: List<Choice>, picked: Set<String>, limit: Int?): List<Choice> {
        val head = if (limit == null) options else options.take(limit)
        val later = options.drop(head.size).filter { it.value in picked }
        val listed = options.map { it.value }.toSet()
        val gone = picked.filter { it !in listed }.sorted().map { Choice(it, it) }
        return head + later + gone
    }
}
