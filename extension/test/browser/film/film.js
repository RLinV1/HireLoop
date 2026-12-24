import { SCENES, FILL, LENGTH } from "/cues.mjs";

const INK = "#0e1320";
const INDIGO = "#4b3df5";
const MINT = "#7ef0c4";
const LILAC = "#dcd8ff";
const WHITE = "#ffffff";
const shots = await (await fetch("/shots/shots.json")).json();
const wanted = new URLSearchParams(location.search).get("scenes")?.split(",") ?? SCENES.map((s) => s.id);

const clamp = (n, a = 0, b = 1) => Math.min(b, Math.max(a, n));
const lerp = (a, b, p) => a + (b - a) * p;
const ease = {
  linear: (p) => p,
  out: (p) => 1 - (1 - p) ** 5,
  in: (p) => p ** 4,
  io: (p) => (p < 0.5 ? 16 * p ** 5 : 1 - (-2 * p + 2) ** 5 / 2),
  soft: (p) => (p < 0.5 ? 2 * p * p : 1 - (-2 * p + 2) ** 2 / 2),
  back: (p) => 1 + 2.4 * (p - 1) ** 3 + 1.4 * (p - 1) ** 2,
};
const ramp = (t, from, long, how = "out") => ease[how](clamp((t - from) / long));
function keys(t, list) {
  if (t <= list[0][0]) return list[0][1];
  for (let i = 1; i < list.length; i += 1) {
    const [end, to, how = "io"] = list[i];
    if (t > end) continue;
    const [start, from] = list[i - 1];
    const p = ease[how](clamp((t - start) / (end - start)));
    return Array.isArray(to) ? to.map((v, n) => lerp(from[n], v, p)) : lerp(from, to, p);
  }
  return list.at(-1)[1];
}

function el(parent, cls = "", style = {}, html = "") {
  const node = document.createElement("div");
  node.className = cls;
  Object.assign(node.style, style);
  node.innerHTML = html;
  parent.appendChild(node);
  return node;
}
const show = (node, on) => { node.style.visibility = on ? "visible" : "hidden"; };
const pictures = new Set();
function pic(parent, name, rect, { round = 0, lift = false } = {}) {
  const shot = shots[name];
  const [x, y, w, h] = rect ?? [0, 0, shot.width, shot.height];
  const node = el(parent, `pic${lift ? " lift" : ""}`, { width: `${w}px`, height: `${h}px`, borderRadius: `${round}px` });
  const layers = [];
  const near = shot.close;
  if (near && near[0] < x + w && x < near[0] + near[2] && near[1] < y + h && y < near[1] + near[3]) layers.push([`/shots/${name}-close.png`, near]);
  layers.push([`/shots/${name}.png`, [0, 0, shot.width, shot.height]]);
  layers.forEach(([url]) => pictures.add(url));
  node.style.backgroundImage = layers.map(([url]) => `url("${url}")`).join(",");
  node.style.backgroundSize = layers.map(([, r]) => `${r[2]}px ${r[3]}px`).join(",");
  node.style.backgroundPosition = layers.map(([, r]) => `${r[0] - x}px ${r[1] - y}px`).join(",");
  node.at = [x, y];
  if (rect) node.style.transform = `translate(${x}px, ${y}px)`;
  return node;
}
const world = (parent, w, h, kind = "world") => el(parent, kind, { width: `${w}px`, height: `${h}px` });
function look(node, [fx, fy, s, rx = 0, ry = 0, rz = 0, cx = 960, cy = 540, z = 0]) {
  const zoom = s <= 0.8 ? 1 : s <= 1.45 ? 2 : s <= 2.2 ? 3 : 4;
  node.style.zoom = zoom;
  node.style.transform = `translate3d(${cx / zoom}px, ${cy / zoom}px, ${z / zoom}px) rotateX(${rx}deg) rotateY(${ry}deg) rotateZ(${rz}deg) scale3d(${s / zoom}, ${s / zoom}, ${1 / zoom}) translate(${-fx}px, ${-fy}px)`;
}
function put(node, x, y, z = 0, s = 1, more = "") {
  node.style.transform = `translate3d(${x}px, ${y}px, ${z}px) ${more} scale(${s})`;
}
function where(parent, x, y) {
  parent.pin ??= el(parent, "", { width: "0", height: "0" });
  parent.pin.style.transform = `translate(${x}px, ${y}px)`;
  const box = parent.pin.getBoundingClientRect();
  return [box.left, box.top];
}

function big(parent, lines, { x, y, size, color = WHITE, align = "left", weight }) {
  const node = el(parent, "big", { left: `${x}px`, top: `${y}px`, fontSize: `${size}px`, color, textAlign: align, ...(weight ? { fontWeight: weight } : {}) });
  if (align === "center") Object.assign(node.style, { width: "1920px", left: "0" });
  const spans = lines.flatMap((line) => {
    const row = el(node, "line");
    return line.split(" ").map((word) => {
      const span = document.createElement("span");
      span.textContent = word;
      row.append(span, " ");
      return span;
    });
  });
  return (t, from, to = 999) => {
    show(node, t >= from && t < to + 0.4);
    spans.forEach((span, i) => {
      const up = ramp(t, from + i * 0.07, 0.6);
      const off = ramp(t, to + i * 0.02, 0.35, "in");
      span.style.transform = `translateY(${(1 - up) * 115 - off * 120}%) rotate(${(1 - up) * 9}deg)`;
    });
  };
}
function slab(parent, lines, { x = 96, bottom = 84, size = 66, bg = INK, color = WHITE, then = [MINT, INK], right = false } = {}) {
  const node = el(parent, "slab", { left: right ? "auto" : `${x}px`, right: right ? `${x}px` : "auto", top: "auto", bottom: `${bottom}px`, fontSize: `${size}px` });
  const rows = lines.map((line, i) => {
    const row = el(node, "", { background: i % 2 ? then[0] : bg, color: i % 2 ? then[1] : color, ...(right ? { marginLeft: "auto" } : {}) });
    const span = document.createElement("span");
    span.textContent = line;
    row.appendChild(span);
    return [row, span];
  });
  return (t, from, to) => {
    show(node, t >= from && t < to + 0.35);
    rows.forEach(([row, span], i) => {
      const a = ramp(t, from + i * 0.12, 0.55);
      const b = ramp(t, to + i * 0.05, 0.3, "in");
      row.style.clipPath = right ? `inset(0 ${b * 100}% 0 ${(1 - a) * 100}%)` : `inset(0 ${(1 - a) * 100}% 0 ${b * 100}%)`;
      span.style.transform = `translateX(${(1 - a) * (right ? 120 : -120)}px)`;
    });
  };
}
function ghost(parent, word, color, y, from, speed = -90) {
  const node = el(parent, "ghost", { color }, word);
  return (t, x = 60) => put(node, x + (t - from) * speed, y);
}
function pointer(parent) {
  const node = el(parent, "", {}, `<svg width="74" height="90" viewBox="0 0 37 45" style="display:block;filter:drop-shadow(0 8px 10px rgb(14 19 32 / .4))"><path d="M3 2l29 21-13 2 8 15-7 3-7-15-10 9z" fill="${INK}" stroke="#fff" stroke-width="3" stroke-linejoin="round"/></svg>`);
  el(node, "tag", { position: "absolute", left: "62px", top: "66px" }, "You");
  const ring = el(parent, "dot", { width: "150px", height: "150px", background: "none", border: `10px solid ${INDIGO}` });
  return (t, path, clicks, [from, to], ringColor = INDIGO) => {
    show(node, t >= from && t < to);
    const [x, y] = keys(t, path);
    const click = clicks.find((c) => t >= c - 0.12 && t < c + 0.5);
    const press = click ? 1 - 0.2 * Math.sin(Math.PI * clamp((t - click + 0.12) / 0.28)) : 1;
    put(node, x - 4, y - 3, 0, press);
    const grow = click ? clamp((t - click) / 0.45) : 0;
    show(ring, t >= from && t < to && grow > 0 && grow < 1);
    ring.style.borderColor = ringColor;
    ring.style.opacity = 1 - grow;
    ring.style.transform = `translate(${x - 75}px, ${y - 75}px) scale(${0.15 + ease.out(grow)})`;
    ring.style.transformOrigin = "75px 75px";
  };
}
function mark(parent, size) {
  const node = el(parent, "", { width: `${size}px`, height: `${size}px` }, `<svg width="${size}" height="${size}" viewBox="0 0 100 100" style="display:block;overflow:visible">
    <rect width="100" height="100" rx="26" fill="${WHITE}"/><path d="M73.6 39A26 26 0 1 1 47.7 24.1" fill="none" stroke="${INDIGO}" stroke-width="11.5" stroke-linecap="round" pathLength="100" stroke-dasharray="100 200"/><circle r="7.5" fill="#21c98f"/></svg>`);
  const [rect] = node.getElementsByTagName("rect");
  const [arc] = node.getElementsByTagName("path");
  const [dot] = node.getElementsByTagName("circle");
  return Object.assign(node, {
    draw(t, from, { card = WHITE, line = INDIGO, spot = "#21c98f" } = {}) {
      const pop = ramp(t, from, 0.5, "back");
      rect.setAttribute("fill", card);
      arc.setAttribute("stroke", line);
      dot.setAttribute("fill", spot);
      rect.style.transform = `translate(50px, 50px) scale(${Math.max(0, pop)}) translate(-50px, -50px)`;
      const p = ramp(t, from + 0.12, 0.85, "io");
      arc.setAttribute("stroke-dashoffset", 100 - 100 * p);
      arc.style.visibility = p > 0.004 ? "visible" : "hidden";
      const angle = lerp(-26, 334 - 33.5, p) * (Math.PI / 180);
      const land = ramp(t, from + 0.9, 0.4, "back");
      const orbit = [49.8 + 26 * Math.cos(angle), 49.6 + 26 * Math.sin(angle)];
      dot.setAttribute("cx", lerp(orbit[0], 63, land));
      dot.setAttribute("cy", lerp(orbit[1], 27.5, land));
      show(dot, t >= from + 0.1);
    },
  });
}

const build = {
  hook(root) {
    root.style.background = INK;
    const words = [["Search.", INK, WHITE], ["Apply.", INDIGO, WHITE], ["Repeat.", MINT, INK], ["Repeat.", WHITE, INK]].map(([word, bg, color], i) => {
      const card = el(root, "", { inset: 0, width: "1920px", height: "1080px", background: bg, color, display: "grid", placeItems: "center" });
      const text = el(card, "big", { position: "static", fontSize: "430px", transformOrigin: "50% 50%" }, word);
      return (t) => {
        const from = i * 0.5;
        show(card, t >= from && t < from + 0.5);
        const p = ramp(t, from, 0.5);
        text.style.transform = `scale(${lerp(1.5, 1, p)}) rotate(${(i % 2 ? 1 : -1) * (1 - p) * 6}deg)`;
      };
    });
    const space = world(root, 0, 0);
    const cards = [];
    for (let ring = 0; ring < 16; ring += 1) {
      for (let k = 0; k < 7; k += 1) {
        const node = pic(space, "jobs", [288, 196 + 260 * ((ring * 3 + k) % 7), 944, 248], { round: 14 });
        cards.push({ node, ring, angle: (k / 7) * 360 + ring * 17 });
      }
    }
    const line = big(root, ["Job search", "is a loop."], { y: 355, size: 176, align: "center" });
    const second = big(root, ["Close it."], { y: 700, size: 170, align: "center" });
    const logo = mark(root, 330);
    return (t) => {
      words.forEach((f) => f(t));
      show(space, t >= 2 && t < 6.6);
      look(space, [0, 0, 1, 0, 0, (t - 2) * 9]);
      const flight = keys(t, [[2, 0], [6, 5200, "linear"]]);
      const pull = ramp(t, 5.9, 0.6, "in");
      for (const { node, ring, angle } of cards) {
        const z = -7600 + ring * 560 + flight;
        const radius = lerp(1180, 0, pull);
        show(node, t >= 2 && t < 6.6 && z < 1500 && (z > -2500 || pull > 0));
        node.style.opacity = Math.max(pull, clamp((z + 2500) / 900)) * clamp((1500 - z) / 500);
        node.style.transform = `rotateZ(${angle + pull * 160}deg) translate3d(0, ${radius}px, ${lerp(z, -600, pull)}px) rotateX(${lerp(78, 0, pull)}deg) scale(${lerp(0.92, 0.02, pull)}) translate(-472px, -124px)`;
      }
      line(t, 2.5, 5.7);
      logo.draw(t, 6.45);
      show(logo, t >= 6.45);
      put(logo, 795, 300);
      second(t, 6.8);
    };
  },

  find(root) {
    root.style.background = INDIGO;
    const back = ghost(root, "FIND&nbsp;FIND&nbsp;FIND", "#5b4ef8", 250, 7.5);
    const space = world(root, 1440, 2200);
    pic(space, "jobs", null, { round: 14, lift: true });
    const cards = Array.from({ length: 7 }, (_, i) => pic(space, "jobs", [288, 196 + 260 * i, 944, 248], { round: 14, lift: true }));
    const one = slab(root, ["Job postings from the last two weeks,", "all on one page"]);
    const two = slab(root, ["Ranked by how well", "they match your resume"]);
    const three = slab(root, ["And it says why"], { bg: MINT, color: INK });
    const hand = pointer(root);
    const [x, y] = shots.jobs.rects.card1;
    return (t) => {
      back(t);
      const drift = Math.sin(t * 0.9);
      look(space, keys(t, [
        [7.6, [760, 2050, 1.25, 58, 0, -30, 960, 540]],
        [11.7, [760, 640, 1.35, 44, 0, -20, 1000, 520], "soft"],
        [12.6, [x + 472, y + 124, 1.78, 0, -7, 0, 960, 470]],
        [14.75, [x + 472, y + 130, 1.84, 0, 5, 0, 960, 470], "soft"],
        [15.5, [x + 815, y + 124, 3.7, 0, -9, 1.5, 1150, 500]],
        [17.6, [x + 815, y + 124, 3.9, 0, 5, 0, 1150, 500], "soft"],
        [18.4, [x + 440, y + 170, 2.5, 6, 6, -1, 960, 560]],
        [20.5, [x + 440, y + 176, 2.6, 4, -2, 0, 960, 560], "soft"],
      ]).map((v, i) => (i === 5 && t < 11 ? v + drift : v)));
      cards.forEach((card, i) => {
        const high = keys(t, [[8 + (6 - i) * 0.28, 0], [8.5 + (6 - i) * 0.28, 120, "back"], [11.7, 70, "soft"], [12.4, i ? 0 : 26]]);
        put(card, card.at[0], card.at[1], high + 0.5);
      });
      one(t, 8.9, 11.6);
      two(t, 12.4, 14.6);
      three(t, 15.4, 17.5);
      const [tx, ty] = where(space, 735, 412);
      hand(t, [[17.9, [2050, 1150]], [18.75, [tx, ty], "soft"], [20.5, [tx, ty]]], [18.9], [17.9, 20.4], WHITE);
    };
  },

  tailor(root) {
    root.style.background = MINT;
    const back = ghost(root, "TAILOR&nbsp;TAILOR", "#6be3b5", 250, 19.5);
    const pick = pic(root, "pick", null, { round: 14, lift: true });
    const board = world(root, 1440, 900);
    pic(board, "keywords-0", null, { round: 14, lift: true });
    const order = ["FastAPI", "Docker", "Redis", "CI/CD", "REST APIs"];
    const pops = order.map((name) => pic(board, "keywords-5", shots["keywords-0"].rects[name].map((v, n) => v + [-1, -1, 2, 2][n]), { round: 22, lift: true }));
    const busy = pic(board, "running", null, { round: 14 });
    const review = world(root, 1440, 900);
    pic(review, "review", null, { round: 14, lift: true });
    const LINES = [[190, 528, 610, 20], [190, 547, 544, 20], [190, 760, 480, 20]];
    const lines = LINES.map((r) => pic(review, "review", r, { round: 4, lift: true }));
    const flip = world(root, 942, 376);
    const [px, py] = shots["ats-before"].rects.panel;
    const faces = ["ats-before", "ats-after"].map((name, i) => {
      const face = pic(flip, name, [px - 20, py + 176, 942, 376], { round: 12, lift: true });
      face.style.backfaceVisibility = "hidden";
      face.style.transform = i ? "translate(0,0) translate(471px,0) rotateY(180deg) translate(-471px,0)" : "none";
      return face;
    });
    const score = el(root, "big", { fontSize: "430px", color: INK });
    const label = big(root, ["ATS score"], { x: 0, y: 0, size: 96, color: INK });
    const zero = slab(root, ["Now fit your resume", "to that one job"]);
    const one = slab(root, ["Pick only the skills", "you have really used"]);
    const two = slab(root, ["AI rewords your bullets.", "You keep or undo each change."]);
    const three = slab(root, ["Scored on your own server"], { bg: INDIGO });
    const hand = pointer(root);
    return (t) => {
      back(t);
      show(pick, t < 22.7);
      look(pick, keys(t, [[19.7, [720, 450, 1.1, 0, -65, 8, 2100, 540]], [20.7, [745, 400, 1.3, 0, -8, 0, 960, 560], "out"], [21.9, [745, 400, 1.35, 0, -4, 0, 960, 560], "linear"], [22.6, [745, 400, 1.3, 0, 50, 0, -1500, 560], "in"]]));
      show(board, t >= 22.2 && t < 26.75);
      look(board, keys(t, [
        [22.2, [560, 340, 1.5, 0, -55, 0, 3300, 540]], [23, [530, 330, 1.95, 6, 9, -2, 960, 500], "out"], [24.7, [560, 335, 2.02, 4, 4, -1, 960, 500], "linear"],
        [25.15, [1010, 200, 2, 0, -8, 1, 960, 400]], [25.5, [1010, 200, 2.02, 0, -8, 1, 960, 400], "linear"], [26, [720, 460, 2.1, 0, 0, 0, 960, 540]], [26.6, [720, 470, 3.6, 0, 0, 14, 960, 540], "in"],
      ]));
      const ticks = [23.5, 23.75, 24, 24.25, 24.5];
      pops.forEach((p, i) => {
        const age = t - ticks[i];
        show(p, age >= 0 && t < 26.75);
        const up = Math.sin(Math.PI * clamp(age / 0.55));
        put(p, p.at[0], p.at[1], 0.5 + up * 90);
        p.style.boxShadow = up > 0.02 ? "" : "none";
      });
      show(busy, t >= 25.4 && t < 26.75);
      busy.style.transform = "translateZ(2px)";
      busy.style.opacity = ramp(t, 25.4, 0.2);
      show(review, t >= 26.5 && t < 32.4);
      look(review, keys(t, [
        [26.5, [495, 480, 0.4, 0, 0, -14, 960, 540]], [27.3, [500, 470, 1.55, 14, -10, 2, 960, 560], "out"], [28, [500, 500, 1.65, 10, -8, 1, 960, 560], "linear"],
        [28.4, [505, 545, 2.36, 5, -6, 0, 960, 440]], [30, [508, 560, 2.42, 5, 5, 0, 960, 440], "linear"], [30.4, [500, 730, 2.4, 5, 7, 0, 960, 480]], [31.7, [505, 735, 2.45, 5, 2, 0, 960, 480], "linear"], [32.3, [490, 735, 2.4, 0, 60, 0, -1900, 480], "in"],
      ]));
      const at = [28.25, 29.25, 30.25];
      lines.forEach((node, i) => {
        const h = keys(t, [[at[i], 0], [at[i] + 0.35, 60, "back"], [at[i] + 0.85, 60], [at[i] + 1.15, 0]]);
        show(node, t >= at[i] && t < 32.4);
        put(node, node.at[0], node.at[1], h + 0.5);
        node.style.boxShadow = h > 0.5 ? `0 0 0 2px ${INDIGO}, 0 ${h / 3}px ${h / 2}px rgb(14 19 32 / .3)` : "none";
      });
      show(flip, t >= 31.8);
      const turn = ramp(t, 33.55, 0.9, "io") * 180;
      look(flip, [471, 188, ...keys(t, [[31.8, [1.2, 0, -70, 0, 2700, 540]], [32.6, [1.2, 5, -14, 1, 1290, 480], "out"], [36.4, [1.23, 3, -6, 0, 1290, 480], "linear"]]).map((v, i) => (i === 2 ? v + turn : v))]);
      faces.forEach((f) => show(f, t >= 31.8));
      show(score, t >= 32);
      const n = Math.round(keys(t, [[33.6, 68], [34.4, 89, "soft"]]));
      if (score.textContent !== String(n)) score.textContent = n;
      const bump = t > 34 ? 1 + 0.12 * Math.sin(Math.PI * clamp((t - 34.3) / 0.35)) : 1;
      score.style.color = n > 80 ? INDIGO : INK;
      put(score, 90, lerp(1200, 290, ramp(t, 32, 0.7)), 0, bump);
      label(t, 32.2);
      label.node ??= root.querySelectorAll(".big")[1];
      put(label.node, 110, 190);
      zero(t, 20.2, 21.9);
      one(t, 22.9, 25);
      two(t, 27.3, 31.6);
      three(t, 34.3, 35.7);
      const next = where(pick, 1352, 114);
      const run = where(board, 1323, 114);
      if (t < 22.7) hand(t, [[21, [1500, 1200]], [21.8, next, "soft"], [22.7, next]], [21.9], [21, 22.15]);
      else hand(t, [[24.6, [1700, 1200]], [25.1, run, "soft"], [27, run]], [25.2], [24.6, 25.5]);
    };
  },

  apply(root) {
    root.style.background = INK;
    const back = ghost(root, "AUTO&nbsp;APPLY&nbsp;AUTO", "#171e30", 250, 35.5);
    const queue = world(root, 1440, 900, "sheet");
    pic(queue, "queue-picked", null, { round: 14, lift: true });
    const going = pic(queue, "queue-running", null, { round: 14 });
    const FIELDS = ["first_name", "last_name", "email", "phone", "resume", "linkedin", "github", "school", "auth", "sponsor"];
    const grown = (id, [x, y, w, h]) => (id === "resume" ? [x - 5, y - 32, w + 10, h + 38] : [x - 5, y - 5, w + 10, h + 10]);
    const forms = [4, 3, 2, 1].map((n) => {
      const space = world(root, 1020, 1377, "sheet");
      pic(space, `form-${n}-empty`, null, { round: 14, lift: true });
      const rects = shots[`form-${n}-filled`].rects;
      const parts = FIELDS.map((id) => pic(space, `form-${n}-filled`, grown(id, rects[id])));
      const ask = pic(space, `form-${n}-filled`, grown("why", rects.why));
      return { n, space, rects, parts, ask };
    });
    const main = forms.at(-1);
    const why = main.rects.why;
    const button = pic(main.space, "form-1-button", grown("why", why));
    const letters = Array.from({ length: 4 }, (_, i) => pic(main.space, "form-1-drafted", [why[0] + 8, why[1] + 11 + i * 22.5, why[2] - 16, 22.5]));
    const drafted = pic(main.space, "form-1-drafted", [why[0] - 12, why[1] - 6, why[2] + 24, why[3] + 34]);
    const sent = pic(main.space, "form-1-done", null, { round: 14 });
    const helper = el(main.space, "dot", { width: "20px", height: "20px", boxShadow: "0 0 0 5px rgb(126 240 196 / .35)" });
    const trail = Array.from({ length: 6 }, () => el(main.space, "dot", { width: "20px", height: "20px" }));
    const panel = pic(root, "panel", [0, 0, 420, 700], { round: 14, lift: true });
    const say = pic(root, "panel", [80, 298, 262, 29], { round: 5, lift: true });
    const one = slab(root, ["Queue the jobs you like"], { bg: MINT, color: INK });
    const two = slab(root, ["Auto Apply opens the forms", "and fills them for you"], { bg: MINT, color: INK, then: [INDIGO, WHITE] });
    const three = slab(root, ["Every field, from your own profile"], { bg: MINT, color: INK, bottom: 60 });
    const four = slab(root, ["AI drafts the hard questions.", "You edit."], { bg: INDIGO, then: [WHITE, INK], bottom: 60 });
    const stop = big(root, ["Then", "it stops."], { x: 100, y: 170, size: 170 });
    const you = big(root, ["You read it.", "You press", "Submit."], { x: 100, y: 580, size: 104, color: MINT });
    const hand = pointer(root);
    const times = FIELDS.map((_, i) => FILL.first + Math.min(i, FILL.count - 0.5) * FILL.step);
    const route = [[42.4, [510, 250]], ...FIELDS.flatMap((id, i) => {
      const [x, y, w, h] = main.rects[id];
      return [[times[i], [x - 4, y + h / 2], "soft"], [times[i] + 0.24, [x + w + 4, y + h / 2], "soft"]];
    })].sort((a, b) => a[0] - b[0]);
    const fly = [[41.5, [510, 688, 0.6, 4, 0, 0, 960, 560]], [42.5, [510, 372, 2.62, 5, -7, 1, 960, 470]],
      [43.6, [505, 385, 2.62, 5, -5, 0.6, 960, 470], "linear"], [44.6, [515, 520, 2.62, 4, 4, 0, 960, 500]], [45.9, [512, 600, 2.62, 3, 6, -0.6, 960, 500], "linear"],
      [46.6, [510, 860, 2.6, 3, -3, 0, 960, 500]], [47.6, [508, 930, 2.62, 3, -5, 0, 960, 520], "linear"], [48.2, [510, 1110, 2.6, 2, 0, 0, 960, 470]], [50.5, [510, 1125, 2.66, 0, 4, 0, 960, 470], "linear"],
      [51.1, [510, 688, 0.72, 0, -12, 1, 1190, 540], "out"], [52.6, [510, 700, 0.74, 0, -9, 0, 1190, 540], "linear"], [53.2, [510, 1130, 1.25, 0, -4, 0, 1400, 560]], [53.55, [510, 1130, 1.26, 0, -4, 0, 1400, 560], "linear"], [53.95, [510, 420, 1.24, 0, 0, 0, 1400, 540], "out"], [56.5, [510, 420, 1.27, 0, 3, 0, 1400, 540], "linear"]];
    const fan = { 4: [1560, -20, 6, 38.5], 3: [1240, -7, 2, 38.75], 2: [680, 7, -2, 39], 1: [360, 20, -6, 39.25] };
    return (t) => {
      back(t);
      show(queue, t < 38.9);
      look(queue, keys(t, [[35.7, [700, 300, 0.9, 50, 0, 20, 960, 1500]], [36.7, [620, 330, 1.5, 10, 9, -2, 960, 480], "out"], [37.8, [590, 330, 1.62, 6, 5, -1, 960, 480], "linear"], [38.2, [590, 330, 1.62, 6, 5, -1, 960, 480], "linear"], [38.85, [720, 320, 0.7, 70, 0, 0, 960, -900], "in"]]));
      show(going, t >= 38 && t < 38.9);
      for (const f of forms) {
        const [cx, ry, rz, from] = fan[f.n];
        const p = ramp(t, from, 0.75, "back");
        const leave = ramp(t, 41.5, 0.6, "in");
        show(f.space, t >= from && (f.n === 1 || t < 42.2));
        const rest = [510, 688, 0.62, 4, lerp(80, ry, p), rz, cx, lerp(1900, 520 + Math.sin(t * 1.6 + f.n) * 10, p), f.n === 1 || f.n === 4 ? 0 : 160];
        if (f.n === 1) {
          const dive = ramp(t, 41.5, 1, "io");
          const to = keys(Math.max(t, 42.5), fly);
          look(f.space, rest.map((v, i) => lerp(v, to[i] ?? 0, dive)));
        } else look(f.space, rest.map((v, i) => (i === 6 ? v + leave * (v > 960 ? 1500 : -1500) : v)));
        f.parts.forEach((part, i) => {
          const start = f.n === 1 ? times[i] : from + 0.55 + i * 0.13;
          const q = ramp(t, start, f.n === 1 ? 0.26 : 0.2, "soft");
          show(part, q > 0 && t >= from && (f.n === 1 || t < 42.2));
          part.style.clipPath = `inset(0 ${(1 - q) * 100}% 0 0)`;
        });
        show(f.ask, t >= (f.n === 1 ? 47.6 : from + 1.9) && t < (f.n === 1 ? 49 : 42.2));
      }
      const live = t >= 39.25;
      show(button, t >= 47.6 && t < 49);
      letters.forEach((row, i) => {
        const q = ramp(t, 49 + i * 0.36, 0.38, "linear");
        show(row, q > 0 && t < 50.6);
        row.style.clipPath = `inset(0 ${(1 - q) * 100}% 0 0)`;
      });
      show(drafted, t >= 50.5 && t < 53.55 && live);
      show(sent, t >= 53.55);
      const spot = (time) => keys(time, route);
      const working = t >= 42.2 && t < 47.75;
      show(helper, working);
      const [hx, hy] = spot(t);
      put(helper, hx - 10, hy - 10, 3);
      trail.forEach((dot, i) => {
        show(dot, working);
        const [ax, ay] = spot(t - (i + 1) * 0.022);
        dot.style.opacity = 0.5 - i * 0.075;
        put(dot, ax - 10, ay - 10, 2, 1);
      });
      show(panel, t >= 50.7 && t < 53.25);
      const side = keys(t, [[50.7, [210, 350, 1.2, 0, 60, 0, 2400, 540]], [51.3, [210, 350, 1.25, 0, -8, 0, 1640, 540], "out"], [52.95, [210, 350, 1.27, 0, -5, 0, 1640, 540], "linear"], [53.25, [210, 350, 1.27, 0, 40, 0, 2500, 540], "in"]]);
      look(panel, side);
      show(say, t >= 51.3 && t < 53);
      const [sx, sy] = where(panel, 210, 313);
      say.style.outline = `1.5px solid ${INDIGO}`;
      look(say, [131, 14.5, keys(t, [[51.3, 1.27], [51.6, 2.7, "back"], [52.85, 2.75, "linear"], [53, 1.27]]), 0, 0, 0, sx - 130, sy]);
      one(t, 36.6, 38.1);
      two(t, 39.7, 41.5);
      three(t, 43, 47.3);
      four(t, 48.6, 50.5);
      stop(t, 51, 55.4);
      you(t, 52, 55.4);
      const press = where(main.space, 510, 1292);
      if (t < 39) {
        const go = where(queue, 288, 212);
        hand(t, [[36.9, [300, 1200]], [37.75, go, "soft"], [39, go]], [37.9], [36.9, 38.3]);
      } else if (t < 50) {
        const ai = where(main.space, 760, 1076);
        hand(t, [[47.7, [1700, 1200]], [48.3, ai, "soft"], [50, ai]], [48.4], [47.7, 48.95]);
      } else hand(t, [[52.7, [1500, 1250]], [53.3, press, "soft"], [53.6, press]], [53.4], [52.7, 53.62], MINT);
    };
  },

  track(root) {
    root.style.background = LILAC;
    const back = ghost(root, "TRACK&nbsp;TRACK", "#cec8ff", 250, 55.5);
    const space = world(root, 1440, 1000);
    const boards = [0, 1, 2, 3].map((n) => pic(space, `track-${n}`, null, { round: 14, lift: n === 0 }));
    const spots = [0, 1, 2, 3].map((n) => shots[`track-${n}`].rects.card);
    const slots = ["#f0edff", "#fdf0cf", "#e2f6ee"].map((bg, i) => {
      const [x, y, w, h] = spots[i + 1];
      return Object.assign(el(space, "", { width: `${w + 4}px`, height: `${h + 4}px`, background: bg, border: `3px dashed ${INDIGO}`, borderRadius: "10px" }), { spot: [x - 2, y - 2] });
    });
    const cards = [0, 1, 2, 3].map((n) => pic(space, `track-${n}`, spots[n], { round: 10, lift: true }));
    const confetti = Array.from({ length: 34 }, (_, i) => el(root, "", { width: `${14 + (i % 3) * 8}px`, height: `${14 + (i % 3) * 8}px`, background: [INDIGO, MINT, WHITE, INK][i % 4], borderRadius: i % 2 ? "50%" : "3px" }));
    const one = slab(root, ["Every application, on one board"]);
    const two = slab(root, ["Follow each one", "all the way to the offer"], { bg: INDIGO, then: [INK, WHITE] });
    const sent = slab(root, ["Submitted? It moves", "to Applied by itself"]);
    const jumps = [58.5, 62.6, 63.7];
    const long = 0.8;
    return (t) => {
      back(t);
      look(space, keys(t, [
        [55.7, [720, 520, 0.5, 62, 0, 34, 960, 900]], [56.9, [700, 520, 1.15, 26, -14, 6, 960, 540], "out"], [58.2, [640, 540, 1.25, 22, -10, 4, 960, 540], "linear"],
        [59.3, [500, 440, 1.95, 10, 7, -1, 960, 500]], [61.8, [520, 410, 2.02, 6, 3, 0, 960, 500], "linear"], [62.8, [700, 400, 1.75, 10, -6, 1, 960, 480]], [64.4, [900, 380, 2, 6, 6, -1, 960, 480]], [66.4, [900, 380, 2.06, 4, 2, 0, 960, 480], "linear"],
      ]));
      const n = jumps.filter((j) => t >= j).length;
      boards.forEach((b, i) => { show(b, i === n || i === 0); put(b, 0, 0, i ? 0.5 : 0); });
      slots.forEach((s, i) => {
        show(s, t >= jumps[i] && t < jumps[i] + long);
        put(s, ...s.spot, 1);
      });
      cards.forEach((c, i) => {
        const go = i ? jumps[i - 1] : null;
        const p = go ? ramp(t, go, long, "io") : 0;
        show(c, i === n && n > 0 && t < go + long + 0.5);
        if (!go) return;
        const [ax, ay] = spots[i - 1];
        const [bx, by] = spots[i];
        const arc = Math.sin(Math.PI * p);
        put(c, lerp(ax, bx, p), lerp(ay, by, p), arc * 260 + 2, 1, `rotateZ(${arc * 7}deg) rotateY(${arc * -18}deg)`);
        c.style.boxShadow = arc > 0.02 ? "" : "none";
      });
      const [ox, oy] = where(space, spots[3][0] + 114, spots[3][1] + 80);
      confetti.forEach((c, i) => {
        const age = t - 64.5;
        show(c, age > 0 && age < 1.8);
        const a = i * 2.399;
        const v = 420 + ((i * 97) % 380);
        const far = v * (1 - Math.exp(-3 * age)) * 1.3;
        put(c, ox + Math.cos(a) * far * 1.3, oy + Math.sin(a) * far + 420 * age * age, 0, clamp(1.8 - age), `rotate(${age * 300 + i * 40}deg)`);
      });
      one(t, 57, 58.35);
      sent(t, 59.4, 61.8);
      two(t, 62.4, 65.6);
    };
  },

  yours(root) {
    root.style.background = INK;
    const lead = big(root, ["Open source.", "On your machine."], { x: 96, y: 96, size: 172 });
    const shell = el(root, "mono", { width: "1728px", height: "150px", background: "#1a2236", borderRadius: "22px", fontSize: "41px", padding: "47px 48px", color: WHITE, whiteSpace: "pre" });
    const COMMAND = "docker compose -f selfhost/docker-compose.yml up -d --build --wait";
    const caret = el(root, "", { width: "22px", height: "50px", background: MINT });
    const PARTS = [["Web app", INDIGO, WHITE], ["API", MINT, INK], ["Postgres", WHITE, INK], ["Job scraper", INDIGO, WHITE], ["Local AI", MINT, INK]];
    const blocks = PARTS.map(([name, bg, color]) => el(root, "", { width: "330px", height: "230px", background: bg, color, borderRadius: "26px", display: "flex", alignItems: "flex-end", padding: "26px 30px", fontSize: "45px", whiteSpace: "nowrap", fontWeight: 800, letterSpacing: "-.035em" }, name));
    const more = big(root, ["Your jobs, your resume, your AI, on your own server."], { x: 96, y: 930, size: 66, color: MINT });
    return (t) => {
      lead(t, 66.2);
      const p = ramp(t, 66.9, 0.7);
      put(shell, 96, lerp(1200, 480, p));
      const typed = Math.floor(clamp((t - 67.5) / 1.7) * COMMAND.length);
      const text = `$ ${COMMAND.slice(0, typed)}`;
      if (shell.textContent !== text) shell.textContent = text;
      const range = document.createRange();
      range.selectNodeContents(shell);
      const box = range.getBoundingClientRect();
      show(caret, t > 67.2 && (typed < COMMAND.length ? true : Math.floor(t * 2) % 2 === 0));
      put(caret, box.right + 6, box.top - 1);
      blocks.forEach((b, i) => {
        const from = 69.5 + i * 0.25 - 0.18;
        const q = ramp(t, from, 0.55, "back");
        show(b, t >= from);
        put(b, 96 + i * 349.5, 672, lerp(1500, 0, q), 1, `rotateX(${(1 - q) * -80}deg) rotateZ(${(1 - q) * (i - 2) * 14}deg)`);
      });
      more(t, 71);
    };
  },

  end(root) {
    root.style.background = INDIGO;
    const rings = Array.from({ length: 5 }, (_, i) => el(root, "dot", { width: "600px", height: "600px", background: "none", border: `${26 - i * 3}px solid #5b4ef8` }));
    const logo = mark(root, 300);
    const name = big(root, ["HireLoop"], { x: 575, y: 205, size: 268 });
    const verbs = big(root, ["Find. Tailor. Apply. Track."], { y: 590, size: 112, align: "center", color: MINT });
    const link = big(root, ["github.com/RLinV1/HireLoop"], { y: 770, size: 66, align: "center" });
    const note = el(root, "", { width: "1920px", textAlign: "center", fontSize: "30px", fontWeight: 550, color: "#dcd8ff" }, "Free and open source, MIT licensed. Demo data: the people, companies and answers are made up.");
    return (t) => {
      rings.forEach((r, i) => {
        const p = ((t - 74) * 0.16 + i / 5) % 1;
        r.style.opacity = Math.sin(Math.PI * p) * ramp(t, 74, 0.8, "soft");
        r.style.transform = `translate(960px, 400px) scale(${0.3 + p * 4}) translate(-300px, -300px)`;
      });
      logo.draw(t, 74.05);
      show(logo, t >= 74);
      put(logo, 235, 200);
      name(t, 74.6);
      verbs(t, 75.6);
      link(t, 76.4);
      note.style.opacity = ramp(t, 77, 0.6, "soft");
      put(note, 0, 950);
    };
  },
};

const parts = SCENES.filter((s) => wanted.includes(s.id)).map((s) => {
  const root = el(document.body, "scene", { zIndex: SCENES.indexOf(s) });
  return { ...s, root, draw: build[s.id](root) };
});
const OPEN = { find: [1070, 382], tailor: [960, 600], apply: [960, 900], track: [1180, 540], yours: [960, 300], end: [960, 540] };
const EARLY = 0.25;
window.seek = (t) => {
  for (const s of parts) {
    const on = t >= s.from - (s.from ? EARLY : 0) && t < s.to + 0.35;
    s.root.style.display = on ? "block" : "none";
    if (!on) continue;
    s.draw(t);
    if (!s.from) continue;
    const p = ease.soft(clamp((t - s.from + EARLY) / 0.6));
    const [x, y] = OPEN[s.id];
    s.root.style.clipPath = p < 1 ? `circle(${p * 2200}px at ${x}px ${y}px)` : "none";
  }
};
await Promise.all([document.fonts.load("800 40px Film"), document.fonts.load("500 40px FilmMono"), ...[...pictures].map(async (url) => {
  const image = new Image();
  image.src = url;
  await image.decode();
})]);
window.filmLength = LENGTH;
window.ready = true;
