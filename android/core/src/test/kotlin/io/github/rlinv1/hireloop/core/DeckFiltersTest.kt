package io.github.rlinv1.hireloop.core

import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertNull

class DeckFiltersTest {
    private val list = AppContract.BUNDLED
    private val salary = list.deckFilters.first { it.id == "salary" }

    @Test
    fun theFiltersAreTheJobsPagesInItsOrder() {
        assertEquals(
            listOf(
                "Location", "Role", "Other Roles", "Job Type", "Workplace", "Experience Level",
                "Job Site", "Salary", "Start Date", "Visa", "AI Training Gigs",
            ),
            list.deckFilters.map { it.title },
        )
        assertEquals(listOf(1, 3, 7, 14), list.datePosted.map { it.first })
    }

    @Test
    fun aFilterThisAppCantDrawIsSkippedAndANewChoiceNeedsNoUpdate() {
        val newer = AppContract.parse(
            """{"version":1,"new":true,"filters":[
                {"id":"mood","param":"mood","title":"Mood","kind":"slider"},
                {"id":"perks","param":"perk","title":"Perks","kind":"many","options_from":"/jobs/perks"},
                {"id":"work_style","param":"work_style","title":"Workplace","kind":"many","options":[{"value":"moon","label":"On the Moon"}]}
            ]}""",
        )!!
        assertEquals(listOf("work_style"), newer.deckFilters.map { it.id })
        assertEquals("work_style=moon", DeckFilters.decode("work_style=moon&work_style=remote&mood=9&perk=lunch", newer).encode())
        assertNull(AppContract.parse("""{"version":2,"filters":[{"id":"a","param":"a","title":"A","kind":"many"}]}"""))
        assertNull(AppContract.parse("<html>"))
    }

    @Test
    fun aPayRangeIsOneChoice() {
        val filters = DeckFilters.decode("job_site=simplify&job_site=lever&min_pay=80000&max_pay=120000&pay_per=year", list)
        assertEquals(3, filters.count(list))
        assertEquals(Pay(80_000, "year", 120_000), filters.pay(salary))
        assertEquals("job_site=lever&job_site=simplify", filters.withPay(salary, null).encode())
    }

    @Test
    fun noMoreThanTheServerTakes() {
        val places = (1..80).joinToString("&") { "location=U${'A' + it % 26}-$it" }
        assertEquals(60, DeckFilters.decode(places, list)["location"].size)
        val typed = (1..9).joinToString("&") { "custom_role=Role+$it" }
        assertEquals(5, DeckFilters.decode(typed, list)["custom_role"].size)
    }

    @Test
    fun payReadsAsTheJobsPageWritesIt() {
        for (unit in salary.units) for (option in unit.options) {
            assertEquals(option.label, Pay(option.value.toInt(), unit.value).label)
        }
        assertEquals("$1,500+/yr", Pay(1_500, "year").label)
        assertEquals("$80k to $120k/yr", Pay(80_000, "year", 120_000).label)
        assertEquals("Up to $60/hr", Pay(null, "hour", 60).label)
    }
}

class FilterChoicesTest {
    private val places = listOf(
        LocationOption("US", "United States", 40),
        LocationOption("US-CA", "California", 12),
        LocationOption("CA", "Canada", 20),
        LocationOption("US-NY", "New York", 3),
    )

    @Test
    fun placesByJobCountWithStatesNamedWithTheirCountry() {
        assertEquals(
            listOf("United States", "Canada", "California, US", "New York, US"),
            FilterChoices.places(places).map { it.label },
        )
    }

    @Test
    fun rolesKeepTheServersOrder() {
        val roles = listOf(
            RoleOption("software_engineer", "Software Engineer", 957),
            RoleOption("sales_representative", "Sales Representative", 1271),
            RoleOption("nurse", "Nurse", 826),
        )
        assertEquals(
            listOf("Software Engineer", "Sales Representative", "Nurse"),
            FilterChoices.roles(roles).map { it.label },
        )
    }

    @Test
    fun aPickedChoiceIsAlwaysShown() {
        val all = FilterChoices.places(places)
        assertEquals(
            listOf("US", "CA", "US-NY", "GB-LND"),
            FilterChoices.shown(all, setOf("US-NY", "GB-LND"), limit = 2).map { it.value },
        )
        assertEquals(all, FilterChoices.shown(all, emptySet(), limit = null))
    }
}
