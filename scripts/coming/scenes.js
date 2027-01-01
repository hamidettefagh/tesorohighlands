// The projects in "What's coming to Santa Clarita", each built from its published design:
// the City's and the builders' own drawings and descriptions, looked at and then modelled
// from scratch in kit.js. No logos, and nobody's rendering is copied.

import { Model, mat, lin, GREEN } from "./kit.js";

// ---------------------------------------------------------------- the shared shelf
const M = {
  cream: mat("#efe3cb", "stucco"), white: mat("#f6f1e6", "stucco"), taupe: mat("#a48c70", "stucco"), tan: mat("#d9c09a", "stucco"), ochre: mat("#d8a765", "stucco"), sand: mat("#e4d2b2", "stucco"), rust: mat("#a9583a", "stucco"),
  tile: mat("#b5623f", "tile"), tileRed: mat("#a9502f", "tile"), tileBrown: mat("#8d5b41", "tile"), wood: mat("#4b3426"), timber: mat("#8a5a34", "wood", 0.18), iron: mat("#25272a"), steel: mat("#b9bdc0", "paint", 0.6),
  asphalt: mat("#55585c", "asphalt"), fresh: mat("#3f4246", "asphalt"), old: mat("#73757a", "asphalt"), walk: mat("#bdb5a7", "paving", 1.5), curb: mat("#cbc5b9"), concrete: mat("#bdb8ae", "stucco"), slab: mat("#a7a29a", "stucco"),
  brick: mat("#94513f", "brick"), paver: mat("#bd987a", "brick"), lawn: mat("#7b9354", "turf"), dirt: mat("#b99a6e", "hill"), mulch: mat("#77604c", "hill"), hill: mat("#b99b66", "hill", 0.7), hillGreen: mat("#98975c", "hill", 0.7), line: mat("#f3f1ea"), yellow: mat("#e9b62f"),
  glass: mat("#1d2b36", "glass", 0.75), glassDark: mat("#12181e", "glass", 0.5), dark: mat("#1f1d1b"), shade: mat("#6d655b", "stucco"),
};
const FLOWER = { orange: [lin("#e8772e"), lin("#f6a13c")], purple: [lin("#7a5bb0"), lin("#a98bd6")], pink: [lin("#d2568a"), lin("#ef93b4")], white: [lin("#f3eee2"), lin("#fffdf6")], yellow: [lin("#e5b52f"), lin("#f7d968")], red: [lin("#c4372f"), lin("#e86a52")] };
const CARS = ["#e8eaea", "#c9cdd0", "#2f3a45", "#8b1e22", "#33506e", "#1c1d1f", "#9aa3a8", "#d8d2c4", "#54606a"];
const TAU = Math.PI * 2;

// Rolling hills as a sum of sines, flat near the site.
const rolls = (x, z, s = 1) => 9 * Math.sin(x / (61 * s) + 1.3) * Math.cos(z / (83 * s) + 0.4) + 5 * Math.sin(x / (27 * s) + z / (39 * s)) + 2.2 * Math.sin(x / (13 * s) - z / (17 * s) + 2) + 13 * Math.sin(x / (170 * s) + 0.7) * Math.cos(z / (190 * s) + 2.1);
function hills(m, { x0 = -700, x1 = 700, z0 = -900, z1 = -110, rise = 70, base = -4, s = 1, material = M.hill, dots = 90, from = z1, nx = 110, nz = 60 } = {}) {
  const f = (x, z) => { const t = Math.min(1, Math.max(0, (from - z) / 420)), e = t * t * (3 - 2 * t); return base + e * (rise + 2.2 * rolls(x, z, s)) + (1 - e) * 1.5; };
  m.earth(() => m.land(f, x0, x1, z0, z1, nx, nz, material));
  for (let i = 0; i < dots; i++) { const x = m.range(x0, x1), z = m.range(z0, from - 60), r = m.range(3.5, 9); m.leaves(x, f(x, z) + r * 0.45, z, r, r * 0.62, r, 46, r * 0.3, GREEN.scrub); }
  return f;
}
function lampPost(m, x, z, h = 4.6, globes = 1) {
  m.cyl(x, z, 0, 0.7, 0.16, 0.1, M.iron, 10); m.rod([x, 0.6, z], [x, h, z], 0.055, M.iron, 8); const g = mat("#fff4dc", "glow", 1.1);
  if (globes === 1) { m.ball(x, h + 0.24, z, 0.24, 0.27, 0.24, g, 12); m.cyl(x, z, h + 0.46, h + 0.58, 0.13, 0.03, M.iron, 8); }
  else for (let i = 0; i < globes; i++) { const a = (i / globes) * TAU; m.rod([x, h - 0.3, z], [x + Math.cos(a) * 0.5, h, z + Math.sin(a) * 0.5], 0.03, M.iron, 5); m.ball(x + Math.cos(a) * 0.5, h + 0.2, z + Math.sin(a) * 0.5, 0.2, 0.2, 0.2, g, 10); }
}
// A planter of flowers with a curb round it.
function planter(m, x0, z0, x1, z1, cols, { y = 0, h = 0.45, wall = M.curb, step = 0.62, r = 0.42 } = {}) {
  m.box(x0, y, z0, x1, y + h, z1, wall, M.mulch); for (let x = x0 + step * 0.6; x < x1 - 0.1; x += step) for (let z = z0 + step * 0.6; z < z1 - 0.1; z += step) m.bloom(x + m.range(-0.12, 0.12), z + m.range(-0.12, 0.12), r * m.range(0.85, 1.15), cols, { y: y + h - 0.03 });
}

// Which way a car or a road arrow points: north is away from the camera.
const NORTH = Math.PI, SOUTH = 0, EAST = Math.PI / 2, WEST = -Math.PI / 2;
const heading = (a) => a + Math.PI;   // a decal's top points where a car turned by a would go
// Road paint, as decals: the carpool diamond and the turn arrows.
const paintDiamond = (m) => m.paint(100, 300, (c, w, h) => { c.lineWidth = 17; c.strokeStyle = "#f6f4ee"; c.beginPath(); c.moveTo(w / 2, 14); c.lineTo(w - 12, h / 2); c.lineTo(w / 2, h - 14); c.lineTo(12, h / 2); c.closePath(); c.stroke(); });
const paintRight = (m) => m.paint(160, 300, (c, w, h) => { c.fillStyle = c.strokeStyle = "#f6f4ee"; c.lineWidth = 26; c.beginPath(); c.moveTo(46, h - 6); c.lineTo(46, 118); c.quadraticCurveTo(46, 66, 92, 66); c.stroke(); c.beginPath(); c.moveTo(88, 8); c.lineTo(156, 66); c.lineTo(88, 124); c.closePath(); c.fill(); });
const paintAhead = (m) => m.paint(100, 300, (c, w, h) => { c.fillStyle = "#f6f4ee"; c.fillRect(w / 2 - 13, 90, 26, h - 96); c.beginPath(); c.moveTo(w / 2, 4); c.lineTo(w - 10, 104); c.lineTo(10, 104); c.closePath(); c.fill(); });
const words = (m, text, { bg, fg, font = "800 86px Arial, sans-serif", w = 100 * text.length * 0.62 + 40, h = 120, border } = {}) => m.paint(w, h, (c) => { if (bg) { c.fillStyle = bg; c.fillRect(0, 0, w, h); } if (border) { c.strokeStyle = border; c.lineWidth = 6; c.strokeRect(6, 6, w - 12, h - 12); } c.fillStyle = fg; c.font = font; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(text, w / 2, h / 2 + 5, w - 24); });
function semi(m, x, z, a, color, box = "#eceeec", { y = 0 } = {}) {
  const P = mat(color, "paint", 1), B = mat(box, "paint", 0.6), K = mat("#17181a"), G = M.glassDark;
  m.at(x, y, z, a, () => { m.box(-1.28, 1.25, -13.4, 1.28, 4.05, 0.2, B); m.box(-1.2, 1.0, -13.2, 1.2, 1.25, 0, K); m.box(-1.2, 0.9, 1.0, 1.2, 3.7, 3.2, P); m.box(-1.22, 1.9, 3.2, 1.22, 3.0, 3.24, G); m.box(-1.24, 2.0, 1.9, 1.24, 2.9, 3.0, G); m.box(-1.15, 0.6, 3.2, 1.15, 1.8, 4.6, P);
    for (const s of [1, -1]) for (const wz of [-12.3, -11.1, -0.6, 0.6, 3.8]) m.rod([s * 0.75, 0.5, wz], [s * 1.27, 0.5, wz], 0.5, K, 14); });
}
// A window with a pale surround, on a wall that faces +z.
function win(m, x, y, z, w, h, { frame = M.white, nx = 2, ny = 2, shut, glass = M.glassDark } = {}) {
  m.box(x - w / 2 - 0.1, y - 0.12, z, x + w / 2 + 0.1, y + h + 0.1, z + 0.09, frame); m.box(x - w / 2, y, z + 0.05, x + w / 2, y + h, z + 0.105, glass);
  for (let i = 1; i < nx; i++) m.box(x - w / 2 + (w * i) / nx - 0.025, y, z + 0.1, x - w / 2 + (w * i) / nx + 0.025, y + h, z + 0.13, frame); for (let i = 1; i < ny; i++) m.box(x - w / 2, y + (h * i) / ny - 0.025, z + 0.1, x + w / 2, y + (h * i) / ny + 0.025, z + 0.13, frame);
  if (shut) for (const s of [1, -1]) m.box(x + s * (w / 2 + 0.34) - 0.2, y - 0.05, z, x + s * (w / 2 + 0.34) + 0.2, y + h + 0.05, z + 0.1, shut);
}
// The coasters on the skyline west of I-5: track over a forest of thin posts. path is
// [x, z, height] points; it stands on the ground f gives.
function coaster(m, path, track, posts, { gauge = 1.1, every = 9, ground = () => 0, t = 0.42, thin = 0.2 } = {}) {
  const T = mat(track, "paint", 0.5), P = mat(posts, "paint", 0.4), pts = []; const at = (i) => path[Math.max(0, Math.min(path.length - 1, i))];
  for (let i = 0; i + 1 < path.length; i++) { const n = Math.max(2, Math.round(Math.hypot(...at(i).map((v, k) => v - at(i + 1)[k])) / 3)); for (let k = 0; k < n; k++) { const u = k / n, [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)]; pts.push([0, 1, 2].map((j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * u + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * u * u + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * u * u * u))); } }
  let run = 0; for (let i = 0; i + 1 < pts.length; i++) { const p = pts[i], q = pts[i + 1], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, s = [(-(q[1] - p[1]) / l) * gauge, ((q[0] - p[0]) / l) * gauge]; for (const e of [1, -1]) m.rod([p[0] + s[0] * e, p[2], p[1] + s[1] * e], [q[0] + s[0] * e, q[2], q[1] + s[1] * e], t, T, 5);
    run += l; if (run > every) { run = 0; const g = ground(p[0], p[1]); if (p[2] - g > 1) { m.rod([p[0], g, p[1]], [p[0], p[2], p[1]], thin, P, 5); m.rod([p[0] + s[0] * 4, g, p[1] + s[1] * 4], [p[0], p[2] * 0.75 + g * 0.25, p[1]], thin * 0.8, P, 4); } } }
}

// ---------------------------------------------------------------- Old Town Newhall parking
// From the City's design: a corner building with cream bands over taupe parking decks, four
// corner towers with white arched tops and low clay-tile roofs, the tallest at the street
// corner, a tile awning over arched shopfronts, and a tall dark sign.
function parking() {
  const m = new Model(21), LX = 60, LZ = 40, F = [0, 5.4, 8.6, 11.8, 15.0, 18.2], glassDoor = { glass: M.glassDark, bars: { n: 4, t: 0.09, rows: [2.4], m: M.iron } };

  const tower = (cx, cz, w, H, big) => {
    const h1 = big ? 5.0 : 4.6, top = H - (big ? 6.2 : 5.0);
    for (let k = 0; k < 4; k++) m.at(cx, 0, cz, (k * Math.PI) / 2, () => {
      const a = -w / 2, b = w / 2, z = w / 2;
      m.wall(a, b, 0, h1 + 0.6, z, 0.5, M.cream, [{ x: 0, w: w * 0.5, y: 0, h: h1 - 0.4 - w * 0.25, rise: w * 0.25, ...glassDoor }]);
      m.wall(a, b, h1 + 0.6, top, z, 0.4, M.cream, [{ x: 0, w: w * 0.26, y: h1 + 2.2, h: 1.5, rise: w * 0.13, glass: M.glassDark, bars: { n: 2, t: 0.08, rows: [], m: M.iron } }]);
      m.box(a - 0.18, h1 + 0.5, z - 0.1, b + 0.18, h1 + 0.85, z + 0.2, M.white); m.box(a - 0.22, top - 0.3, z - 0.1, b + 0.22, top + 0.15, z + 0.26, M.white);
      const n = 3, g = w / (n + 0.7); m.wall(a + 0.35, b - 0.35, top, H, z - 0.35, 0.55, M.white, Array.from({ length: n }, (_, i) => ({ x: (i - (n - 1) / 2) * g, w: g * 0.66, y: top + 0.9, h: big ? 2.5 : 1.8, rise: g * 0.33 })));
      m.box(a + 0.1, H - 0.35, z - 0.6, b - 0.1, H, z - 0.1, M.white);
    });
    m.box(cx - w / 2 + 1.4, top, cz - w / 2 + 1.4, cx + w / 2 - 1.4, H, cz + w / 2 - 1.4, M.shade);
    m.hip(cx - w / 2 + 0.35, cz - w / 2 + 0.35, cx + w / 2 - 0.35, cz + w / 2 - 0.35, H, w * 0.24, M.tileRed, { o: 1.35, e: 0.34, under: M.wood });
    for (let k = 0; k < 4; k++) m.at(cx, 0, cz, (k * Math.PI) / 2, () => { for (let i = 0; i < 9; i++) { const x = -w / 2 + (i * w) / 8; m.box(x - 0.08, H - 0.28, w / 2 - 0.4, x + 0.08, H, w / 2 + 0.95, M.wood); } });
  };
  // One street front, L long, built along x and facing +z.
  const front = (L) => {
    const n = Math.round(L / 5.6), b = L / n, bays = Array.from({ length: n }, (_, i) => (i + 0.5) * b);
    m.wall(0, L, 0, 4.4, 0, 0.5, M.cream, bays.map((x) => ({ x, w: b * 0.62, y: 0.02, h: 2.1, rise: b * 0.31, ...glassDoor })));
    for (let i = 0; i <= n; i++) m.box(i * b - 0.34, 0, 0, i * b + 0.34, 4.1, 0.24, M.wood);
    m.awning(0, L, 4.35, F[1] + 0.1, 0, 1.7, M.tileRed, M.wood);
    m.wall(0, L, F[1], F[2], 0, 0.4, M.cream, bays.flatMap((x) => [-1, 1].map((s) => ({ x: x + s * b * 0.21, w: b * 0.25, y: F[1] + 0.75, h: 1.05, rise: b * 0.125, glass: M.glassDark, bars: { n: 2, t: 0.07, rows: [], m: M.iron } }))));
    for (let k = 2; k < 6; k++) {
      const y = F[k], roof = k === 5; m.box(0, y - 0.3, -0.35, L, y + 0.02, 0.22, M.white); m.box(0, y + 0.02, -0.3, L, y + 1.02, 0.06, M.taupe); m.box(0, y + 1.02, -0.36, L, y + 1.22, 0.16, M.white);
      for (let i = 0; i < n; i++) m.box((i + 0.5) * b - b * 0.33, y + 0.2, 0.05, (i + 0.5) * b + b * 0.33, y + 0.84, 0.1, M.tan);
      if (!roof) for (let i = 0; i <= n; i++) m.box(i * b - 0.42, y, -0.5, i * b + 0.42, y + 3.0, 0.14, M.cream);
      m.box(0, y - 0.32, -15, L, y, -0.3, M.slab); if (!roof) m.box(0, y, -15.4, L, y + 3.0, -15, M.shade);
      for (let i = 0; i < n * 2; i++) if (m.rnd() < 0.72) m.car((i + 0.5) * (b / 2), -3.1, m.rnd() < 0.5 ? 0 : Math.PI, m.pick(CARS), { y, kind: m.pick(["car", "suv", "suv"]) });
    }
  };
  m.at(0, 0, 0, 0, () => front(LX)); m.at(0, 0, -LZ, -Math.PI / 2, () => front(LZ));
  m.box(0.5, 0, -LZ, LX, F[5] - 0.3, -15.4, M.shade, M.slab); m.box(LX - 0.4, 0, -LZ, LX, F[5] + 1.1, -0.5, M.taupe);
  tower(3.0, -3.0, 8.4, 26.2, true); tower(LX - 2.4, -2.6, 7.0, 22.8); tower(2.6, -LZ + 2.4, 7.0, 22.8); tower(LX - 2.4, -LZ + 2.4, 7.0, 22.8);

  // the tall dark sign, on the street side of the corner tower
  const word = m.paint(150, 620, (c, w, h) => { c.fillStyle = "#2a211c"; c.fillRect(0, 0, w, h); c.fillStyle = "#fff6e0"; c.font = "900 92px Arial, sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; [..."PARKING"].forEach((l, i) => c.fillText(l, w / 2, 56 + i * 85)); });
  m.box(8.3, 6.0, 0.2, 11.2, 18.0, 1.5, mat("#2a211c")); m.sign(8.3, 6.0, 1.52, 2.9, 12.0, word, 0.35);

  // the corner: brick crossings, walks, trees, a few neighbors
  m.earth(() => {
    m.sheet([[-400, 400], [400, 400], [400, -400], [-400, -400]], -0.16, M.asphalt);
    const walk = (x0, z0, x1, z1) => { m.box(x0, -0.16, z0, x1, 0, z1, M.curb, M.walk); }; walk(-6.4, -200, 200, 6.4); walk(-200, -200, -20, 6.4); walk(-6.4, 20.4, 200, 60); walk(-200, 20.4, -20, 60);
    m.strip([[-5.6, 5.5], [200, 5.5]], 1.1, 0.012, M.brick); m.strip([[-5.5, 5.6], [-5.5, -200]], 1.1, 0.012, M.brick);
    m.sheet([[-6.4, 6.4], [-6.4, 2.0], [-1.6, 6.4]], 0.014, M.brick);
    m.strip([[-20, 3.6], [-6.4, 3.6]], 3.6, -0.145, M.brick); m.strip([[-3.6, 6.4], [-3.6, 20.4]], 3.6, -0.145, M.brick); m.strip([[-20, 23.2], [-6.4, 23.2]], 3.6, -0.145, M.brick); m.strip([[-22.8, 6.4], [-22.8, 20.4]], 3.6, -0.145, M.brick);
    m.strip([[2, 13.4], [200, 13.4]], 0.14, -0.14, M.yellow, [3, 3]); m.strip([[-13.2, -200], [-13.2, 0]], 0.14, -0.14, M.yellow, [3, 3]);
  });
  for (const x of [13, 23, 33, 43, 53, 66, 78]) m.tree(x, 5.0, m.range(6.0, 6.9), { cols: GREEN.street, w: 0.33, trunk: 0.36, n: 1100 });
  for (const z of [-11, -21, -31, -48]) m.tree(-5.0, z, m.range(6.0, 6.8), { cols: GREEN.street, w: 0.33, trunk: 0.36, n: 1100 });
  for (const x of [8.4, 18, 28, 38, 48]) lampPost(m, x, 5.3); for (const z of [-6, -16, -26]) lampPost(m, -5.3, z);
  planter(m, 9.6, 4.3, 11.6, 5.6, FLOWER.orange); planter(m, 25.2, 4.3, 27.2, 5.6, FLOWER.orange); planter(m, -5.7, -14.6, -4.4, -12.4, FLOWER.orange);
  m.person(2.6, 8.8, -1.4, { top: "#c94f3d" }); m.person(3.4, 9.6, -1.4, { top: "#e7e2d6", legs: "#5a6472", h: 1.62 }); m.person(16.2, 3.4, 1.5, { top: "#2f6f8f" }); m.person(20.4, 2.6, -1.5, { top: "#e2b04a" }); m.person(-3.6, -8.2, 3.0, { top: "#6b8f5a" }); m.person(30.6, 3.0, 1.5, { top: "#8f4a6b", h: 1.6 });
  // the near corners
  for (const x of [-2.2, 4.4, 11, 17.6, 24.2, 30.8]) { planter(m, x, 21.4, x + 3.6, 22.9, FLOWER.orange); }
  for (const x of [38, 47, 56, 65]) m.tree(x, 22.6, 6.4, { cols: GREEN.street, w: 0.33, trunk: 0.36 });
  for (const z of [21.6, 27, 33]) planter(m, -23.4, z, -21.9, z + 3.4, FLOWER.orange); for (const z of [-2, -9]) planter(m, -22, z - 3.4, -20.6, z, FLOWER.orange);
  for (const x of [1.6, 21.2]) lampPost(m, x, 21.0); lampPost(m, -21, 25.6); m.person(7.6, 25.2, -1.7, { top: "#3c6ea3" }); m.person(8.6, 25.7, -1.7, { top: "#d98a3d", h: 1.2 }); m.person(27.8, 24.8, 1.6, { top: "#e8e2d2" });
  m.car(24, 10.0, -Math.PI / 2, "#e9ecec", { y: -0.16, kind: "suv" }); m.car(40, 16.8, Math.PI / 2, "#8b1e22", { y: -0.16 }); m.car(-16.4, -9, 0, "#33506e", { y: -0.16 }); m.car(56, 9.9, -Math.PI / 2, "#2f3a45", { y: -0.16 });
  // Main Street carries on: low shops beyond, hills behind them
  const shop = (x0, z0, w, d, h, c, roof) => { m.box(x0, 0, z0 - d, x0 + w, h, z0, c); m.box(x0 - 0.15, h - 0.1, z0 - d, x0 + w + 0.15, h + 0.35, z0 + 0.2, M.white); m.awning(x0, x0 + w, 3.1, 4.0, z0, 1.6, roof, M.wood); m.box(x0 + 0.8, 0.5, z0, x0 + w - 0.8, 2.8, z0 + 0.05, M.glassDark); };
  shop(72, 0, 16, 26, 7.4, M.sand, M.tile); shop(88.5, 0, 14, 26, 6.2, M.rust, M.tileBrown); shop(103, 0, 20, 26, 8.2, M.cream, M.tile); shop(123.5, 0, 18, 26, 6.6, M.tan, M.tileBrown);
  for (const [z, w, h, c] of [[-14, 15, 6.4, M.tan], [-31, 16, 7.6, M.white], [-49, 17, 6.2, M.rust]]) m.at(-26.6, 0, z, Math.PI / 2, () => shop(-w / 2, 0, w, 20, h, c, M.tile));
  for (const x of [84, 97, 112, 128, 146]) m.tree(x, 5, 6.4, { cols: GREEN.street, n: 500 }); for (const z of [-60, -74, -90]) m.tree(-5, z, 6.6, { cols: GREEN.street, n: 500 });
  for (let i = 0; i < 26; i++) m.tree(m.range(-160, 190), m.range(-120, -62), m.range(8, 13), { cols: m.pick([GREEN.oak, GREEN.street]), n: 260, w: 0.42 });
  hills(m, { rise: 58, z1: -130, dots: 110 });
  return { model: m, shot: { eye: [-49, 12.5, 63], to: [20.5, 11.9, -8], fov: 23.6, sun: [26, 40], puff: [1.2, 5.1], around: [18, 6, -8], reach: 78, map: 4096, fog: 0.0013 } };
}

// ---------------------------------------------------------------- the I-5 carpool lanes
// From Metro's project pages and construction photos: a new pale concrete lane each way
// beside the median barrier, wider bridges, green signs on overhead trusses, dry hills.
function freeway() {
  const m = new Model(5), Z = [120, -760], new_ = mat("#c2beb4", "paving", 4.6), road = mat("#7d7e7e", "asphalt"), shoulder = mat("#8b8a85", "asphalt"), dia = paintDiamond(m), lane = 3.7;
  m.earth(() => {
    m.sheet([[-420, 300], [420, 300], [420, -900], [-420, -900]], -0.6, M.hill);
    for (const s of [1, -1]) {
      const X = (a, b) => [[s * a, Z[0]], [s * b, Z[0]], [s * b, Z[1]], [s * a, Z[1]]]; m.sheet(X(0, 3), 0.004, new_); m.sheet(X(3, 3 + lane), 0.004, new_); m.sheet(X(3 + lane, 3 + lane * 5 + 0.6), 0, road); m.sheet(X(3 + lane * 5 + 0.6, 25.5), 0.002, shoulder); m.sheet(X(25.5, 34), -0.1, M.dirt);
      const L = (x, w, mt, dash) => m.strip([[s * x, Z[0]], [s * x, Z[1]]], w, 0.03, mt, dash); L(2.7, 0.16, M.yellow); L(3 + lane + 0.15, 0.3, M.line, [3.6, 7.2]); for (const k of [2, 3, 4]) L(3 + lane * k + 0.5, 0.14, M.line, [3.6, 11]); L(3 + lane * 5 + 0.55, 0.16, M.line);
      for (let z = 62; z > -330; z -= 26) m.mark(s * (3 + lane / 2), z, s > 0 ? 0 : Math.PI, 1.9, 7.4, dia, 0.035);
    }
  });
  // the barrier, and the lights standing on it
  m.slab([[-0.42, Z[0]], [0.42, Z[0]], [0.42, Z[1]], [-0.42, Z[1]]], 0, 0.3, M.concrete); m.slab([[-0.2, Z[0]], [0.2, Z[0]], [0.2, Z[1]], [-0.2, Z[1]]], 0.3, 1.05, M.concrete);
  for (let z = 6; z > -420; z -= 58) { m.rod([0, 1, z], [0, 12.4, z], 0.13, M.steel, 8, 0.08); for (const s of [1, -1]) { m.rod([0, 12, z], [s * 3.4, 12.9, z], 0.07, M.steel, 6); m.box(s * 3.9 - 0.7, 12.82, z - 0.18, s * 3.9 + 0.7, 12.98, z + 0.18, M.steel); } }
  // the carpool sign on the barrier
  const sign = m.paint(330, 240, (c, w, h) => { c.fillStyle = "#fbfbf8"; c.fillRect(0, 0, w, h); c.fillStyle = "#16181a"; c.fillRect(0, 0, 92, h); c.strokeStyle = "#fff"; c.lineWidth = 11; c.beginPath(); c.moveTo(46, 58); c.lineTo(78, h / 2); c.lineTo(46, h - 58); c.lineTo(14, h / 2); c.closePath(); c.stroke(); c.fillStyle = "#16181a"; c.font = "800 50px Arial, sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("CARPOOL", 211, 84, 214); c.fillText("LANE", 211, 160, 214); });
  m.rod([0, 1, 14.4], [0, 6.9, 14.4], 0.1, M.steel); m.box(-1.75, 4.1, 14.5, 1.75, 6.65, 14.6, M.steel); m.sign(-1.75, 4.1, 14.62, 3.5, 2.55, sign);
  // the overhead truss with its green signs, northbound
  const g1 = m.paint(420, 190, (c, w, h) => { c.fillStyle = "#0b6b45"; c.fillRect(0, 0, w, h); c.strokeStyle = "#f4f6f2"; c.lineWidth = 6; c.strokeRect(8, 8, w - 16, h - 16); c.fillStyle = "#f4f6f2"; c.font = "700 50px Arial, sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("Magic Mountain", w / 2, 66, w - 50); c.fillText("Parkway", w / 2, 126, w - 50); });
  const tz = -62; m.rod([27.5, 0, tz], [27.5, 9.4, tz], 0.22, M.steel, 10); m.rod([1.2, 0.9, tz], [1.2, 9.4, tz], 0.2, M.steel, 10); for (const y of [7.6, 9.3]) for (const dz of [-0.5, 0.5]) m.rod([1.2, y, tz + dz], [27.5, y, tz + dz], 0.09, M.steel, 6); for (let x = 1.2; x < 27; x += 1.75) m.rod([x, 7.6, tz + 0.5], [x + 0.88, 9.3, tz + 0.5], 0.05, M.steel, 5), m.rod([x + 0.88, 9.3, tz + 0.5], [x + 1.75, 7.6, tz + 0.5], 0.05, M.steel, 5);
  m.box(13.4, 6.1, tz + 0.6, 24.6, 11.1, tz + 0.7, M.steel); m.sign(13.4, 6.1, tz + 0.72, 11.2, 5.0, g1);
  // a widened bridge ahead
  const bz = -150, con = mat("#cdc7ba", "stucco"); m.box(-60, 6.6, bz - 16, 60, 8.4, bz, con); m.box(-60, 8.4, bz - 0.5, 60, 9.5, bz, con); m.box(-60, 8.4, bz - 16, 60, 9.5, bz - 15.5, con); m.box(-60, 8.2, bz - 0.1, 60, 8.45, bz + 0.25, con);
  for (const x of [0, -30, 30]) for (const z of [bz - 3, bz - 8, bz - 13]) m.cyl(x, z, 0, 6.7, 0.75, 0.75, con, 16); for (const s of [1, -1]) m.slab([[s * 36, bz + 2], [s * 60, bz + 2], [s * 60, bz - 18], [s * 36, bz - 18]], -1, 6.7, con);
  for (const [x, a, c] of [[-34, EAST, 2], [-12, WEST, 0], [6, EAST, 3], [24, WEST, 4], [40, EAST, 0]]) m.car(x, a === EAST ? bz - 5 : bz - 11, a, CARS[c], { y: 8.4, kind: "suv" });
  // banks: walls and slopes each side, hills beyond
  const bank = (x, z) => { const q = Math.abs(x) - 33; const t = Math.min(1, Math.max(0, q / 120)), e = t * t * (3 - 2 * t); return -0.4 + e * ((x < 0 ? 40 : 46) + rolls(x, z, 1.1) * 1.5) + (q > 0 ? 0.7 : 0); };
  m.earth(() => { m.land(bank, 33, 520, -900, 130, 74, 120, M.hillGreen); m.land(bank, -620, -33, -900, 130, 74, 120, M.hill); });
  m.box(33.4, 0, -330, 33.9, 4.4, 60, mat("#c6ab84", "brick")); for (let z = 60; z >= -330; z -= 7.5) m.box(33.2, 0, z - 0.35, 34.1, 4.7, z + 0.35, M.tan);
  for (let i = 0; i < 260; i++) { const s = m.rnd() < 0.5 ? 1 : -1, x = s * m.range(38, 330), z = m.range(-620, 40), r = m.range(1.6, 4.6); m.leaves(x, bank(x, z) + r * 0.5, z, r, r * 0.72, r, 90, r * 0.17, m.pick([GREEN.scrub, GREEN.oak, GREEN.scrub])); }
  for (let z = 30; z > -320; z -= 13) { m.bush(29.8 + m.range(-0.8, 0.8), z, m.range(1.0, 1.7), m.pick([GREEN.shrub, GREEN.sage]), { n: 170 }); m.bush(-29.8 + m.range(-0.8, 0.8), z - 5, m.range(1.0, 1.7), m.pick([GREEN.shrub, GREEN.sage]), { n: 170 }); }
  for (let z = -10; z > -300; z -= 27) m.tree(-37 + m.range(-2, 2), z, m.range(7, 10), { y: bank(-37, z) - 0.3, cols: GREEN.oak, n: 900 });
  // the park's coasters on the western skyline
  const cg = (x, z) => bank(x, z) - 1; coaster(m, [[-250, -470, 26], [-232, -470, 32], [-196, -470, 92], [-180, -468, 88], [-168, -462, 40], [-152, -455, 34], [-138, -452, 66], [-122, -452, 42], [-108, -455, 58], [-94, -462, 38]], "#d1452f", "#e9e4da", { ground: cg, t: 0.75, thin: 0.42, every: 10 });
  coaster(m, [[-330, -500, 38], [-310, -498, 40], [-288, -496, 78], [-272, -495, 48], [-262, -495, 44], [-250, -497, 70], [-236, -500, 46], [-215, -505, 62], [-200, -510, 44]], "#2f7fb8", "#dfe3e6", { ground: cg, t: 0.75, thin: 0.42, every: 11 });
  // traffic: a few in the new lanes, the usual crowd in the old ones
  const at = (k) => (k === 0 ? 3 + lane / 2 : 3 + lane * k + lane / 2 + 0.45);
  for (const [k, z, c, kind] of [[0, -6, "#33506e", "suv"], [0, -72, "#e8eaea", "car"], [0, -168, "#8b1e22", "suv"], [1, -28, "#2f3a45", "suv"], [2, 4, "#8b1e22", "car"], [2, -48, "#e8eaea", "suv"], [3, -20, "#d8d2c4", "suv"], [3, -88, "#33506e", "car"], [4, 14, "#e8eaea", "van"], [1, -96, "#9aa3a8", "car"], [2, -112, "#1c1d1f", "suv"], [1, -190, "#e8eaea", "car"], [3, -205, "#8b1e22", "car"]]) m.car(at(k), z, NORTH, c, { kind });
  semi(m, at(4), -38, NORTH, "#2c5a8c"); semi(m, at(4), -128, NORTH, "#b8352b", "#dfe4e6");
  for (const [k, z, c, kind] of [[0, 8, "#e8eaea", "suv"], [0, -58, "#8b1e22", "car"], [0, -140, "#2f3a45", "suv"], [1, -14, "#33506e", "car"], [1, -64, "#e8eaea", "suv"], [2, 12, "#d8d2c4", "suv"], [2, -34, "#1c1d1f", "car"], [3, -8, "#c9cdd0", "car"], [3, -76, "#8b1e22", "suv"], [2, -96, "#e8eaea", "car"], [1, -128, "#9aa3a8", "suv"], [3, -160, "#33506e", "car"]]) m.car(-at(k), z, SOUTH, c, { kind });
  semi(m, -at(4), -30, SOUTH, "#d8d9d6", "#e9ebe9"); semi(m, -at(4), -110, SOUTH, "#365f3f", "#e2e4e1");
  return { model: m, shot: { eye: [8.6, 12.5, 47], to: [-0.4, 3.4, -26], fov: 37, sun: [-52, 36], around: [0, 0, -46], reach: 118, map: 4096, fog: 0.00085, puff: [6.1, 2.0] } };
}

// ---------------------------------------------------------------- Round1 at the mall
// No picture of the Valencia one is out. This is what its other centers look like inside:
// pale wood lanes, blue ring lights on a black ceiling, tall red prize machines full of
// plush toys, and lanterns for the Japanese food hall.
function round1() {
  const m = new Model(12), lamps = [], floor = mat("#2a3566", "turf"), black = mat("#0d0e14"), wall = mat("#1a1b2a"), red = mat("#c81f2a", "paint", 0.4), white = mat("#f2f2f4", "paint", 0.3), lane = mat("#d9ab6c", "mirror", 0.2), W = 1.62, N = 8, x0 = -9.2;
  m.earth(() => { m.sheet([[-18, 14], [18, 14], [18, 3.2], [-18, 3.2]], 0, floor); for (let i = 0; i <= N; i++) m.sheet([[x0 + i * W - 0.29, 3.2], [x0 + i * W + 0.29, 3.2], [x0 + i * W + 0.29, -17.6], [x0 + i * W - 0.29, -17.6]], 0.0, black); m.sheet([[x0 + N * W + 0.3, 3.2], [18, 3.2], [18, -18], [x0 + N * W + 0.3, -18]], 0, floor); m.sheet([[-18, 3.2], [x0 - 0.3, 3.2], [x0 - 0.3, -18], [-18, -18]], 0, floor); });
  // carpet flecks, the way arcades like them
  for (let i = 0; i < 240; i++) { const x = m.range(-17, 17), z = m.range(3.6, 12), a = m.rnd() * TAU, l = m.range(0.2, 0.55), c = m.pick(["#2f8fb3", "#d86a3a", "#7a4fc0", "#e0b23c", "#2f6fd0"]); m.earth(() => m.strip([[x, z], [x + Math.cos(a) * l, z + Math.sin(a) * l]], 0.06, 0.006, mat(c))); }
  const pin = (x, z) => { const P = mat("#f7f6f2", "paint", 0.5); m.cyl(x, z, 0.05, 0.2, 0.035, 0.06, P, 9, false); m.cyl(x, z, 0.2, 0.32, 0.06, 0.026, P, 9, false); m.ball(x, 0.39, z, 0.034, 0.05, 0.034, P, 8); m.cyl(x, z, 0.3, 0.325, 0.032, 0.03, red, 9, false); };
  for (let i = 0; i < N; i++) {
    const c = x0 + (i + 0.5) * W; m.earth(() => { m.quad([c - 0.53, 0.05, 3.0], [c + 0.53, 0.05, 3.0], [c + 0.53, 0.05, -17], [c - 0.53, 0.05, -17], lane, [[0, 0], [1.06, 0], [1.06, 20], [0, 20]]); for (let k = -3; k <= 3; k++) { m.sheet([[c + k * 0.14 - 0.03, -1.6 + Math.abs(k) * 0.34], [c + k * 0.14, -2.1 + Math.abs(k) * 0.34], [c + k * 0.14 + 0.03, -1.6 + Math.abs(k) * 0.34]], 0.053, mat("#5a3a1e")); } });
    for (const s of [1, -1]) m.box(c + s * 0.66 - 0.12, 0.0, -17, c + s * 0.66 + 0.12, 0.02, 3.0, mat("#2b2c33", "paint", 0.6)); if (i % 2 === 1) m.box(c - W / 2 - 0.13, 0, -17, c - W / 2 + 0.13, 0.16, 2.4, mat("#30323c", "paint", 0.5));
    for (let r = 0; r < 4; r++) for (let k = 0; k <= r; k++) pin(c + (k - r / 2) * 0.305, -15.4 - r * 0.264);
    m.box(c - 0.62, 0.05, -17.1, c + 0.62, 1.0, -17, mat("#0a0a0e"));
  }
  // the wide screen over the pins
  const L = x0 - 0.3, R = x0 + N * W + 0.3, screen = m.paint(1024, 150, (c, w, h) => { const g = c.createLinearGradient(0, 0, w, 0); g.addColorStop(0, "#5b2bd0"); g.addColorStop(0.35, "#c92fa0"); g.addColorStop(0.65, "#2b63e0"); g.addColorStop(1, "#18b6d8"); c.fillStyle = g; c.fillRect(0, 0, w, h); c.globalAlpha = 0.5; for (let i = 0; i < 46; i++) { c.fillStyle = i % 3 ? "#ffffff" : "#ffe27a"; const x = (i * 197) % w, y = (i * 83) % h, s = 3 + (i % 5) * 3; c.beginPath(); for (let k = 0; k < 10; k++) { const a = (k / 10) * TAU - Math.PI / 2, q = k % 2 ? s * 0.45 : s; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } c.fill(); } c.globalAlpha = 1; });
  m.box(L, 1.0, -17.0, R, 3.0, -16.4, black); m.sign(L + 0.1, 1.12, -16.38, R - L - 0.2, 1.74, screen, 1.5); lamps.push(...[-6, -2, 2].map((x) => ({ at: [x, 2.0, -16.1], c: [2.2, 1.2, 3.4], r: 1.6, aim: [0, -0.25, 1], wide: 150 })));
  for (let i = 0; i < N; i++) lamps.push({ at: [x0 + (i + 0.5) * W, 0.92, -14.9], c: [1.5, 1.45, 1.5], r: 0.2, aim: [0, -0.8, -0.6], wide: 130 });
  // walls, ceiling, beams, ring lights
  m.box(-18, 0, -18.2, 18, 6.6, -18, wall); m.box(-18.2, 0, -18, -18, 6.6, 14, wall); m.box(18, 0, -18, 18.2, 6.6, 14, wall); m.box(-18, 6.6, -18, 18, 6.8, 14, black);
  for (let z = -16; z < 12; z += 4) m.box(-18, 6.0, z - 0.09, 18, 6.3, z + 0.09, mat("#1b1c24")); for (const x of [-12, -4, 4, 12]) m.rod([x, 6.1, -18], [x, 6.1, 14], 0.2, mat("#20222c"), 10);
  const neon = mat("#6fa8ff", "glow", 5.2), pink = mat("#ff5fb0", "glow", 4.2); for (const [x, z, r, n] of [[-5.6, -3.4, 1.9, neon], [1.6, -6.2, 1.5, neon], [-1.8, 0.2, 1.25, pink], [-8.6, -9.4, 1.5, pink], [-2.6, -11.4, 1.8, neon], [5.6, -1.4, 1.5, neon]]) { m.ring(x, 5.2, z, r, 0.07, n, 40, true); for (const a of [0, 2.1, 4.2]) m.rod([x + Math.cos(a) * r, 5.2, z + Math.sin(a) * r], [x + Math.cos(a) * r, 6.6, z + Math.sin(a) * r], 0.012, mat("#333"), 4); lamps.push({ at: [x, 5.1, z], c: n === neon ? [7.5, 9.5, 15] : [12, 5.5, 9], r: r, aim: [0, -1, 0], wide: 150 }); }
  for (const z of [6, 10]) for (const x of [-8, 2]) lamps.push({ at: [x, 6.2, z], c: [15, 13.4, 12], r: 0.6, aim: [0, -1, 0], wide: 150 }); for (const z of [-14, -8, -2]) for (const x of [-9, -3, 3]) lamps.push({ at: [x, 6.0, z], c: [7.5, 6.8, 7.2], r: 0.6, aim: [0, -1, 0], wide: 150 });
  // score screens over the lanes
  const score = m.paint(300, 160, (c, w, h) => { c.fillStyle = "#101a4a"; c.fillRect(0, 0, w, h); c.fillStyle = "#26c2e0"; c.fillRect(0, 0, w, 30); for (let r = 0; r < 3; r++) for (let k = 0; k < 9; k++) { c.fillStyle = (r + k) % 4 ? "#eef4ff" : "#ffd34d"; c.fillRect(16 + k * 31, 46 + r * 36, 22, 22); } });
  for (let i = 0; i < N; i += 2) { const c = x0 + (i + 1) * W; m.box(c - 0.75, 3.15, 0.9, c + 0.75, 3.95, 0.98, black); m.sign(c - 0.72, 3.18, 1.0, 1.44, 0.74, score, 1.3); m.rod([c, 3.95, 0.94], [c, 6.6, 0.94], 0.025, mat("#2a2a30")); }
  // ball returns with bright balls
  for (const i of [1, 3, 5, 7]) { const c = x0 + i * W; m.box(c - 0.3, 0, 3.6, c + 0.3, 0.55, 5.1, mat("#23242e", "paint", 0.7)); [["#e0432f", 0], ["#2f7fe0", 1], ["#36b35a", 2], ["#f0b429", 3], ["#8a4fd0", 4]].forEach(([k, j]) => m.ball(c + (j % 2 ? 0.13 : -0.13), 0.66, 3.85 + j * 0.24, 0.115, 0.115, 0.115, mat(k, "paint", 1.6), 14)); }
  // the prize machines
  const plush = (x, y, z, s, c, c2) => { const A = mat(c), B = mat(c2); m.ball(x, y + 0.12 * s, z, 0.13 * s, 0.13 * s, 0.11 * s, A, 10); m.ball(x, y + 0.32 * s, z, 0.12 * s, 0.11 * s, 0.1 * s, A, 10); for (const e of [1, -1]) { m.ball(x + e * 0.085 * s, y + 0.42 * s, z, 0.045 * s, 0.05 * s, 0.03 * s, A, 7); m.ball(x + e * 0.045 * s, y + 0.34 * s, z + 0.095 * s, 0.013 * s, 0.013 * s, 0.01, mat("#1c1c1c"), 6); } m.ball(x, y + 0.29 * s, z + 0.09 * s, 0.05 * s, 0.038 * s, 0.03 * s, B, 8); };
  const star = m.paint(260, 60, (c, w, h) => { c.fillStyle = "#c81f2a"; c.fillRect(0, 0, w, h); c.fillStyle = "#fff"; for (let i = 0; i < 5; i++) { c.beginPath(); for (let k = 0; k < 10; k++) { const a = (k / 10) * TAU - Math.PI / 2, q = k % 2 ? 9 : 20; c.lineTo(30 + i * 50 + Math.cos(a) * q, h / 2 + 2 + Math.sin(a) * q); } c.fill(); } });
  const claw = (x, z, a, cols) => m.at(x, 0, z, a, () => {
    m.box(-0.85, 0, -0.75, 0.85, 0.78, 0.75, white); m.box(-0.62, 0.14, 0.75, -0.12, 0.56, 0.77, mat("#15161c")); m.box(0.1, 0.52, 0.75, 0.66, 0.72, 0.9, white); m.ball(0.24, 0.8, 0.84, 0.05, 0.05, 0.05, red, 8); m.ball(0.5, 0.75, 0.84, 0.06, 0.03, 0.06, mat("#ffd23d", "glow", 1.4), 8);
    for (const sx of [1, -1]) for (const sz of [1, -1]) m.box(sx * 0.85 - (sx > 0 ? 0.1 : 0), 0.78, sz * 0.75 - (sz > 0 ? 0.1 : 0), sx * 0.85 + (sx > 0 ? 0 : 0.1), 2.35, sz * 0.75 + (sz > 0 ? 0 : 0.1), red);
    m.box(-0.88, 2.35, -0.78, 0.88, 2.86, 0.78, red); m.sign(-0.8, 2.42, 0.785, 1.6, 0.37, star, 1.6); m.box(-0.75, 0.78, -0.72, 0.75, 2.35, -0.68, mat("#f4f6ff")); m.box(-0.74, 2.3, -0.66, 0.74, 2.34, 0.66, mat("#ffffff", "glow", 3.2));
    for (let r = 0; r < 3; r++) { m.box(-0.75, 0.8 + r * 0.44, -0.66, 0.75, 0.82 + r * 0.44, 0.2 - r * 0.28, mat("#dfe4f2")); for (let k = 0; k < 5; k++) plush(-0.58 + k * 0.29, 0.82 + r * 0.44, 0.06 - r * 0.28, 0.98, cols[(k + r) % cols.length], "#fff4ea"); }
    for (let k = 0; k < 4; k++) plush(-0.45 + k * 0.3, 0.79, 0.42, 0.9, cols[(k + 1) % cols.length], "#fff4ea"); m.rod([0.15, 2.3, 0.2], [0.15, 1.92, 0.2], 0.025, M.steel); m.ball(0.15, 1.9, 0.2, 0.08, 0.06, 0.08, M.steel, 10); for (let k = 0; k < 3; k++) { const b = (k / 3) * TAU; m.rod([0.15, 1.88, 0.2], [0.15 + Math.cos(b) * 0.14, 1.74, 0.2 + Math.sin(b) * 0.14], 0.013, M.steel, 5); m.rod([0.15 + Math.cos(b) * 0.14, 1.74, 0.2 + Math.sin(b) * 0.14], [0.15 + Math.cos(b) * 0.06, 1.6, 0.2 + Math.sin(b) * 0.06], 0.013, M.steel, 5); }
  });
  const pals = [["#f29bb8", "#ffd0dc", "#e8789c"], ["#8ecbe8", "#f7f2e4", "#f2c14e"], ["#c9a06a", "#f3e3c4", "#a9774a"], ["#b79ae0", "#f7f2e4", "#8fd3a8"]];
  [[5.35, 5.6], [5.95, 3.55], [6.55, 1.5], [7.15, -0.55], [7.75, -2.6], [8.35, -4.65]].forEach(([x, z], i) => { const a = -1.12; claw(x, z, a, pals[i % 4]); lamps.push({ at: [x + Math.sin(a) * 0.1, 2.2, z + Math.cos(a) * 0.1], c: [2.4, 2.4, 2.6], r: 0.5, aim: [0, -1, 0.15], wide: 160 }, { at: [x + Math.sin(a) * 1.0, 1.7, z + Math.cos(a) * 1.0], c: [1.7, 1.5, 1.6], r: 0.4, aim: [Math.sin(a), -0.6, Math.cos(a)], wide: 150 }); });
  // the food hall along the left: slatted wood, a counter, paper lanterns
  for (let z = -16; z < 9; z += 0.5) m.box(-17.9, 0, z, -17.6, 4.4, z + 0.24, mat("#9a6a3c", "wood", 0.3)); m.box(-15.6, 0, -14, -14.8, 1.1, 6, mat("#8a5a34", "wood", 0.3)); m.box(-15.8, 1.1, -14, -14.6, 1.18, 6, mat("#c79a62", "wood", 0.3)); m.box(-16.2, 3.4, -14, -14.6, 3.56, 6, mat("#5a3a24"));
  for (let z = -13; z < 6; z += 2.1) { for (let k = 0; k < 3; k++) m.quad([-14.6, 2.75, z + k * 0.5], [-14.6, 2.75, z + k * 0.5 - 0.46], [-14.6, 3.4, z + k * 0.5 - 0.46], [-14.6, 3.4, z + k * 0.5], mat("#24356b")); }
  for (let z = -12.4; z < 7; z += 2.1) { const g = mat("#ff5a2c", "glow", 2.3); m.ball(-13.9, 3.1, z, 0.33, 0.42, 0.33, g, 14); m.cyl(-13.9, z, 3.46, 3.56, 0.17, 0.17, black, 10); m.cyl(-13.9, z, 2.64, 2.74, 0.17, 0.17, black, 10); m.rod([-13.9, 3.56, z], [-13.9, 6.6, z], 0.012, mat("#333"), 4); lamps.push({ at: [-13.5, 3.0, z], c: [3.4, 1.5, 0.7], r: 0.25, aim: [0.5, -1, 0], wide: 165 }); }
  // people: one mid-throw, two at the machines, some at the counter
  m.person(x0 + 2.5 * W, 3.9, NORTH, { top: "#e8a13a", lean: 0.34, stride: 0.5 }); m.ball(x0 + 2.5 * W + 0.02, 0.17, -0.6, 0.11, 0.11, 0.11, mat("#e0432f", "paint", 1.6), 14);
  m.person(3.7, 4.9, 1.9, { top: "#3f8f8a", stride: 0.1 }); m.person(3.75, 5.75, 1.9, { top: "#f0d35a", legs: "#4a6fae", h: 1.2, stride: 0.08 }); m.person(x0 + 5.6 * W, 5.6, 2.8, { top: "#d8d4f0", legs: "#2c3346" }); m.person(-13.9, 3.4, WEST, { top: "#6a86c8" }); m.person(-13.9, -2.2, WEST, { top: "#c8506a" });
  return { model: m, shot: { eye: [0.9, 3.0, 12.2], to: [-0.55, 1.72, -2.4], fov: 39, lamps, lampPower: 1.15, dark: true, mirror: true, around: [0, 2, -3], reach: 24, map: 1024, amb: [0.05, 0.052, 0.085], expose: 0.78, near: 0.2, sat: 1.12, shine: 0.25, fog: 0, con: 0.12, horizon: "#1a2140", sky: "#0b0d1a", show: 1, cloud: 0 } };
}

// ---------------------------------------------------------------- food at the mall
// The Valencia Town Center entrance as it stands: a tall gabled glass front between two
// stucco towers with clay pyramid roofs, ochre and tan wings, date palms, olive trees in
// pots round a paved drop-off. The patios and the plain food words are ours.
function mall() {
  const m = new Model(33), glass = mat("#27404f", "glass", 0.8), gw = 10.6, eave = 10.4, rise = 5.6;
  m.earth(() => { m.sheet([[-300, 300], [300, 300], [300, -400], [-300, -400]], -0.02, M.asphalt); m.sheet([[-70, 27], [70, 27], [70, -60], [-70, -60]], 0.05, mat("#c3b39b", "paving", 1.2));
    const ring = (r, y, mt, n = 60) => m.sheet(Array.from({ length: n }, (_, i) => [Math.cos((i / n) * TAU) * r, 20 + Math.sin((i / n) * TAU) * r * 0.62]), y, mt); ring(17.5, 0.062, M.curb); ring(17.1, 0.066, M.paver); ring(12.4, 0.07, M.curb); ring(12.1, 0.074, mat("#a87256", "brick")); ring(6.2, 0.078, M.curb); ring(5.9, 0.08, M.mulch); m.sheet([[-4.6, 9.6], [4.6, 9.6], [4.6, 0], [-4.6, 0]], 0.066, M.paver); });
  // the glass front, set back under its gable
  const zf = -3.2; m.box(-gw, 0, zf - 14, gw, eave, zf - 0.2, M.shade); m.quad([-gw + 1.1, 0.05, zf], [gw - 1.1, 0.05, zf], [gw - 1.1, eave - 0.2, zf], [-gw + 1.1, eave - 0.2, zf], glass); m.tri([-gw + 1.1, eave - 0.2, zf], [gw - 1.1, eave - 0.2, zf], [0, eave + rise - 0.7, zf], glass, [0, 0], [18, 0], [9, 5]);
  const bar = mat("#3a2c22"), roofAt = (x) => eave - 0.2 + (rise - 0.5) * (1 - Math.abs(x) / (gw - 1.1)); for (let x = -8.4; x <= 8.41; x += 2.1) m.box(x - 0.07, 0, zf - 0.05, x + 0.07, Math.min(eave + rise, roofAt(x)), zf + 0.16, bar); for (const y of [3.2, 5.6, 8.0, 10.2]) m.box(-gw + 1.1, y - 0.07, zf - 0.05, gw - 1.1, y + 0.07, zf + 0.15, bar); m.box(-3.3, 0, zf, 3.3, 3.2, zf + 0.5, M.glassDark); for (let x = -3.3; x <= 3.31; x += 1.65) m.box(x - 0.08, 0, zf + 0.4, x + 0.08, 3.25, zf + 0.58, bar); m.box(-3.6, 3.15, zf, 3.6, 3.5, zf + 1.6, M.rust);
  for (const s of [1, -1]) { const X = (a, b) => (s > 0 ? [a, b] : [-b, -a]); const [a, b] = X(gw - 1.5, gw + 0.6); m.box(a, 0, zf - 0.4, b, eave + 0.4, 1.0, M.rust); const [c, d] = X(gw - 2.6, gw - 1.5); m.box(c, 0, zf - 0.2, d, eave - 0.2, zf + 0.7, M.timber); m.rod([s * (gw - 1.6), 6.6, 0.6], [s * (gw - 5.4), eave + 1.6, 0.6], 0.2, M.wood, 6); m.box(s * (gw - 0.45) - 0.6, 5.2, 1.0, s * (gw - 0.45) + 0.6, 7.6, 1.06, M.timber); }
  m.gable(-gw - 0.2, -14, gw + 0.2, 0.9, eave + 0.2, rise, M.tile, { along: "z", o: 0.9, e: 0.42, under: M.wood, end: M.timber }); m.at(0, 0, 0, 0, () => { m.rod([-gw + 0.2, eave + 0.35, 1.3], [0, eave + rise + 0.12, 1.3], 0.17, M.wood, 6); m.rod([gw - 0.2, eave + 0.35, 1.3], [0, eave + rise + 0.12, 1.3], 0.17, M.wood, 6); m.rod([-gw + 0.4, eave + 0.3, 1.3], [gw - 0.4, eave + 0.3, 1.3], 0.17, M.wood, 6); m.rod([0, eave + 0.3, 1.3], [0, eave + rise, 1.3], 0.14, M.wood, 6); });
  // the towers
  for (const s of [1, -1]) { const x = s * 16.2, w = 8.6, H = 16.8, wall = s > 0 ? M.ochre : M.tan; for (let k = 0; k < 4; k++) m.at(x, 0, -2.4, (k * Math.PI) / 2, () => { m.wall(-w / 2, w / 2, 0, 5.2, w / 2, 0.6, wall, [{ x: 0, w: 4.2, y: 0, h: 2.7, rise: 1.3, glass: M.glassDark, bars: { n: 3, t: 0.09, rows: [2.5], m: bar } }]); m.wall(-w / 2, w / 2, 5.2, H, w / 2, 0.5, wall, [{ x: -2.1, w: 1.15, y: 11.2, h: 2.9, glass: M.glassDark }, { x: 0, w: 1.15, y: 11.2, h: 2.9, glass: M.glassDark }, { x: 2.1, w: 1.15, y: 11.2, h: 2.9, glass: M.glassDark }]); m.box(-w / 2 - 0.14, 5.0, w / 2 - 0.1, w / 2 + 0.14, 5.35, w / 2 + 0.16, M.white); m.box(-w / 2 - 0.14, 10.1, w / 2 - 0.1, w / 2 + 0.14, 10.4, w / 2 + 0.14, M.white); }); m.box(x - w / 2 + 0.7, 5, -2.4 - w / 2 + 0.7, x + w / 2 - 0.7, H, -2.4 + w / 2 - 0.7, M.shade); m.hip(x - w / 2, -2.4 - w / 2, x + w / 2, -2.4 + w / 2, H, 3.5, M.tile, { o: 1.1, e: 0.36, under: M.wood }); }
  // the wings: a row of places to eat, plain words on the signs
  const shop = (x0, w, h, d, c, sign, awn, stripe) => { const x1 = x0 + w, xc = (x0 + x1) / 2; m.box(x0, 0, -26, x1, h, d, c); m.box(x0 - 0.12, h, -26, x1 + 0.12, h + 0.5, d + 0.22, M.white); m.box(x0 + 0.9, 0.35, d, x1 - 0.9, 3.3, d + 0.08, M.glassDark); for (let x = x0 + 0.9; x <= x1 - 0.85; x += (w - 1.8) / 5) m.box(x - 0.05, 0.3, d, x + 0.05, 3.35, d + 0.14, bar); m.box(x0 + 0.8, 0, d, x1 - 0.8, 0.4, d + 0.16, M.rust);
    const A = mat(awn), B = mat(stripe), n = Math.round((w - 1.2) / 0.62); for (let i = 0; i < n; i++) { const a = x0 + 0.6 + ((w - 1.2) * i) / n, b = x0 + 0.6 + ((w - 1.2) * (i + 1)) / n; m.quad([a, 3.35, d + 2.0], [b, 3.35, d + 2.0], [b, 4.35, d], [a, 4.35, d], i % 2 ? A : B); m.quad([a, 3.05, d + 2.0], [b, 3.05, d + 2.0], [b, 3.35, d + 2.0], [a, 3.35, d + 2.0], i % 2 ? A : B); }
    const sw = Math.min(w - 2, sign.length * 0.98 + 0.8), k = words(m, sign, { fg: "#fffaf0", bg: "#33241b", font: "800 88px Arial, sans-serif" }); m.box(xc - sw / 2 - 0.12, 5.2, d, xc + sw / 2 + 0.12, 7.0, d + 0.2, M.wood); m.sign(xc - sw / 2, 5.3, d + 0.22, sw, 1.6, k, 0.25); };
  shop(20.8, 11, 9.0, 0.6, M.sand, "SUSHI", "#2f4f7a", "#f4efe2"); shop(31.8, 12, 10.2, -0.6, M.rust, "HOT POT", "#a92f28", "#f4efe2"); shop(43.8, 14, 8.6, 0.4, M.tan, "KABOB", "#3f6b4a", "#f4efe2");
  shop(-31.8, 11, 9.4, 0.6, M.cream, "CHAI", "#c8792c", "#f4efe2"); shop(-44.2, 12.4, 8.6, -0.4, M.ochre, "GRILL", "#3f6b4a", "#f4efe2"); shop(-58.2, 14, 9.6, 0.2, M.sand, "CAFE", "#a92f28", "#f4efe2");
  // patios
  const table = (x, z, c) => { m.cyl(x, z, 0.7, 0.76, 0.62, 0.62, mat("#e8e2d4"), 18); m.rod([x, 0, z], [x, 2.75, z], 0.035, M.iron, 6); m.cyl(x, z, 2.2, 2.85, 1.5, 0.06, mat(c), 8); m.cyl(x, z, 2.08, 2.2, 1.5, 1.5, mat(c), 8, false); for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + 0.5, X = x + Math.cos(a) * 1.02, Z = z + Math.sin(a) * 1.02; m.box(X - 0.2, 0.42, Z - 0.2, X + 0.2, 0.47, Z + 0.2, M.iron); m.box(X + Math.cos(a) * 0.18 - 0.17, 0.45, Z + Math.sin(a) * 0.18 - 0.05, X + Math.cos(a) * 0.18 + 0.17, 0.92, Z + Math.sin(a) * 0.18 + 0.05, M.iron); for (const e of [[-0.17, -0.17], [0.17, 0.17]]) m.rod([X + e[0], 0, Z + e[1]], [X + e[0], 0.43, Z + e[1]], 0.02, M.iron, 4); if (m.rnd() < 0.55) { m.ball(X, 0.82, Z, 0.17, 0.32, 0.14, mat(m.pick(["#3f6f9e", "#c94f3d", "#e2b04a", "#e7e2d6", "#6b8f5a", "#8f4a6b"])), 10); m.ball(X, 1.24, Z, 0.11, 0.13, 0.11, mat("#c99a78"), 10); m.ball(X, 1.29, Z, 0.12, 0.11, 0.12, mat(m.pick(["#3a2a20", "#1f1a18", "#7a5a38"])), 10); } } };
  const U = ["#c8392e", "#e2a736", "#2f6f73"]; [23.4, 27.4, 31.4, 35.6, 39.8, 44.4, 49].forEach((x, i) => { table(x, 5.6, U[i % 3]); table(x + 1.8, 9.4, U[(i + 1) % 3]); }); [-23.6, -27.8, -32, -36.4, -41, -46, -51].forEach((x, i) => { table(x, 5.6, U[(i + 2) % 3]); table(x - 1.8, 9.4, U[i % 3]); });
  for (const s of [1, -1]) for (let i = 0; i < 6; i++) planter(m, s * (21 + i * 5.4) - 1.7, 12.0, s * (21 + i * 5.4) + 1.7, 12.9, i % 2 ? FLOWER.red : FLOWER.yellow, { h: 0.55 });
  // palms, olives in pots, globe lamps, people
  for (const [x, z, h] of [[-11.2, 5.6, 12.4], [11.2, 5.6, 12.9], [-21.4, 8.4, 13.4], [26.1, 8.0, 12.8], [-33.6, 13.6, 12.2], [32.2, 13.8, 13.0], [0, 20, 13.6]]) m.palm(x, z, h, { r: 3.5, n: 46 });
  for (let i = 0; i < 14; i++) m.bloom(Math.cos((i / 14) * TAU) * 4.2, 20 + Math.sin((i / 14) * TAU) * 2.5, 0.8, i % 2 ? FLOWER.orange : FLOWER.purple, { y: 0.05 });
  for (let i = 0; i < 8; i++) { const a = 0.35 + (i / 8) * TAU, x = Math.cos(a) * 14.8, z = 20 + Math.sin(a) * 9.2; if (z > 25) continue; m.cyl(x, z, 0.05, 1.05, 0.62, 0.86, mat("#b56a45"), 20); m.tree(x, z, 4.6, { y: 0.7, cols: GREEN.olive, w: 0.34, trunk: 0.26, n: 1900 }); }
  for (const [x, z] of [[-6.8, 11.2], [6.8, 11.2], [-17.4, 13.8], [17.4, 13.8]]) lampPost(m, x, z, 4.4, 4);
  for (const [x, z, a, c, h] of [[-1.4, 7.4, NORTH, "#c94f3d", 1.7], [-0.6, 7.7, NORTH, "#e2b04a", 1.2], [0.3, 7.2, NORTH, "#3f6f9e", 1.72], [3.6, 11.4, 0.6, "#e7e2d6", 1.66], [-8.6, 9.4, -1.2, "#6b8f5a", 1.7], [13.4, 10.4, 1.4, "#8f4a6b", 1.64], [-14.6, 6.4, 1.8, "#2f6f8f", 1.7], [19.2, 11.4, -1.5, "#d98a3d", 1.7]]) m.person(x, z, a, { y: 0.06, top: c, h });
  for (let i = 0; i < 16; i++) m.tree(m.range(-120, 120), m.range(-60, -36), m.range(9, 13), { cols: GREEN.oak, n: 260, w: 0.42 }); hills(m, { rise: 60, z1: -140, dots: 60 });
  return { model: m, shot: { eye: [-17, 8.4, 66], to: [13.6, 7.9, 0], fov: 25.5, sun: [30, 42], around: [10, 5, 4], reach: 70, map: 4096, fog: 0.0011, puff: [0.4, 7.7] } };
}

// ---------------------------------------------------------------- McBean Parkway at the hospital
// From the City's map and the hospital as it stands: the parkway curves past a campus of low
// white, flat-roofed buildings. The new right-turn lanes (darker, with arrows) lead into the
// ER drive on the far side and onto Orchard Village Road on the near side.
function mcbean() {
  const m = new Model(44), flag = m.paint(190, 104, (c, w, h) => { for (let i = 0; i < 13; i++) { c.fillStyle = i % 2 ? "#f7f4ee" : "#b3252f"; c.fillRect(0, i * 8, w, 8); } c.fillStyle = "#27407c"; c.fillRect(0, 0, 76, 56); c.fillStyle = "#fff"; for (let r = 0; r < 5; r++) for (let k = 0; k < 6; k++) c.fillRect(7 + k * 12, 6 + r * 10, 4, 4); }), right = paintRight(m), ahead = paintAhead(m), er = words(m, "EMERGENCY", { bg: "#b5231f", fg: "#ffffff", font: "800 92px Arial, sans-serif" }), hsp = words(m, "HOSPITAL", { bg: "#1d4f8f", fg: "#ffffff" });
  const H = m.paint(120, 120, (c, w) => { c.fillStyle = "#1d5fae"; c.fillRect(0, 0, w, w); c.strokeStyle = "#fff"; c.lineWidth = 5; c.strokeRect(6, 6, w - 12, w - 12); c.fillStyle = "#fff"; c.font = "800 88px Arial, sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("H", w / 2, w / 2 + 5); });
  const old = M.old, W = 13.4, P = 4.0, Y = 0.02;
  m.earth(() => {
    m.sheet([[-400, 300], [400, 300], [400, -400], [-400, -400]], -0.05, M.lawn); m.sheet([[-300, W], [300, W], [300, -W], [-300, -W]], 0, old);
    // the new lanes: into the ER drive, and onto Orchard Village Road
    m.sheet([[70, -W], [58, -W - P], [-3, -W - P], [-3, -W]], 0.004, M.fresh); m.sheet([[-78, W], [-66, W + P], [21, W + P], [21, W]], 0.004, M.fresh);
    m.sheet([[-3, -W], [-3, -W - 5], [-6, -W - 9], [-6, -44], [-17, -44], [-17, -W - 9], [-21, -W]], 0.003, old); m.sheet([[21, W], [21, W + 5], [25, W + 11], [25, 200], [48, 200], [48, W + 11], [53, W]], 0.003, old);
    // median, curbs, walks
    m.sheet([[-300, 2.2], [-24, 2.2], [-22.4, 0], [-24, -2.2], [-300, -2.2]], 0.14, M.curb); m.sheet([[62, 2.2], [300, 2.2], [300, -2.2], [62, -2.2], [60.4, 0]], 0.14, M.curb); m.sheet([[-300, 1.8], [-24.4, 1.8], [-24.4, -1.8], [-300, -1.8]], 0.16, M.mulch); m.sheet([[62.4, 1.8], [300, 1.8], [300, -1.8], [62.4, -1.8]], 0.16, M.mulch);
    const walk = (pts) => { m.strip(pts, 2.6, 0.12, M.walk); }; walk([[300, -W - 2], [72, -W - 2], [58, -W - P - 2], [-1.4, -W - P - 2], [-3.4, -W - 11], [-3.4, -44]]); walk([[-300, -W - 2], [-22.8, -W - 2], [-19.4, -W - 10], [-19.4, -44]]); walk([[-300, W + 2], [-79, W + 2], [-65, W + P + 2], [19.6, W + P + 2], [22.8, W + 12], [22.8, 120]]); walk([[300, W + 2], [54.6, W + 2], [50.2, W + 12], [50.2, 120]]);
    const L = (a, b, z, w, mt, d) => m.strip([[a, z], [b, z]], w, Y, mt, d); for (const s of [1, -1]) { L(-200, -26, s * 5.9, 0.16, M.line, [3, 6]); L(-200, -26, s * 9.5, 0.16, M.line, [3, 6]); L(64, 200, s * 5.9, 0.16, M.line, [3, 6]); L(64, 200, s * 9.5, 0.16, M.line, [3, 6]); L(-200, -26, s * 2.5, 0.14, M.yellow); L(64, 200, s * 2.5, 0.14, M.yellow); L(-22, 14, s * 5.9, 0.16, M.line, [3, 6]); L(-22, 14, s * 9.5, 0.16, M.line, [3, 6]); L(-2, 14, s * 0.3, 0.14, M.yellow); }
    L(6, 58, -W, 0.2, M.line); L(-66, 8, W, 0.2, M.line); m.strip([[36.4, W + 14], [36.4, 160]], 0.16, Y, M.yellow); m.strip([[30.6, W + 14], [30.6, 160]], 0.16, Y, M.line, [3, 6]); m.strip([[42.4, W + 14], [42.4, 160]], 0.16, Y, M.line, [3, 6]);
    // crossings
    for (let z = -12.4; z < 12.6; z += 1.5) { m.box(15.2, 0, z, 18.8, Y, z + 0.8, M.line); m.box(55.0, 0, z, 58.6, Y, z + 0.8, M.line); } for (let x = 26.2; x < 47; x += 1.5) m.box(x, 0, W + 5.4, x + 0.8, Y, W + 8.8, M.line);
  });
  for (const x of [46, 30, 14]) m.mark(x, -W - P / 2, heading(WEST), 2.6, 5.4, right, Y); for (const x of [-52, -34, -16, 2]) m.mark(x, W + P / 2, heading(EAST), 2.6, 5.4, right, Y); for (const k of [4.2, 7.7, 11.4]) { m.mark(8, k, heading(EAST), 1.5, 4.6, ahead, Y); m.mark(66, -k, heading(WEST), 1.5, 4.6, ahead, Y); }
  // the campus
  const block = (x0, z0, w, d, floors, { wall = M.white, face = 3.7, base = M.sand, y = 0 } = {}) => { const h = floors * face + 1; m.box(x0, y, z0 - d, x0 + w, y + h, z0, wall, M.concrete); m.box(x0 - 0.12, y, z0 - d - 0.12, x0 + w + 0.12, y + 1.1, z0 + 0.12, base); m.box(x0 - 0.2, y + h - 0.2, z0 - d - 0.2, x0 + w + 0.2, y + h + 0.35, z0 + 0.2, M.cream);
    for (let i = 0; i < floors; i++) { const a = y + i * face + 1.5, b = a + 1.55; m.box(x0 + 1.2, a, z0, x0 + w - 1.2, b, z0 + 0.1, M.glass); m.box(x0 - 0.1, a, z0 - d + 1.2, x0, b, z0 - 1.2, M.glass); m.box(x0 + w, a, z0 - d + 1.2, x0 + w + 0.1, b, z0 - 1.2, M.glass); for (let x = x0 + 1.2; x < x0 + w - 1; x += 2.6) m.box(x - 0.09, a, z0 + 0.04, x + 0.09, b, z0 + 0.16, wall); for (let z = z0 - d + 1.2; z < z0 - 1; z += 2.6) { m.box(x0 - 0.16, a, z - 0.09, x0 - 0.04, b, z + 0.09, wall); m.box(x0 + w + 0.04, a, z - 0.09, x0 + w + 0.16, b, z + 0.09, wall); } }
    for (let i = 0; i < 4; i++) { const x = m.range(x0 + 3, x0 + w - 5), z = m.range(z0 - d + 3, z0 - 4), q = m.range(1.6, 3.2); m.box(x, y + h + 0.1, z, x + q, y + h + m.range(0.9, 1.8), z + q * 0.8, M.steel); } return h; };
  block(2, -52, 58, 26, 3); block(62, -58, 34, 30, 5, { wall: mat("#eee9de", "stucco") }); block(-66, -50, 42, 30, 2, { wall: M.sand }); block(-26, -76, 40, 22, 4); block(100, -48, 44, 30, 2, { wall: M.cream }); block(-116, -56, 44, 26, 3);
  // the ER entrance: a deep canopy over the drive, its name in white on red
  m.box(-1, 0, -52, 22, 5.6, -44, M.white, M.concrete); m.box(2, 0.3, -44, 19, 3.7, -43.9, M.glassDark); m.box(-19, 4.3, -44.6, 20, 5.5, -33.4, M.white, M.concrete); for (const x of [-17.6, -4.4, 7, 18.6]) for (const z of [-34.6, -42]) m.cyl(x, z, 0, 4.4, 0.42, 0.42, M.sand, 14); m.box(-15.4, 4.35, -33.4, 3.4, 7.0, -33.1, mat("#b5231f")); m.sign(-15.2, 4.5, -33.08, 18.4, 2.35, er, 0.45); m.sign(23, 9.2, -51.86, 17, 2.1, hsp, 0.3);
  m.earth(() => m.sheet([[-18, -33], [22, -33], [22, -44], [-18, -44]], 0.006, old));
  // the corner sign, the flag, the big pine out front
  m.box(4.6, 0, -24.4, 10.6, 3.6, -23.8, mat("#1d4f8f")); m.sign(4.8, 1.9, -23.78, 5.6, 1.5, er, 0.35); m.sign(6.6, 0.25, -23.78, 1.6, 1.5, H, 0.3); m.rod([-24.4, 0, -20.4], [-24.4, 4.2, -20.4], 0.07, M.steel); m.box(-25.4, 2.9, -20.44, -23.4, 4.9, -20.36, M.steel); m.sign(-25.4, 2.9, -20.34, 2, 2, H, 0.3);
  m.pine(31, -28, 21, { n: 5200 }); m.rod([18.6, 0, -27], [18.6, 15, -27], 0.09, M.steel, 8, 0.05); m.at(18.7, 12.7, -27, 0.5, () => m.sign(0, 0, 0, 3.8, 2.1, flag));
  for (const [x, z, h] of [[-32, -24, 8], [-44, -26, 9], [-57, -24, 8], [-70, -27, 9], [44, -30, 8], [56, -34, 9], [70, -26, 8], [84, -28, 9], [98, -26, 8], [-88, -26, 8], [114, -27, 9], [-28, -40, 9], [26, -38, 7]]) m.tree(x, z, h, { cols: m.pick([GREEN.street, GREEN.oak]), n: 1500 });
  for (const x of [-34, -45, -56, -67, -78, -89, 72, 83, 94, 105]) m.tree(x, 0, 5.6, { y: 0.1, cols: GREEN.street, w: 0.32, n: 1100 }); for (let x = -100; x < 120; x += 2.1) if (x < -26 || x > 64) m.bloom(x, m.range(-0.7, 0.7), 0.75, m.pick([FLOWER.purple, FLOWER.yellow, FLOWER.white]), { y: 0.12, n: 60 });
  for (let x = -62; x < 0; x += 1.9) m.bush(x, -W - 6.6 + m.range(-0.3, 0.3) - (x > -24 ? 100 : 0), 0.85, GREEN.shrub, { n: 70 }); for (let x = 4; x < 58; x += 1.9) if (x < 4 || x > 12) m.bush(x, -W - P - 5.2, 0.85, GREEN.shrub, { n: 70 });
  // the near side: homes behind trees
  for (const [x, z, h] of [[-40, 27, 7], [-24, 26, 7.5], [-8, 28, 7], [8, 27, 6.6], [58, 27, 7], [70, 26, 7.5]]) m.tree(x, z, h, { cols: GREEN.street, n: 1300 });
  // signals
  for (const [x, z, a] of [[19.6, W + P + 1.2, 0], [55, -W - 1.4, Math.PI]]) m.at(x, 0, z, a, () => { m.rod([0, 0, 0], [0, 7.2, 0], 0.13, M.steel, 8); m.rod([0, 6.4, 0], [0, 7.2, -11], 0.09, M.steel, 8); for (const d of [4.6, 7.6, 10.6]) { m.box(-0.18, 6.1, -d - 0.2, 0.18, 7.3, -d + 0.2, mat("#1c1d1f")); } });
  // traffic: an ambulance in the new lane, first of all
  m.at(22, 0, -W - P / 2, WEST, () => { const B = mat("#f6f7f5", "paint", 0.8), R = mat("#c62828"), K = mat("#17181a"); m.box(-1.12, 0.5, -3.3, 1.12, 2.75, 1.0, B); m.box(-1.0, 0.5, 1.0, 1.0, 1.35, 2.9, B); m.quad([1.0, 1.35, 2.2], [1.0, 1.35, 1.0], [0.95, 2.3, 1.0], [0.95, 2.3, 1.35], M.glassDark); m.quad([-1.0, 1.35, 1.0], [-1.0, 1.35, 2.2], [-0.95, 2.3, 1.35], [-0.95, 2.3, 1.0], M.glassDark); m.quad([-1, 1.35, 2.2], [1, 1.35, 2.2], [0.95, 2.3, 1.35], [-0.95, 2.3, 1.35], M.glassDark); m.box(-0.96, 2.3, 0.9, 0.96, 2.42, 1.4, B); for (const s of [1, -1]) { m.box(s * 1.13 - 0.01, 1.05, -3.3, s * 1.13 + 0.01, 1.42, 1.0, R); m.box(s * 1.13 - 0.012, 1.75, -1.7, s * 1.13 + 0.012, 1.95, -0.9, R); m.box(s * 1.13 - 0.012, 1.45, -1.4, s * 1.13 + 0.012, 2.25, -1.2, R); for (const wz of [-2.3, 2.0]) m.rod([s * 0.8, 0.42, wz], [s * 1.14, 0.42, wz], 0.42, K, 14); } m.box(-1.0, 2.75, 0.5, 1.0, 2.95, 0.85, mat("#d8232a", "glow", 1.4)); m.box(-1.0, 2.75, -3.2, 1.0, 2.93, -2.95, mat("#d8232a", "glow", 1.4)); });
  for (const [x, z, a, c, k] of [[44, -W - P / 2, WEST, "#33506e", "suv"], [-2, W + P / 2, EAST, "#c9cdd0", "suv"], [-26, W + P / 2, EAST, "#8b1e22", "car"], [9, 4.2, EAST, "#e8eaea", "car"], [9.4, 11.4, EAST, "#2f3a45", "suv"], [-6, 7.7, EAST, "#d8d2c4", "car"], [-44, 4.2, EAST, "#33506e", "car"], [-58, 11.4, EAST, "#e8eaea", "suv"], [66, -4.2, WEST, "#1c1d1f", "car"], [74, -7.7, WEST, "#e8eaea", "suv"], [-34, -7.7, WEST, "#9aa3a8", "car"], [-62, -11.4, WEST, "#8b1e22", "suv"], [92, -11.4, WEST, "#c9cdd0", "car"], [31, 44, SOUTH, "#e8eaea", "car"], [39.4, 36, NORTH, "#33506e", "suv"], [39.4, 47, NORTH, "#d8d2c4", "car"]]) m.car(x, z, a, c, { kind: k });
  for (let i = 0; i < 9; i++) if (i !== 4) m.car(30 + i * 3.1, -40.6, m.rnd() < 0.5 ? NORTH : SOUTH, m.pick(CARS), { kind: m.pick(["car", "suv"]) }); m.earth(() => m.sheet([[27, -36.6], [58, -36.6], [58, -46], [27, -46]], 0.004, old));
  for (let i = 0; i < 60; i++) m.tree(m.range(-190, 210), m.range(-170, -92), m.range(8, 13), { cols: m.pick([GREEN.oak, GREEN.street]), n: 260, w: 0.42 }); hills(m, { rise: 62, z1: -190, dots: 90 });
  return { model: m, shot: { eye: [-47, 33, 57], to: [9.5, 1.6, -15], fov: 27, sun: [38, 44], around: [6, 4, -16], reach: 92, map: 4096, fog: 0.00125, puff: [8.8, 3.1] } };
}

// ---------------------------------------------------------------- Magic Mountain Parkway
// From the City's plan and its aerial: three lanes each way, fresh paving, a planted median,
// rows of trees, clay-roofed apartments, and the park's coasters at the west end.
function magic() {
  const m = new Model(62), W = 3.0, lane = 3.5, E = W + 0.4 + lane * 3 + 1.8, far = -340;
  m.earth(() => {
    m.sheet([[-400, 90], [400, 90], [400, -700], [-400, -700]], -0.04, M.lawn);
    for (const s of [1, -1]) {
      const X = (a, b) => [[s * a, 70], [s * b, 70], [s * b, far], [s * a, far]], L = (x, w, mt, dash) => m.strip([[s * x, 70], [s * x, far]], w, 0.02, mt, dash);
      m.sheet(X(W - 0.1, E), 0, M.fresh); m.sheet(X(E, E + 0.3), 0.15, M.curb); m.sheet(X(E + 0.3, E + 2.7), 0.14, M.walk);
      L(W + 0.35, 0.13, M.yellow); L(W + 0.4 + lane, 0.14, M.line, [3, 7]); L(W + 0.4 + lane * 2, 0.14, M.line, [3, 7]); L(W + 0.4 + lane * 3, 0.16, M.line);
    }
  });
  m.slab([[-W, 70], [W, 70], [W, far], [-W, far]], 0, 0.17, M.curb, M.curb); m.earth(() => m.sheet([[-W + 0.3, 70], [W - 0.3, 70], [W - 0.3, far], [-W + 0.3, far]], 0.19, mat("#a8937c", "hill")));
  // the planting: lavender, grasses, agave and boulders under small flowering trees
  const stone = mat("#b9ab97", "stucco"), AGAVE = [lin("#7f9a8c"), lin("#b4c6b2")];
  for (let z = 24; z > -230; z -= z > -40 ? 0.62 : z > -90 ? 1.2 : 2.6) {
    const near = z > -40, x = m.range(-2.3, 2.3), k = m.rnd(), o = { y: 0.18 };
    if (k < 0.46) m.bloom(x, z, m.range(0.42, 0.66), m.pick([FLOWER.purple, FLOWER.purple, FLOWER.orange, FLOWER.yellow]), { ...o, h: 0.95, n: near ? 120 : 50 });
    else if (k < 0.74) m.blades(x, z, 0.5, m.range(0.8, 1.25), GREEN.grass, { ...o, n: near ? 60 : 24, w: 0.03, lean: 0.55 });
    else if (k < 0.88) m.blades(x, z, 0.35, 0.75, AGAVE, { ...o, n: 22, w: 0.085, lean: 0.8 });
    else if (k < 0.95) m.bush(x, z, 0.55, GREEN.sage, { ...o, n: 110 });
    else m.ball(x, 0.28, z, m.range(0.35, 0.6), m.range(0.25, 0.42), m.range(0.35, 0.55), stone, 9);
  }
  for (let z = 9, i = 0; z > -240; z -= 11.5, i++) m.tree(m.range(-0.4, 0.4), z, i % 2 ? 6.4 : 5.4, { y: 0.15, cols: i % 2 ? GREEN.street : [lin("#c0567f"), lin("#e79ab6")], w: 0.33, trunk: 0.36, ...(z > -20 ? { n: 9000, size: 0.075 } : { n: z > -60 ? 2600 : 700 }) });
  // both sides: a double row of trees, then the apartments
  for (const s of [1, -1]) {
    for (let z = 14; z > -260; z -= 9.4) m.tree(s * (E + 4.2) + m.range(-0.4, 0.4), z + (s > 0 ? 3 : 0), m.range(7.6, 9.4), { cols: m.pick([GREEN.street, GREEN.oak]), w: 0.35, n: z > -70 ? 1900 : 520 });
    for (let z = 20; z > -200; z -= 2.1) m.bush(s * (E + 6.8), z, m.range(0.7, 0.95), GREEN.shrub, { n: z > -50 ? 110 : 40 });
    [[-2, 36, 3, M.cream], [-46, 40, 3, M.tan], [-94, 40, 4, M.sand], [-142, 42, 3, M.ochre], [-194, 46, 4, M.cream]].forEach(([z, w, f, c], i) => flats(m, s * (E + 13 + (i % 2) * 1.5), z - 14, s > 0 ? -Math.PI / 2 : Math.PI / 2, w, 17, f, c, { roof: i % 2 ? M.tileRed : M.tile }));
    for (let z = -4; z > -260; z -= 44) { m.rod([s * (E + 0.9), 0.1, z], [s * (E + 0.9), 9.4, z], 0.1, M.steel, 8, 0.07); m.rod([s * (E + 0.9), 9.2, z], [s * (E - 2.2), 9.9, z], 0.055, M.steel, 6); m.box(s * (E - 2.6) - 0.5, 9.82, z - 0.15, s * (E - 2.6) + 0.5, 9.95, z + 0.15, M.steel); }
  }
  // the coasters over the trees, with dry hills behind them
  coaster(m, [[-150, -470, 12], [-128, -470, 20], [-84, -470, 84], [-68, -470, 82], [-48, -468, 24], [-26, -466, 16], [-8, -464, 58], [10, -464, 26], [28, -466, 48], [46, -468, 14]], "#d1452f", "#ece7dd", { t: 0.8, thin: 0.4, every: 9 });
  coaster(m, [[18, -500, 10], [40, -500, 18], [70, -500, 68], [86, -500, 64], [104, -500, 20], [122, -498, 44], [140, -498, 18], [160, -498, 12]], "#2f7fb8", "#dfe3e6", { t: 0.8, thin: 0.4, every: 10 });
  hills(m, { rise: 44, z1: -520, z0: -1100, dots: 60 });
  for (let i = 0; i < 60; i++) m.tree(m.range(-170, 170), m.range(-430, -350), m.range(9, 14), { cols: m.pick([GREEN.oak, GREEN.street]), n: 220, w: 0.42 });
  const at = (k) => W + 0.4 + lane * (k + 0.5);
  for (const [k, z, c, kind] of [[0, -14, "#e8eaea", "car"], [1, -34, "#33506e", "suv"], [2, -8, "#8b1e22", "suv"], [0, -66, "#2f3a45", "suv"], [2, -58, "#d8d2c4", "car"], [1, -98, "#e8eaea", "suv"], [2, -130, "#1c1d1f", "car"]]) m.car(at(k), z, NORTH, c, { kind });
  for (const [k, z, c, kind] of [[0, -6, "#c9cdd0", "suv"], [1, -26, "#8b1e22", "car"], [2, -46, "#e8eaea", "suv"], [0, -58, "#33506e", "car"], [1, -86, "#e8eaea", "car"], [2, -112, "#2f3a45", "suv"]]) m.car(-at(k), z, SOUTH, c, { kind });
  m.person(E + 1.6, -9, SOUTH, { y: 0.14, top: "#2f6f8f" }); m.person(E + 2.2, -10, SOUTH, { y: 0.14, top: "#e2b04a", h: 1.62 }); m.bike(-(E - 0.8), -12, SOUTH, { color: "#2f6fb0", top: "#e8582e" });
  return { model: m, shot: { eye: [5.6, 6.1, 23], to: [-0.9, 3.2, -22], fov: 38, sun: [-46, 38], around: [0, 2, -34], reach: 88, map: 4096, fog: 0.0011, puff: [2.6, 6.4] } };
}
// Stucco apartments with a clay hip roof, their front facing +z.
function flats(m, x, z, a, w, d, floors, wall, { roof = M.tile } = {}) {
  const f = 3.1, H = floors * f + 0.5, n = Math.round(w / 4.1), b = w / n;
  m.at(x, 0, z, a, () => {
    m.box(-w / 2, 0, -d, w / 2, H, 0, wall); m.hip(-w / 2, -d, w / 2, 0, H, 2.7, roof, { o: 0.9, e: 0.26, under: M.wood }); m.box(-w / 2 - 0.08, 0, -d - 0.08, w / 2 + 0.08, 0.9, 0.08, M.taupe);
    for (let i = 0; i < n; i++) for (let k = 0; k < floors; k++) {
      const X = -w / 2 + (i + 0.5) * b, y = k * f + 0.5;
      if (i % 3 === 1) { m.box(X - 1.3, y, 0, X + 1.3, y + 2.3, 0.06, M.glassDark); m.box(X - 1.55, y - 0.16, 0, X + 1.55, y, 1.3, M.white); for (let q = -1.5; q <= 1.51; q += 0.3) m.box(X + q - 0.02, y, 1.22, X + q + 0.02, y + 0.95, 1.26, M.iron); m.box(X - 1.55, y + 0.93, 1.2, X + 1.55, y + 0.99, 1.28, M.iron); }
      else win(m, X, y + 0.75, 0, 1.5, 1.45, { ny: 1 });
    }
    for (const s of [1, -1]) for (let k = 0; k < floors; k++) for (const q of [-d * 0.28, -d * 0.72]) m.at((s * w) / 2, 0, q, (s * Math.PI) / 2, () => win(m, 0, k * f + 1.25, 0, 1.4, 1.45, { ny: 1 }));
    for (const s of [-1, 1]) { const X = s * w * 0.31; m.box(X - 2.6, 0, 0, X + 2.6, H + 0.9, 1.7, M.white); m.hip(X - 2.6, -2.2, X + 2.6, 1.7, H + 0.9, 1.3, roof, { o: 0.6, e: 0.22, under: M.wood }); for (let k = 0; k < floors; k++) win(m, X, k * f + 1.25, 1.7, 2.2, 1.5, { nx: 3, ny: 1 }); }
  });
}

// ---------------------------------------------------------------- Via Princessa Park
// From the City's rendering and the park designer's drawings: two long lawns that hold four
// lit fields, a pale path winding round them like water, and along the railway a plaza with
// a green-roofed building, blue shade sails on timber posts and blue hoops, a play place of
// logs and boulders under red-flowering trees, and four blue pickleball courts in a row.
function park() {
  const m = new Model(26), FW = 62, FL = 96, gap = 6, mid = 9, X = [-(mid + FW * 1.5 + gap), -(mid + FW * 0.5), mid + FW * 0.5, mid + FW * 1.5 + gap];
  const pale = mat("#ddd3c0", "paving", 3), soil = mat("#a98a66", "hill"), log = mat("#a9794c", "wood", 0.1), stone = mat("#d3bf9d", "stucco"), blue = mat("#456fb4", "paint", 0.6), RED = [lin("#a94a58"), lin("#dd8f95")];
  m.earth(() => {
    m.sheet([[-600, 300], [600, 300], [600, -300], [-600, -300]], -0.05, mat("#bda27a", "hill")); m.sheet([[-170, 93], [170, 93], [170, -72], [-170, -72]], -0.03, soil);
    for (const s of [1, -1]) for (let i = 0; i < 16; i++) { const a = s > 0 ? mid - 3 : X[0] - FW / 2 - 5, b = s > 0 ? X[3] + FW / 2 + 5 : -mid + 3, z = -51 + i * 6.4; m.sheet([[a, z], [b, z], [b, z + 6.4], [a, z + 6.4]], 0.02, mat(i % 2 ? "#6e8f55" : "#7c9c63", "turf")); }
    for (const x of X) {
      const a = x - FW / 2, b = x + FW / 2, h = FL / 2, L = (pts) => m.strip(pts, 0.4, 0.05, M.line);
      L([[a, -h + 2], [b, -h + 2]]); L([[a, h - 2], [b, h - 2]]); L([[a, -h + 2], [a, h - 2]]); L([[b, -h + 2], [b, h - 2]]); L([[a, 0], [b, 0]]);
      L(Array.from({ length: 33 }, (_, i) => [x + Math.cos((i / 32) * TAU) * 9, Math.sin((i / 32) * TAU) * 9])); for (const s of [1, -1]) { L([[x - 18, s * (h - 2)], [x - 18, s * (h - 17)], [x + 18, s * (h - 17)], [x + 18, s * (h - 2)]]); L([[x - 8, s * (h - 2)], [x - 8, s * (h - 7.5)], [x + 8, s * (h - 7.5)], [x + 8, s * (h - 2)]]); }
    }
    // the winding path, and the walk between the lawns
    m.strip(curve([[-150, 58], [-110, 56], [-70, 57], [-30, 55.5], [10, 57], [50, 55.5], [95, 58], [128, 55], [150, 46], [154, 26], [146, 8], [153, -14], [148, -38], [132, -56], [90, -59], [40, -57], [0, -60], [-60, -57], [-120, -60], [-150, -50], [-155, -10], [-148, 30], [-150, 58]]), 6.4, 0.04, pale); m.strip([[0, 58], [0, -58]], 4.6, 0.035, pale);
  });
  for (const x of X) for (const s of [1, -1]) goal(m, x, s * (FL / 2 - 2), s);
  for (const x of [X[0] - FW / 2 - 4.5, -mid + 2.4, mid - 2.4, X[3] + FW / 2 + 4.5]) for (const z of [-34, 34]) { m.rod([x, 0, z], [x, 23, z], 0.24, M.steel, 8, 0.14); m.at(x, 23, z, 0, () => { for (let r = 0; r < 2; r++) { m.box(-1.9, r * 0.9 - 0.1, -0.12, 1.9, r * 0.9, 0.12, M.steel); for (let k = -2; k <= 2; k++) m.ball(k * 0.85, r * 0.9 + 0.3, 0.1, 0.34, 0.3, 0.26, mat("#fff8e4", "glow", 1.5), 8); } }); }
  X.forEach((x, f) => { const kits = [["#c8322b", "#f2f0ea"], ["#2b5fb0", "#f0b32c"], ["#e8782a", "#23548a"], ["#7a3f98", "#f2f0ea"]][f]; for (let i = 0; i < 18; i++) m.person(x + m.range(-24, 24), m.range(-34, 38), m.rnd() * TAU, { top: kits[i % 2], legs: i % 2 ? "#2a3140" : "#f0eee8", h: 1.75, stride: 0.42 }); });

  // the plaza: bands of white, tan and grey concrete that run like a stream
  const flow = m.paint(880, 360, (c, w, h) => { c.fillStyle = "#cbb291"; c.fillRect(0, 0, w, h); const band = (y, t, a, col, p) => { c.fillStyle = col; c.beginPath(); for (let x = 0; x <= w; x += 8) c.lineTo(x, y + a * Math.sin(x / 118 + p)); for (let x = w; x >= 0; x -= 8) c.lineTo(x, y + t + a * 0.8 * Math.sin(x / 104 + p + 0.8)); c.fill(); }; band(26, 62, 24, "#ece5d8", 0.4); band(118, 58, 30, "#a79d92", 1.2); band(196, 64, 26, "#ece5d8", 2.0); band(292, 52, 20, "#a79d92", 3.0); });
  m.earth(() => m.mark(-23, 74, 0, 80, 34, flow, 0.05));
  // the building: tan walls on stone, a green metal roof with a gable over the door
  m.at(-47, 0, 81.5, 0, () => {
    const roof = mat("#477f63", "paint", 0.3), seam = mat("#3c6f56", "paint", 0.3), wallM = mat("#d9b98c", "stucco"), rock = mat("#cfc8ba", "brick"); m.box(-9, 0, -5, 9, 3.6, 5, wallM); m.box(-9.12, 0, -5.12, 9.12, 1.15, 5.12, rock); for (const x of [-9, -3, 3, 9]) for (const z of [-5, 5]) m.box(x - 0.5, 0, z - 0.5, x + 0.5, 3.6, z + 0.5, rock);
    m.gable(-9, -5, 9, 5, 3.6, 3.1, roof, { along: "x", o: 1.5, e: 0.24, under: M.white, end: wallM }); for (let x = -10.2; x < 10.4; x += 0.85) for (const s of [1, -1]) m.rod([x, 3.9, s * 6.45], [x, 6.96, 0], 0.045, seam, 4); m.rod([-10.4, 6.96, 0], [10.4, 6.96, 0], 0.12, seam, 6);
    m.gable(-3.4, -9.4, 3.4, 0, 3.6, 2.2, roof, { along: "z", o: 0.8, e: 0.24, under: M.white, end: wallM }); for (const x of [-3, 3]) m.box(x - 0.42, 0, -9.2, x + 0.42, 3.6, -8.4, rock);
    for (const x of [-6, 0, 6]) m.box(x - 0.9, 2.2, 5, x + 0.9, 3.0, 5.08, M.glassDark); m.box(8.99, 0, -1.2, 9.16, 2.3, 0.2, M.iron);
  });
  // blue shade sails, each a square of cloth pulled tight between four timber posts
  const cloth = mat("#86b6c2"), sail = (x, z, a, w, d, H) => m.at(x, 0, z, a, () => {
    const C = [[-w, -d], [w, -d], [w, d], [-w, d]], n = 10, P = (i, j) => { let u = (i / n) * 2 - 1, v = (j / n) * 2 - 1; const y = ((1 - u) * (1 - v) * H[0] + (1 + u) * (1 - v) * H[1] + (1 + u) * (1 + v) * H[2] + (1 - u) * (1 + v) * H[3]) / 4 - 0.35 * (1 - u * u) * (1 - v * v), a2 = 1 - 0.17 * (1 - v * v), b2 = 1 - 0.17 * (1 - u * u); return [u * w * a2, y, v * d * b2]; };
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const p = P(i, j), q = P(i + 1, j), r = P(i + 1, j + 1), s = P(i, j + 1); m.quad(s, r, q, p, cloth); m.quad(p, q, r, s, cloth); }
    C.forEach(([p, q], k) => m.rod([p * 1.05, 0, q * 1.05], [p * 1.03, H[k] + 0.35, q * 1.03], 0.2, M.timber, 8));
  });
  sail(-26, 79.5, 0.12, 6.4, 5.0, [6.2, 4.4, 5.8, 4.2]); sail(-12.4, 81, -0.1, 5.8, 4.6, [4.4, 6.2, 4.4, 5.9]); sail(-43, 65.5, 0.2, 5.4, 4.2, [5.6, 4.2, 5.8, 4.3]); sail(6.5, 67, -0.25, 5.2, 4.2, [4.4, 5.8, 4.2, 5.6]);
  const hoop = (x, z, a, r, k) => m.at(x, 0, z, a, () => { for (let i = 0; i < 16; i++) { const p = (t) => [Math.cos((t / 16) * Math.PI) * r, Math.sin((t / 16) * Math.PI) * r * k, 0]; m.rod(p(i), p(i + 1), 0.17, blue, 7); } });
  for (let i = 0; i < 3; i++) { hoop(-1.5 + i * 1.1, 74, 1.15, 3.4 - i * 0.35, 1.15); hoop(-57 + i * 1.1, 68, 1.35, 3.2 - i * 0.35, 1.15); }
  // the low walls of the ramps that lead to the tunnel under the tracks
  for (const [z, h, x0, x1] of [[90.2, 0.9, -20, 12], [87.6, 0.7, -16, 12]]) { m.box(x0, 0, z - 0.2, x1, h, z + 0.2, M.slab); for (let x = x0; x <= x1; x += 2) m.rod([x, h, z], [x, h + 0.9, z], 0.035, M.iron, 5); m.rod([x0, h + 0.9, z], [x1, h + 0.9, z], 0.035, M.iron, 5); }
  // the play place: a treehouse with a slide, hoops shrinking like a fish's ribs, logs, boulders
  const blob = (cx, cz, rx, rz, y, c, k = 3, w = 0.12) => m.earth(() => m.sheet(Array.from({ length: 48 }, (_, i) => { const t = (i / 48) * TAU, r = 1 + w * Math.sin(k * t + 0.6); return [cx + Math.cos(t) * rx * r, cz + Math.sin(t) * rz * r]; }), y, mat(c)));
  blob(-20, 66, 13, 5.6, 0.07, "#d9c39c", 3); blob(-21, 66.4, 10.5, 2.0, 0.085, "#4f9fc4", 4, 0.3); treehouse(m, -25.5, 65.2); for (let i = 0; i < 7; i++) hoop(-15.8 + i * 1.05, 66, Math.PI / 2, 1.9 - Math.abs(i - 2) * 0.27, 1.05);
  const logs = (x, z, k) => { for (let i = 0; i < k; i++) { const a = m.rnd() * TAU, l = m.range(1.8, 3.2), y = m.range(0.3, 1.1), d = [Math.cos(a) * l, Math.sin(a) * l], o = [m.range(-1.6, 1.6), m.range(-1.4, 1.4)]; m.rod([x + o[0] - d[0], 0.3, z + o[1] - d[1]], [x + o[0] + d[0], y, z + o[1] + d[1]], 0.3, log, 9); } }, rocks = (x, z, k, s = 1) => { for (let i = 0; i < k; i++) { const r = m.range(0.5, 1.15) * s; m.ball(x + m.range(-3, 3) * s, r * 0.35, z + m.range(-2, 2) * s, r * m.range(0.9, 1.4), r * 0.8, r, stone, 8); } };
  logs(-9.5, 64, 4); rocks(-34, 63.4, 5);
  // four pickleball courts in a row beside the railway, in one tall fence
  m.earth(() => m.sheet([[18.6, 65], [62.4, 65], [62.4, 87], [18.6, 87]], 0.06, mat("#52688f"))); for (let i = 0; i < 4; i++) court(m, 25.1 + i * 10.3, 76, i);
  for (let x = 18.6; x <= 62.5; x += 2.92) for (const z of [65, 87]) m.rod([x, 0, z], [x, 3, z], 0.05, M.iron, 5); for (let z = 67.75; z < 87; z += 2.75) for (const x of [18.6, 62.4]) m.rod([x, 0, z], [x, 3, z], 0.05, M.iron, 5); for (const y of [0.15, 1.5, 3]) m.rod([18.6, y, 65], [62.4, y, 65], 0.035, M.iron, 5), m.rod([18.6, y, 87], [62.4, y, 87], 0.035, M.iron, 5), m.rod([18.6, y, 65], [18.6, y, 87], 0.035, M.iron, 5), m.rod([62.4, y, 65], [62.4, y, 87], 0.035, M.iron, 5);

  // planting: sage, grasses and boulders, red-flowering trees by the play places
  const beds = [[-8, 60.6, 17, 62.8], [11.5, 64, 17.6, 92], [64, 62, 146, 91], [-56, 88.6, 11, 93], [18, 88.4, 64, 93], [-140, 62, -66, 91]];
  for (const [x0, z0, x1, z1] of beds) for (let i = 0; i < ((x1 - x0) * (z1 - z0)) / 11; i++) { const x = m.range(x0, x1), z = m.range(z0, z1), q = m.rnd(); if (q < 0.4) m.blades(x, z, 0.6, m.range(0.8, 1.3), GREEN.grass, { n: 34, w: 0.05, lean: 0.55 }); else if (q < 0.7) m.bush(x, z, m.range(0.6, 1.1), m.pick([GREEN.sage, GREEN.shrub]), { n: 90 }); else if (q < 0.9) m.bloom(x, z, m.range(0.6, 0.95), m.pick([FLOWER.purple, FLOWER.purple, FLOWER.white]), { n: 70 }); else rocks(x, z, 1, 0.8); }
  for (const [x, z, h, c] of [[-6, 62.4, 7, RED], [-33.5, 60.8, 6.6, RED], [14.6, 62.8, 6.8, RED], [-58, 61, 7.4, GREEN.street], [14.6, 86, 6.6, GREEN.oak], [-33, 90, 5.6, GREEN.street], [1.5, 82.6, 6.2, GREEN.street], [-67, 86, 8, GREEN.oak], [-74, 74, 8, GREEN.street], [-84, 66, 8, GREEN.oak], [-98, 82, 8, GREEN.street], [68, 69, 8, GREEN.street], [74, 84, 8.6, GREEN.oak], [88, 66, 7, RED], [96, 78, 8, GREEN.street], [106, 88, 8.4, GREEN.oak], [116, 68, 7, RED], [128, 80, 8, GREEN.street]]) m.tree(x, z, h, { cols: c, w: 0.4, n: 1500 });
  for (let z = 46; z > -56; z -= 15) for (const s of [1, -1]) m.tree(s * 4.6, z + (s > 0 ? 6 : 0), m.range(6.4, 7.8), { cols: GREEN.street, w: 0.36, n: 700 });
  for (let x = -150; x < 160; x += 12.5) m.tree(x + m.range(-3, 3), -66 + m.range(-2, 2), m.range(7, 10), { cols: m.pick([GREEN.street, GREEN.oak]), w: 0.4, n: 420 });

  // the railway: gravel, ties, rails, a low fence, and a train in at the platform
  m.earth(() => { m.sheet([[-600, 96], [600, 96], [600, 104.4], [-600, 104.4]], 0.12, mat("#8f877c", "hill")); m.sheet([[-170, 105], [2, 105], [2, 111], [-170, 111]], 0.9, mat("#c6bfb2", "paving", 3)); m.sheet([[-170, 105.2], [2, 105.2], [2, 105.9], [-170, 105.9]], 0.92, M.yellow); }); m.box(-170, 0, 105, 2, 0.89, 111, M.slab);
  for (let x = -150; x < 150; x += 0.72) m.box(x - 0.12, 0.12, 98.9, x + 0.12, 0.2, 101.5, mat("#57483c")); for (const z of [99.48, 100.92]) m.box(-600, 0.2, z - 0.04, 600, 0.36, z + 0.04, M.steel);
  for (let x = -150; x < 150; x += 3) m.rod([x, 0, 94.6], [x, 1.3, 94.6], 0.05, M.iron, 5); for (const y of [0.7, 1.3]) m.rod([-150, y, 94.6], [150, y, 94.6], 0.035, M.iron, 5);
  train(m, -13, 100.2);

  // everyone else
  for (let i = 0; i < 26; i++) m.person(m.range(-62, 14), m.range(59, 84), m.rnd() * TAU, { top: m.pick(["#e2483a", "#f2c14e", "#3c7fc0", "#5fae62", "#f0eee6", "#b05fb0"]), h: m.range(1.2, 1.76) }); for (const [x, z, a, c] of [[-1, 40, 1.4, "#c94f3d"], [22, 57, 1.5, "#3f6f9e"], [58, 56.6, -1.6, "#e2b04a"], [0.8, 14, SOUTH, "#6b8f5a"], [84, 58, 1.6, "#e7e2d6"]]) m.person(x, z, a, { top: c }); m.bike(40, 56.6, WEST, { top: "#f2c14e" });
  // the river: pale sand and cottonwoods, then the far side of town and the hills
  m.earth(() => m.sheet([[-600, -78], [600, -88], [600, -136], [-600, -126]], 0.02, mat("#d9c7a2", "hill"))); for (let i = 0; i < 90; i++) m.tree(m.range(-300, 320), m.range(-150, -132) + (i % 5 ? 0 : 40), m.range(6, 11), { cols: m.pick([GREEN.street, GREEN.sage, GREEN.oak]), n: 200, w: 0.46 });
  for (let i = 0; i < 120; i++) { const x = -330 + (i % 30) * 23 + m.range(-3, 3), z = -160 - Math.floor(i / 30) * 24 + m.range(-3, 3); m.at(x, 0, z, m.range(-0.1, 0.1), () => { const w = m.range(5, 8), h = m.range(3.4, 6); m.box(-w, 0, -5, w, h, 5, m.pick([M.cream, M.tan, M.sand])); m.hip(-w, -5, w, 5, h, 2, m.pick([M.tile, M.tileBrown, M.tileRed]), { o: 0.6, e: 0.2, under: M.wood }); }); }
  hills(m, { rise: 34, z1: -250, dots: 130 });
  return { model: m, shot: { eye: [45, 41, 186], to: [-3, 9.5, 48], fov: 31, sun: [-42, 42], around: [0, 0, 30], reach: 150, map: 4096, fog: 0.00065, puff: [5.2, 0.6] } };
}
function goal(m, x, z, s) { const W = mat("#ffffff"); for (const e of [-3.66, 3.66]) { m.rod([x + e, 0, z], [x + e, 2.6, z], 0.12, W, 6); m.rod([x + e, 2.6, z], [x + e, 0, z + s * 2], 0.06, W, 5); } m.rod([x - 3.66, 2.6, z], [x + 3.66, 2.6, z], 0.12, W, 6); }
// One pickleball court, its net across x.
function court(m, x, z, i = 0) {
  m.earth(() => { m.sheet([[x - 3.05, z - 6.7], [x + 3.05, z - 6.7], [x + 3.05, z + 6.7], [x - 3.05, z + 6.7]], 0.08, mat("#7597bb")); const L = (p) => m.strip(p, 0.14, 0.1, M.line); L([[x - 3.05, z - 6.7], [x + 3.05, z - 6.7], [x + 3.05, z + 6.7], [x - 3.05, z + 6.7], [x - 3.05, z - 6.7]]); for (const s of [1, -1]) { L([[x - 3.05, z + s * 2.1], [x + 3.05, z + s * 2.1]]); L([[x, z + s * 2.1], [x, z + s * 6.7]]); } });
  m.box(x - 3.3, 0.1, z - 0.02, x + 3.3, 0.9, z + 0.02, mat("#1d2228")); m.box(x - 3.3, 0.84, z - 0.03, x + 3.3, 0.94, z + 0.03, M.line); for (const s of [1, -1]) { m.rod([x + s * 3.35, 0, z], [x + s * 3.35, 0.98, z], 0.05, M.iron, 6); const c = [["#f2c14e", "#f0eee6"], ["#e8582e", "#5fae62"], ["#f0eee6", "#d8432f"], ["#5fae62", "#f2c14e"]][i % 4]; m.person(x + 1.5, z + s * 4.4, s > 0 ? NORTH : SOUTH, { top: c[0], stride: 0.3 }); m.person(x - 1.5, z + s * 3.0, s > 0 ? NORTH : SOUTH, { top: c[1], stride: 0.3 }); }
}
// A treehouse on timber posts: two decks, a green roof, a rail, a rope bridge's worth of
// ladder and a blue slide down to the sand.
function treehouse(m, x, z) {
  const post = M.timber, deck = mat("#a9794c", "wood", 0.2), roof = mat("#477f63", "paint", 0.3), blue = mat("#4a7fb8", "paint", 0.6);
  const tower = (a, b, h) => { for (const [p, q] of [[-1.3, -1.3], [1.3, -1.3], [1.3, 1.3], [-1.3, 1.3]]) m.rod([a + p, 0, b + q], [a + p, h + 2.2, b + q], 0.13, post, 7); m.box(a - 1.5, h - 0.18, b - 1.5, a + 1.5, h, b + 1.5, deck); m.at(a, h + 2.1, b, Math.PI / 4, () => m.cyl(0, 0, 0, 1.5, 2.5, 0.05, roof, 4)); for (const s of [1, -1]) for (const y of [0.45, 0.9]) { m.rod([a - 1.3, h + y, b + s * 1.3], [a + 1.3, h + y, b + s * 1.3], 0.05, post, 5); } };
  tower(x - 2.9, z, 2.9); tower(x + 2.7, z - 0.4, 2.1); m.box(x - 1.6, 2.35, z - 0.8, x + 1.4, 2.5, z + 0.4, deck); m.rod([x - 2.9, 0, z], [x - 2.9, 6.2, z], 0.32, mat("#6b5140"), 9, 0.2); m.leaves(x - 2.9, 7.4, z, 2.6, 1.6, 2.6, 900, 0.2, GREEN.oak);
  const p = [x + 3.6, 2.1, z + 0.9], q = [x + 6.4, 0.2, z + 3.6], n = 9, d = [q[0] - p[0], q[2] - p[2]], l = Math.hypot(...d), s = [(-d[1] / l) * 0.45, (d[0] / l) * 0.45], P = (t) => [p[0] + d[0] * t, p[1] + (q[1] - p[1]) * (t < 0.8 ? t * 1.16 : 0.928 + (t - 0.8) * 0.36), p[2] + d[1] * t], k = (v, e, y) => [v[0] + s[0] * e, v[1] + y, v[2] + s[1] * e];
  for (let i = 0; i < n; i++) { const a = P(i / n), b = P((i + 1) / n); m.quad(k(a, 1, 0), k(b, 1, 0), k(b, -1, 0), k(a, -1, 0), blue); m.quad(k(a, -1, 0), k(b, -1, 0), k(b, 1, 0), k(a, 1, 0), blue); for (const e of [1, -1]) m.rod(k(a, e, 0.16), k(b, e, 0.16), 0.09, blue, 5); }
}
// A commuter train along x, its nose at x: an engine and double-deck coaches, white and blue.
function train(m, x, z) {
  const body = mat("#dfe2e4", "paint", 0.7), blue = mat("#3c5c98", "paint", 0.6), G = M.glassDark, K = mat("#2a2b2d"), side = (pts, w, k) => m.at(0, 0, 0, 0, () => m.slab(pts.map(([a, b]) => [a, -b]), -w / 2, w / 2, k), 1, Math.PI / 2);
  const wheels = (a) => { m.box(a - 1.7, 0.5, -1.2, a + 1.7, 0.95, 1.2, K); for (const e of [-1.1, 1.1]) m.rod([a + e, 0.82, -0.85], [a + e, 0.82, 0.85], 0.46, K, 14); };
  m.at(x, 0, z, 0, () => {
    side([[0, 1.0], [0, 2.2], [-0.5, 2.9], [-1.9, 4.5], [-2.6, 4.75], [-17.6, 4.75], [-18, 4.5], [-18, 1.0]], 3.0, body); m.box(-17.9, 1.0, 1.5, -0.1, 1.9, 1.52, blue); m.box(-0.02, 1.0, -1.5, 0.03, 2.2, 1.5, blue); m.quad([-0.62, 3.05, 1.2], [-0.62, 3.05, -1.2], [-1.75, 4.36, -1.2], [-1.75, 4.36, 1.2], G); m.box(-3.7, 3.0, 1.5, -2.5, 4.0, 1.53, G); for (let i = 0; i < 4; i++) m.box(-15.8 + i * 2.8, 2.6, 1.5, -14 + i * 2.8, 3.9, 1.53, mat("#8f959a")); m.box(-12, 4.75, -0.8, -5, 5.0, 0.8, mat("#9aa0a4")); for (const s of [1, -1]) m.ball(0.02, 1.9, s * 0.95, 0.08, 0.16, 0.16, mat("#fff8e4", "glow", 1.4), 8); wheels(-3.6); wheels(-14.4);
    for (let c = 0; c < 4; c++) m.at(-19 - c * 26.6, 0, 0, 0, () => {
      side([[0, 1.0], [0, 4.6], [-0.4, 4.95], [-25.4, 4.95], [-25.8, 4.6], [-25.8, 1.0]], 3.0, body); m.box(-25.7, 2.72, 1.5, -0.1, 3.12, 1.52, blue); for (let i = 0; i < 9; i++) if (i !== 2 && i !== 6) for (const y of [1.55, 3.4]) m.box(-24.6 + i * 2.7, y, 1.5, -22.5 + i * 2.7, y + 0.95, 1.53, G); for (const i of [2, 6]) m.box(-24.3 + i * 2.7, 1.1, 1.5, -22.7 + i * 2.7, 3.2, 1.54, mat("#b9bfc4", "paint", 0.6)); wheels(-3.4); wheels(-22.4); });
  });
}

// ---------------------------------------------------------------- the warehouse store west of I-5
// Nothing has been drawn for this one yet, so it is simply what these stores look like: a long
// plain box with a red band, a big framed doorway at one corner, a full lot, a fuel canopy.
function costco() {
  const m = new Model(88), wall = mat("#d3c9b8", "stucco"), low = mat("#a99c88", "brick"), red = mat("#b0302b", "paint", 0.2), cap = mat("#ece6da"), grey = mat("#7f8488", "paint", 0.3), x0 = -46, x1 = 96;
  m.earth(() => { m.sheet([[-400, 300], [400, 300], [400, -400], [-400, -400]], -0.1, M.dirt); m.sheet([[-110, 130], [130, 130], [130, -130], [-110, -130]], 0, mat("#62656a", "asphalt")); m.sheet([[x0 - 3, 5.2], [x1 + 3, 5.2], [x1 + 3, -4], [x0 - 3, -4]], 0.12, M.walk); });
  m.box(x0, 0, -104, x1, 10.2, 0, wall, M.concrete); m.box(x0 - 0.16, 0, -104.2, x1 + 0.16, 3.0, 0.16, low); m.box(x0 - 0.2, 7.5, -104.3, x1 + 0.2, 8.9, 0.2, red); m.box(x0 - 0.26, 10.1, -104.4, x1 + 0.26, 10.6, 0.26, cap); m.box(x0 - 0.18, 2.95, -104.2, x1 + 0.18, 3.2, 0.2, cap);
  for (let x = x0 + 34; x <= x1; x += 9) m.box(x - 0.55, 0, 0, x + 0.55, 10.2, 0.42, wall); for (let z = -10; z > -104; z -= 9.4) m.box(x0 - 0.42, 0, z - 0.55, x0, 10.2, z + 0.55, wall);
  for (let i = 0; i < 9; i++) { const x = m.range(x0 + 8, x1 - 8), z = m.range(-90, -12); m.box(x, 10.2, z, x + 4.4, 12.2, z + 3, grey); }
  // the doorway: a red steel frame standing out from the corner, open on two sides
  const a = x0 - 2.5, b = x0 + 25, d = 13, H = 11.4; for (const [x, z] of [[a, d], [b, d], [(a + b) / 2, d], [a, 0.4], [a, d / 2]]) { m.box(x - 0.75, 0, z - 0.75, x + 0.75, 2.6, z + 0.75, low); m.box(x - 0.5, 2.6, z - 0.5, x + 0.5, H - 2.4, z + 0.5, red); }
  m.box(a - 1.1, H - 2.5, -1, b + 1.1, H, d + 1.1, red); m.box(a - 1.3, H, -1.2, b + 1.3, H + 0.5, d + 1.3, cap, M.concrete); m.box(a - 1.14, H - 2.5, -1.04, b + 1.14, H - 2.2, d + 1.14, cap); m.box(a + 2, 0, -0.1, b - 1, 6.6, 0.3, mat("#17191b")); for (const x of [a + 7.5, a + 17]) { m.box(x - 3.4, 0, 0.3, x + 3.4, 5.4, 0.4, mat("#ffe9bd", "glow", 0.5)); for (let k = 0; k < 5; k++) m.box(x - 3 + k * 1.3, 0, 0.4, x - 2 + k * 1.3, m.range(1.4, 3.2), 0.9, mat(m.pick(["#c79a62", "#3f6f9e", "#c94f3d", "#e2b04a", "#6b8f5a"]))); }
  // carts in a row, and people with full ones
  const cart = (x, z, r, full) => m.at(x, 0.12, z, r, () => { const S = mat("#c4c8cb", "paint", 0.8); m.box(-0.28, 0.5, -0.42, 0.28, 0.92, 0.42, S); m.box(-0.24, 0.92, -0.38, 0.24, full ? 1.18 : 0.921, 0.38, full ? mat(m.pick(["#c79a62", "#e2b04a", "#c94f3d"])) : mat("#6f7478")); m.rod([-0.28, 1.02, -0.5], [0.28, 1.02, -0.5], 0.03, red, 5); for (const p of [[-0.24, -0.36], [0.24, -0.36], [-0.24, 0.36], [0.24, 0.36]]) m.rod([p[0], 0.02, p[1]], [p[0], 0.5, p[1]], 0.02, S, 4); });
  for (let i = 0; i < 15; i++) cart(b + 3 + i * 0.44, 2.0, EAST, false); for (let i = 0; i < 15; i++) cart(b + 3 + i * 0.44, 3.4, EAST, false);
  for (const [x, z, r, c] of [[-30, 17.4, SOUTH, "#c94f3d"], [-19, 19.2, 0.5, "#3f6f9e"], [-41, 16, NORTH, "#e2b04a"], [-12, 15.6, WEST, "#6b8f5a"], [8, 13, WEST, "#e7e2d6"], [-24, 9, NORTH, "#8f4a6b"]]) { m.person(x, z, r, { top: c }); cart(x + Math.sin(r) * 0.85, z + Math.cos(r) * 0.85, r, r !== NORTH); }
  // the lot
  for (const z of [26, 31.6, 46, 51.6, 66, 71.6]) for (let x = -74; x < 96; x += 2.85) { const isle = Math.round((x + 74) / 2.85) % 11 === 5; if (isle) { m.box(x, 0, z - 2.7, x + 2.85, 0.16, z + 2.7, M.curb, M.mulch); m.bush(x + 1.4, z + 1.4, 0.75, GREEN.shrub, { y: 0.1, n: 90 }); if (z % 1 === 0 && x > -50) m.tree(x + 1.4, z + 2.4, 6.4, { cols: GREEN.street, w: 0.36, n: 1100 }); continue; } m.earth(() => m.strip([[x, z - 2.6], [x, z + 2.6]], 0.11, 0.02, M.line)); if (m.rnd() < 0.78) m.car(x + 1.42, z, m.rnd() < 0.5 ? NORTH : SOUTH, m.pick(CARS), { kind: m.pick(["car", "suv", "suv"]) }); }
  m.car(-20, 38.6, EAST, "#8b1e22", { kind: "suv" }); m.car(24, 39.4, WEST, "#e8eaea"); m.car(4, 18.6, WEST, "#33506e", { kind: "suv" }); for (const [x, z] of [[-40, 38.8], [10, 38.8], [58, 38.8]]) { m.rod([x, 0, z + 9.9], [x, 10.6, z + 9.9], 0.13, M.steel, 7); for (const s of [1, -1]) m.box(x + s * 0.9 - 0.45, 10.4, z + 9.6, x + s * 0.9 + 0.45, 10.6, z + 10.2, M.iron); }
  // fuel canopy, past the far end of the store front
  m.earth(() => m.sheet([[98, 58], [150, 58], [150, 16], [98, 16]], 0.02, M.concrete)); m.box(102, 5.4, 22, 146, 6.6, 50, cap); m.box(101.9, 5.7, 21.9, 146.1, 6.3, 50.1, red); for (const x of [108, 120, 132, 142]) for (const z of [28, 44]) { m.box(x - 0.45, 0, z - 0.45, x + 0.45, 1.8, z + 0.45, low); m.box(x - 0.3, 1.8, z - 0.3, x + 0.3, 5.4, z + 0.3, cap); }
  // young street trees, new homes on the far pads, dry hills
  for (let x = -100; x < 130; x += 12) m.tree(x, 84, m.range(5, 6.4), { cols: GREEN.street, n: 700 }); for (let z = -96; z < 60; z += 11) m.tree(-86, z, m.range(6, 8), { cols: m.pick([GREEN.street, GREEN.oak]), n: 500 });
  for (let i = 0; i < 34; i++) m.tree(m.range(-180, 220), m.range(-175, -120), m.range(7, 12), { cols: m.pick([GREEN.oak, GREEN.street]), n: 220, w: 0.42 }); hills(m, { rise: 66, z1: -150, dots: 120 });
  return { model: m, shot: { eye: [-79, 17, 61], to: [-6, 3.6, -3], fov: 27, sun: [32, 42], around: [-6, 2, 10], reach: 92, map: 4096, fog: 0.0012, puff: [7.4, 4.4] } };
}

// ---------------------------------------------------------------- new homes west of I-5
// From the builder's own pictures of the first neighborhoods there: a paved trail with a
// yellow center line, lavender and grasses along it, tile-roofed homes, open hills behind.
const curve = (pts, step = 2.4) => { const at = (i) => pts[Math.max(0, Math.min(pts.length - 1, i))], out = []; for (let i = 0; i + 1 < pts.length; i++) { const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)], n = Math.max(1, Math.round(Math.hypot(c[0] - b[0], c[1] - b[1]) / step)); for (let k = 0; k < n; k++) { const u = k / n; out.push([0, 1].map((j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * u + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * u * u + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * u * u * u))); } } out.push(pts[pts.length - 1]); return out; };
function homes() {
  const m = new Model(71), rise = (x, z) => { const t = Math.min(1, Math.max(0, (-z - 40) / 330)), e = t * t * (3 - 2 * t); return e * (52 + rolls(x, z, 1.3) * 1.3) - 0.03; };
  const trail = curve([[-15, 44], [-8.5, 27], [-1.8, 13], [2.2, 0], [0.8, -13], [-6, -25], [-17, -34], [-34, -41], [-60, -46]]), side = (i) => { const a = trail[Math.max(0, i - 1)], b = trail[Math.min(trail.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; };
  m.earth(() => {
    m.sheet([[-200, 70], [200, 70], [200, -40], [-200, -40]], -0.03, M.lawn); m.land(rise, -420, 420, -760, -40, 110, 100, M.hill);
    m.strip(trail, 5.1, 0.0, M.curb); m.strip(trail, 4.3, 0.015, mat("#8d8b87", "asphalt")); m.strip(trail, 0.13, 0.03, M.yellow, [1.25, 1.1]);
  });
  trail.forEach((p, i) => { const n = side(i); for (const s of [1, -1]) for (let k = 0; k < (p[1] > -30 ? 5 : 2); k++) { const o = s * m.range(3.1, 6.6), x = p[0] + n[0] * o + m.range(-0.6, 0.6), z = p[1] + n[1] * o + m.range(-1.1, 1.1), q = m.rnd(); if (z > 30) continue;
    if (q < 0.5) m.bloom(x, z, m.range(0.42, 0.68), q < 0.42 ? FLOWER.purple : m.pick([FLOWER.orange, FLOWER.yellow, FLOWER.white]), { h: 1.05, n: 130 }); else if (q < 0.82) m.blades(x, z, 0.5, m.range(0.7, 1.15), GREEN.grass, { n: 60, w: 0.028, lean: 0.55 }); else m.bush(x, z, m.range(0.45, 0.7), GREEN.sage, { n: 120 }); } });
  // a white rail fence along the uphill side
  const W = mat("#f4f1e8"), fence = trail.map((p, i) => { const n = side(i); return [p[0] - n[0] * 7.6, p[1] - n[1] * 7.6]; }); fence.forEach((p, i) => { if (p[1] > 24 || p[1] < -40) return; m.box(p[0] - 0.07, 0, p[1] - 0.07, p[0] + 0.07, 1.2, p[1] + 0.07, W); const q = fence[i + 1]; if (q && q[1] > -40) for (const y of [0.55, 1.02]) m.rod([p[0], y, p[1]], [q[0], y, q[1]], 0.05, W, 5); });
  // the homes: a street of them near, more up the hill
  const WALL = [M.cream, M.white, M.sand, M.tan, M.white, M.ochre], ROOF = [M.tile, M.tileRed, M.tile, M.tileBrown];
  [[20.5, 6, -1.75], [21.5, -9, -1.55], [20.5, -24, -1.35], [15.5, -39, -0.75], [2.5, -47, -0.15], [-12.5, -52, 0.1], [-28.5, -57, 0.2], [-45, -61, 0.25], [30, -50, -0.4]].forEach(([x, z, a], i) => house(m, x, z, a, { wall: WALL[i % 6], roof: ROOF[i % 4], shut: i % 3 ? null : mat("#4b6a63"), flip: i % 2 === 1, y: rise(x, z) }));
  for (let r = 0; r < 5; r++) for (let k = 0; k < 13; k++) { const x = -150 + k * 23 + (r % 2) * 11 + m.range(-2, 2), z = -92 - r * 27 + m.range(-2, 2) + Math.abs(x) * 0.06; house(m, x, z, m.range(-0.25, 0.25), { wall: m.pick(WALL), roof: m.pick(ROOF), y: rise(x, z + 2) - 0.4, plain: true, flip: m.rnd() < 0.5 }); if (m.rnd() < 0.75) m.tree(x + 9.5, z + 4, m.range(5, 7.5), { y: rise(x + 9.5, z + 4) - 0.2, cols: m.pick([GREEN.street, GREEN.oak]), n: 260 }); }
  for (const [x, z, h, c] of [[13.2, 13, 6.2, GREEN.street], [13.8, -2, 6.8, GREEN.olive], [13.4, -17, 6.4, GREEN.street], [8.6, -33, 6.6, GREEN.oak], [-17, -8, 7.2, GREEN.street], [-24, -20, 8, GREEN.oak], [-34, -30, 7, GREEN.street], [-4.5, -42, 6.2, GREEN.olive], [-20, -47, 6.6, GREEN.street], [-31, 4, 8.6, GREEN.oak], [-44, -14, 8, GREEN.street], [-38, 16, 7.8, GREEN.oak]]) m.tree(x, z, h, { cols: c, w: 0.37, n: 2600 });
  for (let i = 0; i < 70; i++) { const x = m.range(-300, 300), z = m.range(-420, -240), r = m.range(2, 5); m.leaves(x, rise(x, z) + r * 0.5, z, r, r * 0.66, r, 60, r * 0.26, m.pick([GREEN.scrub, GREEN.oak])); }
  // out for the morning: a rider, two walkers with a dog, a runner
  m.bike(-1.9, 10.4, 0.42, { color: "#c23b2e", top: "#f2c14e" }); m.person(3.0, -3.4, NORTH - 0.1, { top: "#c94f3d", legs: "#3a4656" }); m.person(3.9, -3.1, NORTH - 0.1, { top: "#3f7f8f", legs: "#d9cfba", h: 1.76 }); dog(m, 1.95, -4.5, NORTH - 0.1); m.rod([2.72, 0.9, -3.5], [1.95, 0.6, -4.3], 0.012, M.iron, 4); m.person(-3.4, -21.5, 0.75, { top: "#5b7fc0", stride: 0.5, legs: "#23272e" });
  return { model: m, shot: { eye: [-7.6, 3.5, 25.5], to: [3.6, 3.5, -14], fov: 33, sun: [-42, 36], around: [2, 2, -12], reach: 62, map: 4096, fog: 0.0011, puff: [9.6, 7.2] } };
}
// A two-storey house, its front facing +z: tile roof, a wing under its own gable, a porch.
function house(m, x, z, a, { wall = M.cream, roof = M.tile, y = 0, shut, plain = false, flip = false } = {}) {
  const w = 12.4, d = 10, H = 6.0, f = flip ? -1 : 1, bx = (p, q, r, s, t, u, k) => m.box(Math.min(p * f, s * f), q, r, Math.max(p * f, s * f), t, u, k);
  m.at(x, y, z, a, () => {
    m.box(-w / 2, -3, -d, w / 2, H, 0, wall); m.hip(-w / 2, -d, w / 2, 0, H, 2.1, roof, { o: 0.7, e: 0.22, under: M.wood }); bx(-6.0, -3, 0, -0.9, H - 0.4, 2.2, wall);
    const g = [-6.0 * f, -0.9 * f].sort((p, q) => p - q); m.gable(g[0], -4, g[1], 2.2, H - 0.4, 1.55, roof, { along: "z", o: 0.5, e: 0.2, under: M.wood, end: wall });
    const cx = -3.45 * f, sx = 2.9 * f; if (plain) { for (const [p, q, r] of [[cx, 3.6, 2.2], [sx, 3.7, 0], [cx, 0.7, 2.2]]) m.box(p - 0.9, q, r, p + 0.9, q + 1.4, r + 0.06, M.glassDark); return; }
    win(m, cx, 3.5, 2.2, 1.9, 1.6, { nx: 3, shut }); m.box(cx - 1.7, 0.1, 2.2, cx + 1.7, 2.45, 2.28, M.timber); m.box(cx - 1.85, 2.4, 2.2, cx + 1.85, 2.62, 2.42, M.wood);
    win(m, sx - 1.5, 3.7, 0, 1.2, 1.5, { shut }); win(m, sx + 1.7, 3.7, 0, 1.2, 1.5, { shut }); win(m, sx + 1.9, 0.9, 0, 1.4, 1.5, {}); m.box(sx - 1.6, 0, 0, sx - 0.5, 2.2, 0.08, mat("#5c3a28"));
    const p0 = Math.min(-0.9 * f, 6.2 * f), p1 = Math.max(-0.9 * f, 6.2 * f); m.awning(p0, p1, 2.75, 3.35, 0, 2.2, roof, M.wood); for (let k = 0; k < 3; k++) { const q = p0 + 0.3 + (k * (p1 - p0 - 0.6)) / 2; m.box(q - 0.14, 0, 1.85, q + 0.14, 2.7, 2.13, M.white); }
    m.box(4.0 * f - 0.5, H, -6.4, 4.0 * f + 0.5, H + 3.0, -5.2, wall); m.box(4.0 * f - 0.62, H + 3.0, -6.5, 4.0 * f + 0.62, H + 3.2, -5.1, M.tileBrown);
    for (const s of [1, -1]) m.at((s * w) / 2, 0, -d / 2, (s * Math.PI) / 2, () => { win(m, -2, 3.7, 0, 1.1, 1.4, {}); win(m, 2, 3.7, 0, 1.1, 1.4, {}); win(m, 0, 0.9, 0, 1.6, 1.4, {}); });
    for (let k = 0; k < 6; k++) m.bush(-5.4 + k * 2.1, k < 3 ? 3.3 : 3.0, 0.62, k % 2 ? GREEN.shrub : GREEN.sage, { n: 110 });
  });
}
function dog(m, x, z, a, c = "#b98a52") {
  const D = mat(c); m.at(x, 0, z, a, () => { m.ball(0, 0.42, 0, 0.13, 0.14, 0.31, D, 10); m.ball(0, 0.63, 0.34, 0.09, 0.1, 0.12, D, 10); m.ball(0, 0.59, 0.47, 0.05, 0.05, 0.08, D, 8); m.rod([0, 0.46, 0.2], [0, 0.6, 0.32], 0.08, D, 7);
    for (const s of [1, -1]) { for (const q of [0.2, -0.2]) m.rod([s * 0.08, 0.4, q], [s * 0.08, 0.02, q + (s * q > 0 ? 0.08 : -0.08)], 0.032, D, 6); m.ball(s * 0.075, 0.71, 0.3, 0.03, 0.07, 0.035, mat("#7d5a34"), 6); } m.rod([0, 0.5, -0.28], [0, 0.74, -0.42], 0.025, D, 5, 0.012); });
}

export const scenes = { freeway, round1, mall, mcbean, magic, park, parking, costco, homes };
