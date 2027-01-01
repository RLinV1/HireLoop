# Job postings float behind the home page's loop

- Raymond: the white behind the loop makes the app seem empty; use three.js for a
  dynamic background in that section only.
- Turned down, never merged: folds of colour (distracting, odd streaks), then a dot
  grid ("so ai code"). He picked floating postings from three mock-ups; the others
  were a tilted wall of postings (shadcn's 3D marquee) and outlines of the loop.
- `HeroJobs` renders ten example postings. `jobsScene` moves copies of them with
  three.js's `CSS3DRenderer`. Safari's engine and reduced motion keep the still ones.
- Shown from 1280px up; the two beside the headline from 1728px, where there is room.
- Checked by drawing it over the live home page in Chrome. Not checked: Firefox, a
  real phone, or the built page before it is deployed.
