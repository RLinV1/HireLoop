package io.github.rlinv1.hireloop.core

import java.time.LocalDate
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertNull
import kotlin.test.assertTrue

class JobFormatTest {
    private val today = LocalDate.of(2026, 12, 15)
    private val base = JobCard(id = "1", title = "SWE Intern", company = "Acme")

    @Test
    fun theCardsFactsInOrder() {
        val card = base.copy(
            location = "San Francisco, California, United States", locationLabel = "San Francisco, CA",
            workStyle = "hybrid", jobType = "internship", startTerm = "Summer 2027",
            salaryMin = 45.0, salaryMax = 55.0, salaryPeriod = "hour", postedAt = "2026-12-12T10:00:00+00:00",
        )
        assertEquals(
            listOf("San Francisco, CA · Hybrid", "Internship · Summer 2027", "$45 to $55 an hour", "Posted 3 days ago"),
            JobFormat.facts(card, today, java.time.ZoneOffset.UTC),
        )
        assertEquals(emptyList(), JobFormat.facts(base, today))
    }

    @Test
    fun experienceAndVisaInTheWebsitesWords() {
        assertEquals(
            listOf("5+ yrs exp · Experienced · No Visa Sponsorship"),
            JobFormat.facts(base.copy(minYearsExperience = 5, experienceLevel = "experienced", sponsorship = "no_sponsorship"), today),
        )
        assertEquals(
            listOf("Internship", "Student · Sponsors Visas"),
            JobFormat.facts(
                base.copy(jobType = "internship", minYearsExperience = 1, experienceLevel = "student", sponsorship = "sponsors"),
                today,
            ),
        )
        assertEquals(
            listOf("New Grad · US Citizens Only"),
            JobFormat.facts(base.copy(minYearsExperience = 0, experienceLevel = "new_grad", sponsorship = "citizens_only"), today),
        )
        assertEquals(emptyList(), JobFormat.facts(base.copy(experienceLevel = "other", sponsorship = "other"), today))
    }

    @Test
    fun theServersExperienceAndVisaAreRead() {
        val card = HireLoopApi.JSON.decodeFromString<JobCard>(
            """{"id":"1","title":"t","company":"c","min_years_experience":3,"experience_level":"experienced","sponsorship":"sponsors"}""",
        )
        assertEquals(listOf("3+ yrs exp · Experienced · Sponsors Visas"), JobFormat.facts(card, today))
    }

    @Test
    fun aCardUsesTheWebsitesWords() {
        val card = base.copy(
            applyUrl = "https://jobs.ashbyhq.com/acme/1", site = "ashby", source = "simplify",
            workStyle = "onsite", jobType = "full_time", postedAt = "2026-12-12",
        )
        assertEquals(listOf("On-Site", "Full-Time", "Posted 3 days ago · Simplify · Ashby"), JobFormat.facts(card, today))
    }

    @Test
    fun pay() {
        assertEquals("$120k to $150k a year", JobFormat.pay(base.copy(salaryMin = 120000.0, salaryMax = 150000.0, salaryPeriod = "year")))
        assertEquals("$92.5k", JobFormat.pay(base.copy(salary = 92500.0)))
        assertEquals("EUR 60k a year", JobFormat.pay(base.copy(salary = 60000.0, salaryCurrency = "EUR", salaryPeriod = "year")))
        assertNull(JobFormat.pay(base))
    }

    @Test
    fun posted() {
        assertEquals("Posted today", JobFormat.posted("2026-12-15", today))
        assertEquals("Posted yesterday", JobFormat.posted("2026-12-14T23:00:00Z", today, java.time.ZoneOffset.UTC))
        assertEquals("Posted Dec 2", JobFormat.posted("2026-12-02", today))
        assertNull(JobFormat.posted("soon", today))
    }

    @Test
    fun postedCountsOnThePhonesOwnCalendar() {
        val newYork = java.time.ZoneId.of("America/New_York")
        // 02:00 UTC on Dec 15 is 21:00 on Dec 14 in New York.
        assertEquals("Posted yesterday", JobFormat.posted("2026-12-15T02:00:00+00:00", today, newYork))
        assertEquals("Posted today", JobFormat.posted("2026-12-15T02:00:00+00:00", today, java.time.ZoneOffset.UTC))
        assertEquals("Posted yesterday", JobFormat.posted("2026-12-15T02:00:00.123456Z", today, newYork))
        // A bare date has no time to move.
        assertEquals("Posted today", JobFormat.posted("2026-12-15", today, newYork))
    }

    @Test
    fun onlyWebAddressesOpen() {
        assertTrue(JobFormat.isWebAddress("https://boards.greenhouse.io/acme/jobs/1"))
        assertFalse(JobFormat.isWebAddress("javascript:alert(1)"))
        assertFalse(JobFormat.isWebAddress("intent://x#Intent;end"))
        assertFalse(JobFormat.isWebAddress(""))
    }
}
