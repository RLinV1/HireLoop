package io.github.rlinv1.hireloop.core

import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable

@Serializable
data class Choice(val value: String, val label: String)

@Serializable
data class PayUnit(val value: String, val label: String, val options: List<Choice> = emptyList())

@Serializable
data class UnitsBy(val param: String, val values: Map<String, List<String>> = emptyMap())

@Serializable
data class JobFilter(
    val id: String,
    val param: String,
    val title: String,
    val kind: String,
    val options: List<Choice> = emptyList(),
    @SerialName("options_from") val optionsFrom: String? = null,
    val max: Int? = null,
    @SerialName("min_length") val minLength: Int = 1,
    @SerialName("max_length") val maxLength: Int = 60,
    @SerialName("max_param") val maxParam: String? = null,
    @SerialName("unit_param") val unitParam: String? = null,
    @SerialName("max_amount") val maxAmount: Int = Int.MAX_VALUE,
    val units: List<PayUnit> = emptyList(),
    @SerialName("units_by") val unitsBy: UnitsBy? = null,
) {
    val drawable: Boolean
        get() = when (kind) {
            MANY, ONE -> options.isNotEmpty() || optionsFrom in SERVER_LISTS
            TYPED -> true
            PAY -> unitParam != null && units.isNotEmpty()
            else -> false
        }

    fun kept(values: List<String>): Set<String> {
        val fit = when {
            kind == TYPED -> values.map { it.trim() }
                .filter { it.length in minLength..maxLength && LETTER_OR_DIGIT.containsMatchIn(it) }
                .distinctBy { it.lowercase() }
            optionsFrom != null -> values.filter { SERVER_LISTS[optionsFrom]?.matches(it) == true }.distinct().sorted()
            else -> options.map { it.value }.filter { it in values }
        }
        return fit.take(if (kind == ONE) 1 else max ?: Int.MAX_VALUE).toSet()
    }

    fun unitsFor(filters: DeckFilters): List<PayUnit> {
        val rule = unitsBy ?: return units
        val paid = filters[rule.param].flatMap { rule.values[it].orEmpty() }
        return units.filter { it.value in paid }.ifEmpty { units }
    }

    companion object {
        const val MANY = "many"
        const val ONE = "one"
        const val TYPED = "typed"
        const val PAY = "pay"
        const val PLACES = "/jobs/locations"
        const val ROLES = "/jobs/facets#role"
        const val SEASONS = "/jobs/facets#start_term"

        private val LETTER_OR_DIGIT = Regex("[A-Za-z0-9]")
        private val SERVER_LISTS = mapOf(
            PLACES to Regex("^[A-Z]{2}(-[A-Z0-9]{1,3})?$"),
            ROLES to Regex("^[a-z][a-z0-9_]{0,63}$"),
            SEASONS to Regex("^((winter|spring|summer|fall)-)?20[0-9]{2}$"),
        )

        fun serverTakes(list: String, value: String): Boolean = SERVER_LISTS.getValue(list).matches(value)
    }
}

@Serializable
data class AppContract(val version: Int, val filters: List<JobFilter>) {
    val datePosted: List<Pair<Int, String>>
        get() = filters.firstOrNull { it.id == DATE_POSTED }?.options.orEmpty()
            .mapNotNull { o -> o.value.toIntOrNull()?.let { it to o.label } }

    val deckFilters: List<JobFilter> get() = filters.filter { it.id != DATE_POSTED && it.drawable }

    fun label(id: String, value: String): String? =
        filters.firstOrNull { it.id == id }?.options?.firstOrNull { it.value == value }?.label

    companion object {
        private const val VERSION = 1
        private const val DATE_POSTED = "date_posted"

        fun parse(text: String): AppContract? = try {
            HireLoopApi.JSON.decodeFromString<AppContract>(text).takeIf { it.version == VERSION && it.filters.isNotEmpty() }
        } catch (_: IllegalArgumentException) {
            null
        }

        val BUNDLED: AppContract by lazy {
            val text = AppContract::class.java.getResourceAsStream("/app-contract.json")!!.use { it.readBytes().decodeToString() }
            checkNotNull(parse(text))
        }
    }
}
