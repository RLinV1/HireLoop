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
    fun aCardNamesThePostingsSiteAsTheWebAppDoes() {
        assertEquals("Greenhouse", JobFormat.site("https://boards.greenhouse.io/acme/jobs/1"))
        assertEquals("Workday", JobFormat.site("https://acme.wd5.myworkdayjobs.com/x"))
        assertEquals("Company Site", JobFormat.site("https://careers.acme.com/1"))
        assertEquals("Company Site", JobFormat.site("https://notgreenhouse.io/1"))
        assertNull(JobFormat.site("javascript:alert(1)"))
        assertNull(JobFormat.site(""))
        assertEquals("Posted 3 days ago · Ashby", JobFormat.facts(
            base.copy(applyUrl = "https://jobs.ashbyhq.com/acme/1", postedAt = "2026-12-12"), today,
        ).last())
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
