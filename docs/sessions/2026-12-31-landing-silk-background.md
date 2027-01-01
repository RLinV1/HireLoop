# A moving background behind the home page's loop

- Raymond: the white behind the loop makes the app seem empty; use three.js for a
  dynamic background in that section only.
- `silkScene` (`scenes-3d.ts`) draws moving folds in the ring's colours through the
  page's own 3D runner, so it pauses off screen and steps down on slow devices.
  Safari's engine and reduced motion get a still blend (`.hero-silk` in
  `landing.css`).
- Grey shadows looked dirty, so a fold's shadow is a deeper step of its own colour.
- Lowest contrast over 300 moments of motion and mouse positions at six sizes:
  5.28:1 light, 7.92:1 dark ("Already approved?"). Sample where the letters are:
  that line's box is as wide as the page. The silk alone costs about 0.8ms a
  frame on AMD built-in graphics, up to 2560 wide.
- Checked by drawing it over the live home page in Chrome. Not checked: a real
  iPhone, Firefox, or the built page before it is deployed.
