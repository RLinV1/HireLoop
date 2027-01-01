package io.github.rlinv1.hireloop.core

import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import kotlin.test.Test
import kotlin.test.assertEquals

@Serializable
private data class SavedCase(val why: String, val saved: String, val kept: String)

@Serializable
private data class UnitsCase(@SerialName("job_types") val jobTypes: List<String>, val units: List<String>)

@Serializable
private data class SiteCase(
    val site: String?,
    val source: String?,
    @SerialName("apply_url") val applyUrl: String,
    val label: String?,
)

@Serializable
private data class StageCase(val stage: String, val group: String)

@Serializable
private data class AddressCase(val why: String, val typed: String, val parsed: String?)

@Serializable
private data class ParityCases(
    @SerialName("saved_filters") val savedFilters: List<SavedCase>,
    @SerialName("salary_units") val salaryUnits: List<UnitsCase>,
    @SerialName("start_dates") val startDates: List<Choice>,
    @SerialName("site_names") val siteNames: List<SiteCase>,
    @SerialName("tracker_stages") val trackerStages: List<StageCase>,
    @SerialName("server_addresses") val serverAddresses: List<AddressCase>,
)

class ParityTest {
    private val list = AppContract.BUNDLED
    private val cases = HireLoopApi.JSON.decodeFromString<ParityCases>(
        ParityTest::class.java.getResource("/parity-cases.json")!!.readText(),
    )

    @Test
    fun savedFilters() = cases.savedFilters.forEach {
        assertEquals(it.kept, DeckFilters.decode(it.saved, list).encode(), it.why)
    }

    @Test
    fun salaryUnits() {
        val salary = list.deckFilters.first { it.id == "salary" }
        cases.salaryUnits.forEach { c ->
            val filters = DeckFilters().with("job_type", c.jobTypes.toSet())
            assertEquals(c.units, salary.unitsFor(filters).map { it.value }, c.jobTypes.toString())
        }
    }

    @Test
    fun startDates() = cases.startDates.forEach { assertEquals(it.label, FilterChoices.seasonLabel(it.value)) }

    @Test
    fun siteNames() = cases.siteNames.forEach {
        val card = JobCard("1", "Engineer", "Acme", applyUrl = it.applyUrl, site = it.site, source = it.source)
        assertEquals(it.label, JobFormat.site(card), it.toString())
    }

    @Test
    fun trackerStages() = cases.trackerStages.forEach { c ->
        val stats = Stats.from(listOf(StageRow(c.stage, "2026-12-01T00:00:00Z")))
        val shown = mapOf(
            "in_progress" to stats.inProgress + stats.queued + stats.needsYou,
            "interviewing" to stats.interviewing,
            "offer" to stats.offers,
            "rejected" to stats.rejected,
        )
        assertEquals(if (c.group == "applied") emptySet() else setOf(c.group), shown.filterValues { it > 0 }.keys, c.stage)
        assertEquals(if (c.group == "in_progress") 0 else 1, stats.applied, c.stage)
    }

    @Test
    fun serverAddresses() = cases.serverAddresses.forEach { c ->
        val parsed = try {
            ServerAddress.parse(c.typed)
        } catch (_: ServerAddress.Invalid) {
            null
        }
        assertEquals(c.parsed, parsed, c.why)
    }
}
