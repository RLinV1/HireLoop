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
        val read = DeckFilters.decode("work_style=moon&job_type=internship&experience=student&visa=maybe&junk&=x&location=US-CA")
        assertEquals(DeckFilters(jobTypes = setOf("internship")), read)
    }
}
