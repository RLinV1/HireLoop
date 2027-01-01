# A quiet moving background behind the home page's loop

- Raymond: the white behind the loop makes the app seem empty; use three.js for a
  dynamic background in that section only.
- First try, folds of silk in the ring's colours: turned down as distracting, with
  odd streaks. It competed with the ring. Never merged.
- Now `dotsScene` (`scenes-3d.ts`): a 24px grid of small grey dots with a slow
  wave that tints them indigo, through the page's own 3D runner. Safari's engine
  and reduced motion get the same dots, still (`.hero-dots` in `landing.css`).
- The dots fade behind the headline and never show inside the loop.
- About 0.8ms a frame at 1920 wide on AMD built-in graphics, drawn alone.
- Checked by drawing it over the live home page in Chrome. Not checked: a real
  phone, Firefox, or the built page before it is deployed.
