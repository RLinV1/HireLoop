package io.github.rlinv1.hireloop.core

import kotlin.test.Test
import kotlin.test.assertEquals

class DeckFiltersTest {
    @Test
    fun theQueryUsesTheJobsPagesNamesInTheOptionsOrder() {
        val filters = DeckFilters(
            workStyles = setOf("remote", "onsite"),
            jobTypes = setOf("internship"),
            levels = setOf("new_grad"),
            sponsorsVisas = true,
        )
        assertEquals(
            listOf(
                "work_style" to "onsite", "work_style" to "remote",
                "job_type" to "internship", "experience" to "new_grad", "visa" to "sponsors",
            ),
            filters.query(),
        )
        assertEquals(5, filters.count)
    }

    @Test
    fun savedFiltersComeBackTheSame() {
        val filters = DeckFilters(workStyles = setOf("hybrid"), jobTypes = setOf("full_time", "contract"), sponsorsVisas = true)
        assertEquals(filters, DeckFilters.decode(filters.encode()))
        assertEquals(DeckFilters(), DeckFilters.decode(DeckFilters().encode()))
        assertEquals(DeckFilters(), DeckFilters.decode(null))
    }

    @Test
    fun aValueNoLongerOfferedIsDropped() {
        // An older app's choice, a typo, or a hand-edited setting never reaches the server.
        val read = DeckFilters.decode("work_style=moon&job_type=internship&experience=student&visa=maybe&junk&=x")
        assertEquals(DeckFilters(jobTypes = setOf("internship")), read)
    }

    @Test
    fun placesAndRolesComeFirstSortedAndAreKept() {
        val filters = DeckFilters(places = setOf("US-NY", "CA"), roles = setOf("software_engineer"), workStyles = setOf("remote"))
        assertEquals(
            listOf("location" to "CA", "location" to "US-NY", "role" to "software_engineer", "work_style" to "remote"),
            filters.query(),
        )
        assertEquals(4, filters.count)
        assertEquals(filters, DeckFilters.decode(filters.encode()))
    }

    @Test
    fun aSavedPlaceOrRoleTheApiWouldRefuseIsDropped() {
        val read = DeckFilters.decode("location=us-ca&location=US-CA&location=USA&location=US-&role=Software&role=data_scientist&role=1x")
        assertEquals(DeckFilters(places = setOf("US-CA"), roles = setOf("data_scientist")), read)
        // No more than the API takes.
        val many = (1..80).joinToString("&") { "location=U${'A' + it % 26}-${it}" }
        assertEquals(DeckFilters.MAX_PLACES, DeckFilters.decode(many).places.size)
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
            listOf("US" to "United States", "CA" to "Canada", "US-CA" to "California, US", "US-NY" to "New York, US"),
            FilterChoices.places(places),
        )
    }

    @Test
    fun aPickedChoiceIsAlwaysShown() {
        val all = FilterChoices.places(places)
        // The short list, plus New York (picked, past it), plus a place the server no longer lists.
        assertEquals(
            listOf("US", "CA", "US-NY", "GB-LND"),
            FilterChoices.shown(all, setOf("US-NY", "GB-LND"), limit = 2).map { it.first },
        )
        assertEquals(all, FilterChoices.shown(all, emptySet(), limit = null))
    }
}
