# Refused Workday boards get another try in the same round

- Workday's bot check turns the live server away in spells of minutes. A board that refused used to wait three hours for the next round. Now the refused boards are asked again after 3 minutes, up to three more times (`_read_boards` in `backend/app/scraper/worker.py`).

**Decided:** Raymond said yes to the extra requests. They stay inside the 12 minutes a round already gives Workday, at the same pace, and each try still stops at 25 refusals in a row from one data center. Still no proxies, copied headers or browser imitation.

**Left:** how much it helps is not measured. Compare `boards_deferred` and Workday's boards read in the jobs log before and after; if a few days show no gain, take it out.
