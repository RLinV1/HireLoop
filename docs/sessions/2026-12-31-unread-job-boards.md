# 2026-12-31: Why iCIMS and some Workday boards are not read

- Raymond asked about Scrape Health's iCIMS 0 of 317 and Workday 1,603 of 1,770.
- **iCIMS cannot be read by anyone now.** iCIMS took its customers' sites offline on 2026-12-17; none of the 317 hosts has an address. Nothing here can bring them back. The boards are asked again within a day, so they fill in by themselves when iCIMS returns.
- **Workday:** of the 167, 148 forbid bots in robots.txt, 15 are closed to the public, 3 are too large and 1 failed on a count 2 over its list. Only that last one was ours to fix (`scraper/docs/workday.md`, "Why boards stay unread").
- Two faults found on the way: boards that no longer exist counted as read, and a refused robots.txt counted as "no rules", so four forbidden boards were read once each.

**Decided:** Scrape Health counts a board as read only if its newest answer is not "gone" or "robots.txt", and lists the causes. So Workday's number goes down after the deploy, which is the honest one. The four boards' stored jobs were not removed.

**Not checked:** Corewell Health was not read live with the new rule (Workday refused most requests that day). The new numbers show on the live site only after the deploy, and "gone" fills in over about a day, as each board is asked again.

**Left:** about 44 gone Workday boards (Dell, Comcast, Netflix and others) probably moved to a new address; discovery could find it. Also, a robots.txt refused by Workday now takes up to six tries, so compare `boards_deferred` before and after the deploy.
