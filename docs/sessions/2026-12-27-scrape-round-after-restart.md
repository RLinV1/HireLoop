# A deploy no longer costs the live site a scraping round

- The live jobs service restarted at 18:41 UTC while the stopped round's lock ran until 19:09. It read 0 boards and planned its next round three hours later.
- A round that finds the lock taken now tries again every five minutes (`job_refresh.LEASE_RETRY_SECONDS`).
- A deploy still ends the round it interrupts. The boards that round had not reached wait for the next one.
