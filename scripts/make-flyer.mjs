#!/usr/bin/env node
// The picture for a one-time neighborhood event, drawn here from scratch in the house
// look (scripts/flyer-kit.mjs): a sky over our hills, one drawn thing standing on the
// ledge, the event's name at the top left, and under the ledge the day, the time and a
// few lines of what to know.
//
// Every word comes from the event's own entry in community-events.json, so the picture
// and the listing cannot disagree. The entry says which drawing it wants and what the
// picture says:
//
//   "picture": { "art": "new-year",
//                "title": ["New Year’s Eve", "Celebration"],   the name, a line each (two at most)
//                "lines": ["…", "…", "…"],                     what to know, four at most
//                "foot": "…" }                                 one closing line, or leave it out
//
// The day and the time come from "date" and "time", the place from "place", and the
// file it writes is the entry's "flyer". After changing an entry, run this again and
// commit the new image.
//
//   node scripts/make-flyer.mjs                    draws every entry that has a "picture"
//   node scripts/make-flyer.mjs "new year"         only the one whose title has these words
//   node scripts/make-flyer.mjs "new year" --png <file>    also a PNG copy, for sharing in a chat
//   node scripts/make-flyer.mjs "new year" --html <file>   also the page it photographs, to open in a browser
//   node scripts/make-flyer.mjs "new year" --out <file>    write the picture somewhere else
//
// A new kind of event needs a new drawing: add it to ART below. The year's schedule of a
// repeating event has its own script, scripts/make-wine-down.mjs.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ROOT, W, H, esc, fontFaces, landscape, photograph, stampOf, recordDrawn } from "./flyer-kit.mjs";

const LEDGE = 830;          // top of the ledge: the same on every one-time event's picture
const SIDE = 72;            // the margin the words keep
const OVER = "Tesoro Highlands";   // whose event it is, said above the name on every picture
const MAX_LINES = 4;

// ---------------------------------------------------------------- the words
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

// What the picture says, read out of one entry. Throws rather than draw something wrong.
export function readFlyer(e) {
  const p = e && e.picture;
  if (!p || typeof p !== "object") throw new Error((e && e.title) + ": no \"picture\" in the entry");
  if (!ART[p.art]) throw new Error(e.title + ": no drawing called " + JSON.stringify(p.art) + ". There is: " + Object.keys(ART).join(", "));
  const m = /^(\d{4})-(\d\d)-(\d\d)(?:T\d\d:\d\d)?$/.exec(e.date || "");
  if (!m) throw new Error(e.title + ": the date has to look like 2026-12-31 or 2026-12-31T18:00");
  const [y, mo, d] = m.slice(1).map(Number), day = new Date(y, mo - 1, d);
  if (day.getMonth() !== mo - 1 || day.getDate() !== d) throw new Error(e.title + ": " + e.date + " is not a real day");
  const title = Array.isArray(p.title) && p.title.length ? p.title.map(String) : [String(e.title)];
  if (title.length > 2) throw new Error(e.title + ": the name can take two lines at most");
  if (title.join(" ") !== e.title) throw new Error(e.title + ": the picture's name has to be the entry's title, split into lines. Got: " + title.join(" / "));
  const lines = (Array.isArray(p.lines) ? p.lines : []).map(String).filter((s) => s.trim());
  if (!lines.length || lines.length > MAX_LINES) throw new Error(e.title + ": the picture takes one to " + MAX_LINES + " lines, and this has " + lines.length);
  if (!e.time || !String(e.time).trim()) throw new Error(e.title + ": the entry needs a time, which the picture shows beside the day");
  if (!/^\/img\/[\w\-.]+\.webp$/i.test(e.flyer || "")) throw new Error(e.title + ": \"flyer\" has to be a .webp in /img, the file this script writes");
  return { entry: e.title, art: p.art, over: OVER, title, place: e.place ? String(e.place) : "", day: DAYS[day.getDay()] + ", " + MONTHS[mo - 1] + " " + d,
    time: String(e.time).trim(), lines, foot: p.foot ? String(p.foot) : "", file: e.flyer };
}
// The fingerprint of everything the picture says (see img/drawn.json).
export const stamp = (f) => stampOf([f.art, f.over, f.title, f.place, f.day, f.time, f.lines, f.foot]);

// ---------------------------------------------------------------- the drawings
// The same number every run, so the same entry always gives the same picture.
const rnd = (i, k) => { const v = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return v - Math.floor(v); };
const f1 = (n) => n.toFixed(1);

// One streak of a firework, as a shape: a hair at its tail, widening to its head, and
// bending down under its own weight. [x, y] is the heart, a the way it flies.
function streak(x, y, a, r0, len, sag, w) {
  const c = Math.cos(a), s = Math.sin(a);
  const p0 = [x + c * r0, y + s * r0], p1 = [x + c * len * 0.6, y + s * len * 0.6], p2 = [x + c * len, y + s * len + sag];
  const L = [], R = [];
  for (let i = 0; i <= 8; i++) {
    const t = i / 8, u = 1 - t;
    const px = u * u * p0[0] + 2 * u * t * p1[0] + t * t * p2[0], py = u * u * p0[1] + 2 * u * t * p1[1] + t * t * p2[1];
    const dx = 2 * u * (p1[0] - p0[0]) + 2 * t * (p2[0] - p1[0]), dy = 2 * u * (p1[1] - p0[1]) + 2 * t * (p2[1] - p1[1]), d = Math.hypot(dx, dy) || 1;
    const hw = 0.3 + (w - 0.3) * Math.pow(t, 1.5);
    L.push((px - (dy / d) * hw).toFixed(2) + " " + (py + (dx / d) * hw).toFixed(2));
    R.push((px + (dy / d) * hw).toFixed(2) + " " + (py - (dx / d) * hw).toFixed(2));
  }
  return { d: "M" + L.join(" L") + " L" + R.reverse().join(" L") + " Z ", tip: p2 };
}

// One firework: streaks out of a soft flash to bright heads, a shorter ring of them
// inside, a few embers falling off the ends, and the trail it climbed on. `fall` is how
// far the heads have dropped, as a share of the radius: a little for a fresh burst, a lot
// for one that is already raining down.
function burst({ id, x, y, r, n, hue, tip, turn = 0, fall = 0.12, from }) {
  let rays = "", ring = "", tips = "", halo = "", embers = "";
  for (let i = 0; i < n; i++) {
    const a = turn + (i / n) * Math.PI * 2 + (rnd(i, id) - 0.5) * 0.1, len = r * (0.8 + 0.2 * rnd(i, id + 1));
    const st = streak(x, y, a, r * 0.2, len, r * fall * (len / r) * (len / r), 1.5 + 0.5 * rnd(i, id + 4));
    rays += st.d;
    const [x1, y1] = st.tip, tr = 2.2 + 1.3 * rnd(i, id + 2);
    tips += `<circle cx="${f1(x1)}" cy="${f1(y1)}" r="${f1(tr)}"/>`;
    halo += `<circle cx="${f1(x1)}" cy="${f1(y1)}" r="${f1(tr * 3.6)}"/>`;
    if (i % 3 === 0) for (let k = 1; k <= 3; k++) {
      embers += `<circle cx="${f1(x1 + Math.cos(a) * k * 6 + (rnd(i, id + k) - 0.5) * 5)}" cy="${f1(y1 + Math.sin(a) * k * 6 + k * k * (2.4 + fall * 6))}" r="${f1(1.7 - k * 0.32)}" opacity="${(0.62 - k * 0.15).toFixed(2)}"/>`;
    }
  }
  const m = Math.round(n * 0.5);
  for (let i = 0; i < m; i++) {
    const a = turn + ((i + 0.5) / m) * Math.PI * 2 + (rnd(i, id + 6) - 0.5) * 0.12, len = r * (0.42 + 0.12 * rnd(i, id + 7));
    ring += streak(x, y, a, r * 0.1, len, r * fall * 0.3 * (len / r), 1.05).d;
  }
  const bottom = y + r * (1 + fall);
  const trail = from ? `<path d="M${from[0]} ${from[1]} Q${f1((from[0] + x) / 2 + (x - from[0]) * 0.5)} ${f1((from[1] + y) / 2)} ${x} ${f1(y + r * 0.3)}" fill="none" stroke="url(#trail${id})" stroke-width="2" stroke-linecap="round" stroke-dasharray="1 8"/>` : "";
  return { defs: `<radialGradient id="ray${id}" gradientUnits="userSpaceOnUse" cx="${x}" cy="${f1(y + r * fall * 0.5)}" r="${f1(r * (1.04 + fall * 0.5))}">
      <stop offset="0" stop-color="${hue}" stop-opacity="0"/><stop offset=".28" stop-color="${hue}" stop-opacity=".2"/><stop offset=".74" stop-color="${hue}" stop-opacity=".95"/><stop offset="1" stop-color="${tip}"/>
    </radialGradient>
    <radialGradient id="heart${id}" gradientUnits="userSpaceOnUse" cx="${x}" cy="${f1(y + r * fall * 0.3)}" r="${f1(r * 1.55)}">
      <stop offset="0" stop-color="${tip}" stop-opacity=".42"/><stop offset=".14" stop-color="${hue}" stop-opacity=".24"/><stop offset=".5" stop-color="${hue}" stop-opacity=".09"/><stop offset="1" stop-color="${hue}" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="ring${id}" gradientUnits="userSpaceOnUse" cx="${x}" cy="${y}" r="${f1(r * 0.56)}">
      <stop offset="0" stop-color="${tip}" stop-opacity="0"/><stop offset=".35" stop-color="${tip}" stop-opacity=".3"/><stop offset="1" stop-color="${tip}" stop-opacity=".95"/>
    </radialGradient>
    <radialGradient id="halo${id}"><stop offset="0" stop-color="${hue}" stop-opacity=".6"/><stop offset="1" stop-color="${hue}" stop-opacity="0"/></radialGradient>
    ${from ? `<linearGradient id="trail${id}" gradientUnits="userSpaceOnUse" x1="0" y1="${from[1]}" x2="0" y2="${f1(y + r * 0.3)}"><stop offset="0" stop-color="${tip}" stop-opacity="0"/><stop offset=".55" stop-color="${tip}" stop-opacity=".32"/><stop offset="1" stop-color="${tip}" stop-opacity=".05"/></linearGradient>` : ""}`,
    art: `<g>${trail}
      <circle cx="${x}" cy="${f1(y + r * fall * 0.3)}" r="${f1(r * 1.55)}" fill="url(#heart${id})"/>
      <path d="${ring}" fill="url(#ring${id})"/>
      <path d="${rays}" fill="url(#ray${id})"/>
      <g fill="url(#halo${id})">${halo}</g><g fill="${tip}">${tips}</g><g fill="${tip}">${embers}</g>
      <rect class="keep" x="${f1(x - r * 1.03)}" y="${f1(y - r * 1.03)}" width="${f1(r * 2.06)}" height="${f1(bottom - y + r * 1.03 + 8)}" fill="none"/>
    </g>` };
}

// A champagne flute standing on the ledge: cx is its middle, foot the y it stands on,
// k its size (1 is the one in front) and fill how far up the bowl the wine comes.
function flute({ id, cx, foot, k = 1, fill = 0.8, seed = 1 }) {
  const rim = foot - 338 * k, bot = foot - 142 * k, rimR = 35 * k, wide = 41 * k, belly = rim + 78 * k;
  const level = rim + (bot - rim) * (1 - fill);
  // Half the bowl's width at a height, for the wine's surface and for keeping bubbles inside.
  const half = (y) => {
    if (y <= belly) return rimR + (wide - rimR) * Math.sin(((y - rim) / (belly - rim)) * Math.PI / 2);
    const t = (y - belly) / (bot - belly);
    return 5 * k + (wide - 5 * k) * Math.pow(Math.cos(t * Math.PI / 2), 0.82);
  };
  const side = (sgn) => { let d = ""; for (let i = 0; i <= 26; i++) { const y = rim + ((bot - rim) * i) / 26; d += (i ? " L" : "") + f1(cx + sgn * half(y)) + " " + f1(y); } return d; };
  const right = side(1).split(" L").reverse().join(" L");
  const bowl = "M" + side(-1) + " L" + right + " Z";
  const st = 4 * k, fl = 30 * k;
  const stemL = `M${f1(cx - 5 * k)} ${f1(bot)} C${f1(cx - st)} ${f1(bot + 30 * k)} ${f1(cx - st + 0.5)} ${f1(foot - 44 * k)} ${f1(cx - st)} ${f1(foot - 24 * k)} C${f1(cx - 5 * k)} ${f1(foot - 11 * k)} ${f1(cx - 13 * k)} ${f1(foot - 5 * k)} ${f1(cx - fl)} ${f1(foot - 3 * k)}`;
  const stemR = `M${f1(cx + 5 * k)} ${f1(bot)} C${f1(cx + st)} ${f1(bot + 30 * k)} ${f1(cx + st - 0.5)} ${f1(foot - 44 * k)} ${f1(cx + st)} ${f1(foot - 24 * k)} C${f1(cx + 5 * k)} ${f1(foot - 11 * k)} ${f1(cx + 13 * k)} ${f1(foot - 5 * k)} ${f1(cx + fl)} ${f1(foot - 3 * k)}`;
  const stem = stemL + ` L${f1(cx + fl)} ${f1(foot - 3 * k)} C${f1(cx + 13 * k)} ${f1(foot - 5 * k)} ${f1(cx + 5 * k)} ${f1(foot - 11 * k)} ${f1(cx + st)} ${f1(foot - 24 * k)} C${f1(cx + st - 0.5)} ${f1(foot - 44 * k)} ${f1(cx + st)} ${f1(bot + 30 * k)} ${f1(cx + 5 * k)} ${f1(bot)} Z`;
  // Bubbles climb in three threads from the bottom of the bowl, and a few leap off the top.
  let bubbles = "";
  for (let t = 0; t < 3; t++) {
    const lane = (t - 1) * 0.42;
    for (let i = 0; i < 11; i++) {
      const y = bot - 14 * k - (i + rnd(i, seed + t)) * ((bot - level - 20 * k) / 11);
      if (y < level + 7 * k) continue;
      const x = cx + half(y) * (lane * 0.8 + (rnd(i, seed + t + 3) - 0.5) * 0.3);
      bubbles += `<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1((1.3 + 2 * rnd(i, seed + t + 5)) * k)}" opacity="${(0.5 + 0.45 * rnd(i, seed + t + 9)).toFixed(2)}"/>`;
    }
  }
  let fizz = "";
  for (let i = 0; i < 7; i++) {
    fizz += `<circle cx="${f1(cx + (rnd(i, seed + 20) - 0.5) * half(level) * 1.5)}" cy="${f1(level - (4 + 30 * rnd(i, seed + 21)) * k)}" r="${f1((1.1 + 1.3 * rnd(i, seed + 22)) * k)}" opacity="${(0.35 + 0.5 * rnd(i, seed + 23)).toFixed(2)}"/>`;
  }
  const lw = half(level) - 1.5;
  return { defs: `<clipPath id="bowl${id}"><path d="${bowl}"/></clipPath>
    <linearGradient id="fizz${id}" gradientUnits="userSpaceOnUse" x1="0" y1="${f1(level)}" x2="0" y2="${f1(bot)}">
      <stop offset="0" stop-color="#fff2bd"/><stop offset=".4" stop-color="#ffd978"/><stop offset=".82" stop-color="#f6ad3d"/><stop offset="1" stop-color="#e58a2a"/>
    </linearGradient>
    <radialGradient id="lit${id}" gradientUnits="userSpaceOnUse" cx="${f1(cx - wide * 0.2)}" cy="${f1(level + (bot - level) * 0.34)}" r="${f1(wide * 1.5)}">
      <stop offset="0" stop-color="#fffbe0" stop-opacity=".75"/><stop offset=".6" stop-color="#fff0b0" stop-opacity=".12"/><stop offset="1" stop-color="#fff0b0" stop-opacity="0"/>
    </radialGradient>`,
    art: `<g>
      <g clip-path="url(#bowl${id})">
        <rect x="${f1(cx - wide)}" y="${f1(rim)}" width="${f1(wide * 2)}" height="${f1(level - rim)}" fill="#fff" opacity=".06"/>
        <rect x="${f1(cx - wide)}" y="${f1(level)}" width="${f1(wide * 2)}" height="${f1(bot - level)}" fill="url(#fizz${id})"/>
        <rect x="${f1(cx - wide)}" y="${f1(level)}" width="${f1(wide * 2)}" height="${f1(bot - level)}" fill="url(#lit${id})"/>
        <g fill="#fffdf0">${bubbles}</g>
      </g>
      <g fill="#fff6d2">${fizz}</g>
      <ellipse cx="${cx}" cy="${f1(level)}" rx="${f1(lw)}" ry="${f1(5 * k)}" fill="#fff7d6" opacity=".85"/>
      <ellipse cx="${cx}" cy="${f1(level)}" rx="${f1(lw)}" ry="${f1(5 * k)}" fill="none" stroke="#fff3cf" stroke-opacity=".7" stroke-width="1.2"/>
      <path d="${stem}" fill="#fff1e0" fill-opacity=".2"/>
      <path d="${stemL}" fill="none" stroke="#fff1e0" stroke-opacity=".9" stroke-width="${f1(2.4 * k)}" stroke-linecap="round"/>
      <path d="${stemR}" fill="none" stroke="#fff1e0" stroke-opacity=".9" stroke-width="${f1(2.4 * k)}" stroke-linecap="round"/>
      <ellipse cx="${cx}" cy="${f1(foot + 2 * k)}" rx="${f1(54 * k)}" ry="${f1(7 * k)}" fill="#fff1e0" fill-opacity=".16" stroke="#fff1e0" stroke-opacity=".9" stroke-width="${f1(2.4 * k)}"/>
      <path d="${bowl}" fill="none" stroke="#fff1e0" stroke-opacity=".92" stroke-width="${f1(2.8 * k)}" stroke-linejoin="round"/>
      <ellipse cx="${cx}" cy="${f1(rim)}" rx="${f1(rimR)}" ry="${f1(5.5 * k)}" fill="#fff" fill-opacity=".06" stroke="#fff1e0" stroke-opacity=".9" stroke-width="${f1(2.2 * k)}"/>
      <path d="M${f1(cx - half(rim + 30 * k) + 8 * k)} ${f1(rim + 30 * k)} C${f1(cx - wide + 5 * k)} ${f1(rim + 74 * k)} ${f1(cx - wide + 9 * k)} ${f1(rim + 118 * k)} ${f1(cx - half(rim + 150 * k) + 9 * k)} ${f1(rim + 150 * k)}" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="${f1(4 * k)}" stroke-linecap="round"/>
      <path d="M${f1(cx + half(rim + 24 * k) - 9 * k)} ${f1(rim + 24 * k)} C${f1(cx + wide - 6 * k)} ${f1(rim + 50 * k)} ${f1(cx + wide - 7 * k)} ${f1(rim + 72 * k)} ${f1(cx + wide - 9 * k)} ${f1(rim + 92 * k)}" fill="none" stroke="#fff" stroke-opacity=".26" stroke-width="${f1(2.6 * k)}" stroke-linecap="round"/>
      <rect class="keep" x="${f1(cx - 56 * k)}" y="${f1(rim - 40 * k)}" width="${f1(112 * k)}" height="${f1(foot - rim + 50 * k)}" fill="none"/>
    </g>` };
}

// Each drawing is a whole scene: its sky, what happens in it and what stands on the ledge.
export const ART = {
  // New Year's Eve: a clear midnight, fireworks going up from behind the hills, and two
  // glasses of champagne poured and waiting.
  "new-year"() {
    const { ridge, ridgePath, houses } = landscape(LEDGE);
    const stars = [[58, 46, 1.2], [150, 30, 1], [236, 78, 1.4], [330, 40, 1], [432, 62, 1.2], [520, 28, 1], [604, 70, 1.4], [700, 36, 1.1], [792, 80, 1], [872, 44, 1.5],
      [960, 30, 1], [1030, 96, 1.2], [1046, 210, 1], [1020, 452, 1.1], [40, 232, 1], [28, 420, 1.2], [112, 470, 1], [446, 446, 1], [690, 520, 1.1], [468, 640, 1], [640, 430, 1], [96, 600, 1.1], [1042, 600, 1]]
      .map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff" opacity="${(0.28 + r * 0.3).toFixed(2)}"/>`).join("");
    const horizon = LEDGE - 96;
    const shows = [
      burst({ id: 1, x: 298, y: 548, r: 118, n: 30, hue: "#ffc15e", tip: "#fff3c8", turn: 0.1, fall: 0.3, from: [262, horizon] }),
      burst({ id: 2, x: 892, y: 330, r: 92, n: 26, hue: "#ff86a6", tip: "#ffe0e8", turn: 0.3, fall: 0.1 }),
      burst({ id: 3, x: 572, y: 512, r: 60, n: 20, hue: "#ffe9c9", tip: "#ffffff", turn: 0.2, fall: 0.08, from: [552, horizon] }),
    ];
    const back = flute({ id: "b", cx: 786, foot: LEDGE - 17, k: 0.93, fill: 0.74, seed: 31 });
    const front = flute({ id: "f", cx: 910, foot: LEDGE - 11, k: 1, fill: 0.8, seed: 4 });
    return `<svg class="scene" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
  <defs>
    <linearGradient id="sky" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="${LEDGE}">
      <stop offset="0" stop-color="#0c0a2b"/><stop offset=".3" stop-color="#171043"/><stop offset=".58" stop-color="#2a1759"/>
      <stop offset=".8" stop-color="#47206c"/><stop offset=".93" stop-color="#6a2a74"/><stop offset="1" stop-color="#7c3176"/>
    </linearGradient>
    <!-- the glow of the valley's lights along the horizon, warmest under the glasses -->
    <radialGradient id="haze" cx="700" cy="${LEDGE - 70}" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(700 ${LEDGE - 70}) scale(820 190) translate(-700 ${70 - LEDGE})">
      <stop offset="0" stop-color="#ff9a6a" stop-opacity=".5"/><stop offset=".4" stop-color="#d9578a" stop-opacity=".3"/><stop offset="1" stop-color="#b0478a" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="far" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="${W}" y2="0"><stop offset="0" stop-color="#4a2670"/><stop offset=".6" stop-color="#63307a"/><stop offset="1" stop-color="#743878"/></linearGradient>
    <linearGradient id="mid" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="${W}" y2="0"><stop offset="0" stop-color="#321a59"/><stop offset=".8" stop-color="#43215f"/><stop offset="1" stop-color="#3d1f5c"/></linearGradient>
    <linearGradient id="front" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1b0f30"/><stop offset="1" stop-color="#110822"/></linearGradient>
    <radialGradient id="pool" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ffc15e" stop-opacity=".3"/><stop offset="1" stop-color="#ffc15e" stop-opacity="0"/></radialGradient>
    <linearGradient id="edge" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#ffc480" stop-opacity=".12"/><stop offset=".76" stop-color="#ffc480" stop-opacity=".7"/><stop offset="1" stop-color="#ffc480" stop-opacity=".3"/>
    </linearGradient>
    ${shows.map((s) => s.defs).join("\n    ")}
    ${back.defs}
    ${front.defs}
  </defs>

  <rect width="${W}" height="${LEDGE}" fill="url(#sky)"/>
  ${stars}
  <rect width="${W}" height="${LEDGE}" fill="url(#haze)"/>
  ${shows.map((s) => s.art).join("\n  ")}
  <path d="${ridgePath(ridge.far)}" fill="url(#far)"/>
  <path d="${ridgePath(ridge.mid)}" fill="url(#mid)"/>
  ${houses([[96, 30, 22, [[6, 7], [18, 7]]], [134, 36, 28, [[7, 8], [22, 8]]], [180, 28, 20, [[11, 6]]], [404, 34, 26, [[7, 8], [21, 8]]],
    [446, 28, 21, [[6, 6], [16, 6]]], [484, 38, 30, [[8, 9], [24, 9]]], [620, 30, 22, [[6, 7], [18, 7]]], [1012, 30, 22, [[12, 7]]]], "#1a0f2e")}
  <path d="${ridgePath(ridge.near)}" fill="#24133f"/>

  <!-- the ledge: a thin top face that catches the light, and the front in shadow -->
  <rect y="${LEDGE}" width="${W}" height="${H - LEDGE}" fill="url(#front)"/>
  <rect y="${LEDGE - 9}" width="${W}" height="9" fill="#3a2050"/>
  <rect y="${LEDGE - 10}" width="${W}" height="2" fill="url(#edge)"/>
  <ellipse cx="856" cy="${LEDGE + 5}" rx="190" ry="20" fill="url(#pool)"/>

  ${back.art}
  ${front.art}
  <path d="M944 475 L946.8 488.2 L960 491 L946.8 493.8 L944 507 L941.2 493.8 L928 491 L941.2 488.2 Z" fill="#fffbe8" opacity=".92"/>
</svg>`;
  },
};

// ---------------------------------------------------------------- the page
// The name is set as large as its longest line allows, and the lines under the ledge as
// large as the space between the day and the closing line allows. The page works that
// out itself once its typefaces are in, so the copy written by --html looks the same.
export function pageHtml(f) {
  const width = W - SIDE * 2;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${esc(f.entry)}</title><style>
${fontFaces()}
*{box-sizing:border-box;margin:0;padding:0}
html,body{width:${W}px;height:${H}px;overflow:hidden;background:#0c0a2b;color:#fff3e2;-webkit-font-smoothing:antialiased;
  font-family:"Plus Jakarta Sans",sans-serif;font-weight:500}
.scene{position:absolute;inset:0}
.top{position:absolute;left:${SIDE - 2}px;top:58px;display:flex;flex-direction:column;align-items:flex-start}
.over{margin-left:2px;font-size:27px;font-weight:600;line-height:1.25;color:#ffd08a;white-space:nowrap;text-shadow:0 2px 20px rgba(12,10,43,.5)}
.title{margin-top:10px;font:400 116px/1.02 "Gloock",serif;letter-spacing:-.012em;white-space:nowrap;text-shadow:0 2px 34px rgba(12,10,43,.55)}
.at{margin:.16em 0 0 2px;font:400 50px/1 "Gloock",serif;letter-spacing:-.004em;color:#ffd08a;white-space:nowrap;text-shadow:0 2px 24px rgba(12,10,43,.45)}
.panel{position:absolute;left:${SIDE}px;right:${SIDE}px;top:${LEDGE}px;bottom:62px;display:flex;flex-direction:column}
.head{flex:none;display:flex;align-items:center;justify-content:space-between;gap:24px;padding:34px 0 20px;border-bottom:1px solid rgba(255,243,226,.2)}
.head h2{font:400 52px/1 "Gloock",serif;letter-spacing:-.006em;white-space:nowrap}
.head p{flex:none;font-size:31px;font-weight:800;line-height:1;color:#2a1430;background:#ffc15e;border-radius:12px;padding:9px 17px 10px;white-space:nowrap;font-variant-numeric:tabular-nums}
.mid{flex:1;min-height:0;display:flex;flex-direction:column;justify-content:center}
.lines{list-style:none;font-size:36px;line-height:1.34;font-weight:500;color:rgba(255,243,226,.94)}
.lines li{position:relative;padding-left:1em;text-wrap:balance}
.lines li + li{margin-top:.5em}
.lines li::before{content:"";position:absolute;left:0;top:.5em;width:.36em;height:.36em;border-radius:.11em;background:#ffc15e}
.foot{flex:none;padding-top:22px;border-top:1px solid rgba(255,243,226,.2);font:400 37px/1.16 "Gloock",serif;letter-spacing:-.004em;color:#ffd08a;white-space:nowrap}
</style></head><body>
${ART[f.art]()}
<div class="top">
  <p class="over">${esc(f.over)}</p>
  <h1 class="title">${f.title.map(esc).join("<br>")}</h1>
  ${f.place ? `<p class="at">at ${esc(f.place)}</p>` : ""}
</div>
<div class="panel">
  <div class="head"><h2>${esc(f.day)}</h2><p>${esc(f.time)}</p></div>
  <div class="mid"><ul class="lines">${f.lines.map((s) => `<li>${esc(s)}</li>`).join("")}</ul></div>
  ${f.foot ? `<p class="foot">${esc(f.foot)}</p>` : ""}
</div>
<script>
document.fonts.ready.then(function () {
  return Promise.all([document.fonts.load('116px "Gloock"'), document.fonts.load('700 35px "Plus Jakarta Sans"')]);
}).then(function () {
  var title = document.querySelector(".title"), size = 116;
  while (size > 76 && title.getBoundingClientRect().width > ${width}) { size -= 2; title.style.fontSize = size + "px"; }
  var mid = document.querySelector(".mid"), lines = document.querySelector(".lines"), text = 36;
  while (text > 25 && lines.getBoundingClientRect().height > mid.clientHeight - 44) { text -= 1; lines.style.fontSize = text + "px"; }
  document.documentElement.setAttribute("data-set", size + "," + text);
});
</script>
</body></html>`;
}

// Run in the page before the shutter: wait until it has sized its own words.
const PREP = `new Promise(function (done) { (function wait() { var v = document.documentElement.getAttribute("data-set"); if (v) done(v); else setTimeout(wait, 20); })(); })`;
// And then: the name fits the width, the lines fit their space, and no words sit on the drawing.
const CHECK = `(function () {
  var wrong = [], box = function (el) { return el.getBoundingClientRect(); };
  var title = box(document.querySelector(".title"));
  if (title.width > ${W - SIDE * 2}) wrong.push("The name is too long to fit even at its smallest size");
  var mid = document.querySelector(".mid"), lines = box(document.querySelector(".lines"));
  if (lines.height > mid.clientHeight - 20) wrong.push("The lines under the ledge do not fit: say less");
  var head = document.querySelector(".head");
  if (head.scrollWidth > head.clientWidth + 1) wrong.push("The day and the time do not fit on one line");
  var foot = document.querySelector(".foot");
  if (foot && foot.scrollWidth > foot.clientWidth + 1) wrong.push("The closing line is too long for one line");
  // Each line of words at the top has its own box, so a short second line leaves its sky free.
  var words = [];
  Array.prototype.forEach.call(document.querySelectorAll(".top > *"), function (el) {
    var r = document.createRange(); r.selectNodeContents(el);
    Array.prototype.forEach.call(r.getClientRects(), function (b) { if (b.width > 1) words.push({ b: b, text: el.textContent.slice(0, 30) }); });
  });
  Array.prototype.forEach.call(document.querySelectorAll(".scene .keep"), function (k) {
    var a = box(k);
    words.forEach(function (w) { var b = w.b; if (a.left < b.right + 12 && a.right > b.left - 12 && a.top < b.bottom && a.bottom > b.top) wrong.push("The drawing runs into: " + w.text); });
  });
  return wrong.filter(function (s, i) { return wrong.indexOf(s) === i; });
})()`;

export async function drawFlyer(f, outputs) {
  const set = await photograph(pageHtml(f), outputs, { fit: ".top > *, .head h2, .head p, .lines li, .foot", prep: PREP, check: CHECK });
  const [name, text] = String(set || "").split(",");
  console.log("  " + f.entry + ": " + f.day + ", " + f.time + " | name at " + name + "px, lines at " + text + "px");
}

// ---------------------------------------------------------------- main
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const opt = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : null; };
  const flags = ["--png", "--html", "--out"], taken = new Set(flags.map((n) => args.indexOf(n)).filter((i) => i >= 0).flatMap((i) => [i, i + 1]));
  const only = args.filter((a, i) => !taken.has(i)).join(" ").trim().toLowerCase();
  const list = JSON.parse(fs.readFileSync(path.join(ROOT, "community-events.json"), "utf8"));
  const todo = (Array.isArray(list) ? list : []).filter((e) => e && e.picture && (!only || String(e.title).toLowerCase().replace(/[’']/g, "'").includes(only.replace(/[’']/g, "'"))));
  if (!todo.length) throw new Error(only ? "No entry with a \"picture\" has \"" + only + "\" in its title" : "No entry in community-events.json has a \"picture\"");
  if (todo.length > 1 && flags.some((n) => opt(n))) throw new Error("--png, --html and --out are for one picture: name the event, like  node scripts/make-flyer.mjs \"new year\" --png <file>");
  for (const e of todo) {
    const f = readFlyer(e);
    if (opt("--html")) fs.writeFileSync(path.resolve(opt("--html")), pageHtml(f));
    const outputs = [{ format: "webp", file: opt("--out") ? path.resolve(opt("--out")) : path.join(ROOT, f.file) }];
    if (opt("--png")) outputs.push({ format: "png", file: path.resolve(opt("--png")) });
    await drawFlyer(f, outputs);
    if (!opt("--out")) recordDrawn(f.file, stamp(f));
  }
}

export { W, H, LEDGE };
