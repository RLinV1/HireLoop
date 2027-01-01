# All Filters is shorter (2027-01-01)

- Raymond asked for it: the Job Site list and the last three sections were too long.
- Job Site uses `SearchPicker`, as Location and Role do. Its new `summary` replaces the picks when every site is picked, or Select All would draw 28 of them.
- The notes under AI Training Gigs and Default Sort are gone; the chips and headings say enough.
- Android and iPhone draw their own filter screens from `shared/app-contract.json`, which did not change. Desktop shows the website.
- Seen on the way: `next dev` 16.5.1 answers 404 for every page outside `(seeker)`, because `(seeker)/@modal` sits at the root. Production builds are fine. `deprecated: { looseRouteMatching: true }` in `next.config.ts` gets round it locally; not fixed here.
