#!/usr/bin/env node
// The Wine Down Wednesday picture, drawn here from scratch: a glass of red on a ledge
// with the sun going down in it, over the same hills as the share cards, and under it
// the year's dates.
//
// The dates and start times are read from the event's own entry in
// community-events.json, so the picture and the listing cannot disagree. After
// changing a date there, run this again and commit the new image.
//
//   node scripts/make-wine-down.mjs                 writes img/wine-down-wednesday-<year>.webp
//   node scripts/make-wine-down.mjs --png <file>    also a PNG copy, for sharing in a chat
//   node scripts/make-wine-down.mjs --html <file>   also the page it photographs, to open in a browser
//
// Headless Chrome, no dependencies (it speaks the DevTools protocol over Node 22's
// built-in WebSocket, as scripts/make-og.mjs does). Chrome is found automatically; set
// CHROME_PATH to override. The title is set in Gloock (scripts/fonts/, SIL Open Font
// License) and the rest in the site's own Plus Jakarta Sans.

import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const W = 1080, H = 1350;   // 4:5, the tallest shape a chat or a feed shows whole

// Why a date starts at another time than the rest, said after "<Month> starts at <time>".
const REASONS = { "2027-07-21": "after the HOA Board meeting" };

// ---------------------------------------------------------------- the dates
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

export function readSchedule(list) {
  const ev = (Array.isArray(list) ? list : []).find((e) => e && /^wine down/i.test(e.title || "") && Array.isArray(e.dates) && e.dates.length);
  if (!ev) throw new Error("community-events.json has no Wine Down entry with a dates list");
  const rows = ev.dates.slice().sort().map((s) => {
    const m = /^(\d{4})-(\d\d)-(\d\d)T(\d\d):(\d\d)$/.exec(s);
    if (!m) throw new Error("Each date needs a start time, like 2027-01-20T17:00. Got: " + s);
    const [y, mo, d, hh, mm] = m.slice(1).map(Number);
    return { iso: s.slice(0, 10), year: y, month: MONTHS[mo - 1], day: d, time: ((hh % 12) || 12) + ":" + String(mm).padStart(2, "0") + " " + (hh >= 12 ? "PM" : "AM") };
  });
  const years = [...new Set(rows.map((r) => r.year))];
  if (years.length !== 1) throw new Error("The picture is one year's schedule, and the dates span " + years.join(" and "));
  // The usual start time is the one most dates share; the others get marked.
  const count = {};
  for (const r of rows) count[r.time] = (count[r.time] || 0) + 1;
  const usual = Object.keys(count).sort((a, b) => count[b] - count[a])[0];
  for (const r of rows) r.off = r.time !== usual;
  return { title: ev.title, place: ev.place || "", year: years[0], usual, rows };
}

// ---------------------------------------------------------------- the scene
const LEDGE = 656;                                   // top of the ledge the glass stands on
const G = { x: 846, rim: 166, rimR: 96, wide: 132, level: 362, bottom: 506, foot: LEDGE - 12, footR: 84 };
const SUN = { x: G.x, y: G.level - 4, r: 72 };       // the sun sits on the wine, half in it

// The hills, as on the share cards: sums of sines, sampled into paths.
const ridge = {
  far: (x) => LEDGE - 116 + 24 * Math.sin(x / 190 + 0.6) + 11 * Math.sin(x / 76 + 2.1),
  mid: (x) => LEDGE - 80 + 21 * Math.sin(x / 158 + 2.4) + 9 * Math.sin(x / 62 + 0.4),
  near: (x) => LEDGE - 42 + 16 * Math.sin(x / 176 + 4.0) + 7 * Math.sin(x / 55 + 1.2),
};
function ridgePath(f) {
  let d = "M0 " + f(0).toFixed(1);
  for (let x = 8; x <= W; x += 8) d += " L" + x + " " + f(x).toFixed(1);
  return d + ` L${W} ${LEDGE} L0 ${LEDGE} Z`;
}
// Little houses on the near ridge, a window or two lit: [x, width, height, windows].
function houses(list) {
  let body = "", lit = "";
  for (const [x, w, h, win] of list) {
    const base = ridge.near(x + w / 2) + 6, top = base - h, roof = Math.round(w * 0.42);
    body += `<path d="M${x} ${base.toFixed(1)} V${top.toFixed(1)} L${x + w / 2} ${(top - roof).toFixed(1)} L${x + w} ${top.toFixed(1)} V${base.toFixed(1)} Z"/>`;
    for (const [dx, dy] of win) lit += `<rect x="${x + dx}" y="${(top + dy).toFixed(1)}" width="6" height="7" rx="1"/>`;
  }
  return `<g fill="#21112f">${body}</g><g fill="#ffd27a">${lit}</g>`;
}

function scene() {
  const stars = [[96, 58, 1.5], [214, 36, 1.1], [342, 66, 1.3], [468, 30, 1], [556, 72, 1.4], [668, 44, 1.1], [742, 96, 1.2], [986, 52, 1.5],
    [1034, 142, 1.1], [930, 108, 1], [36, 140, 1], [720, 30, 0.9], [1012, 236, 0.9], [44, 300, 1.1]]
    .map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff" opacity="${(0.3 + r * 0.3).toFixed(2)}"/>`).join("");
  const { x, rim, rimR, wide, level, bottom, foot, footR } = G;
  const bowl = `M${x - rimR} ${rim} C${x - rimR - 6} ${rim + 78} ${x - wide} ${level - 64} ${x - wide} ${level}
    C${x - wide} ${level + 82} ${x - 58} ${bottom - 18} ${x - 5} ${bottom} L${x + 5} ${bottom}
    C${x + 58} ${bottom - 18} ${x + wide} ${level + 82} ${x + wide} ${level}
    C${x + wide} ${level - 64} ${x + rimR + 6} ${rim + 78} ${x + rimR} ${rim} Z`;
  // The stem flares into the foot. Its two sides are drawn as lines and its body filled
  // without one, so no line runs across the base.
  const stemL = `M${x - 5} ${bottom} C${x - 4} ${bottom + 34} ${x - 3.5} ${foot - 46} ${x - 4} ${foot - 26} C${x - 5} ${foot - 12} ${x - 16} ${foot - 5} ${x - 40} ${foot - 3}`;
  const stemR = `M${x + 5} ${bottom} C${x + 4} ${bottom + 34} ${x + 3.5} ${foot - 46} ${x + 4} ${foot - 26} C${x + 5} ${foot - 12} ${x + 16} ${foot - 5} ${x + 40} ${foot - 3}`;
  const stem = stemL + ` L${x + 40} ${foot - 3} C${x + 16} ${foot - 5} ${x + 5} ${foot - 12} ${x + 4} ${foot - 26} C${x + 3.5} ${foot - 46} ${x + 4} ${bottom + 34} ${x + 5} ${bottom} Z`;
  return `<svg class="scene" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
  <defs>
    <linearGradient id="sky" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="${LEDGE}">
      <stop offset="0" stop-color="#130d36"/><stop offset=".26" stop-color="#2a1856"/><stop offset=".5" stop-color="#4f2170"/>
      <stop offset=".7" stop-color="#8a2f74"/><stop offset=".86" stop-color="#bd4a76"/><stop offset="1" stop-color="#d7647a"/>
    </linearGradient>
    <!-- The sky is violet where the words are. The warm light gathers round the sun and
         along the horizon under it, so no dark wash is needed behind the title. -->
    <radialGradient id="bloom" cx="${SUN.x}" cy="${LEDGE - 100}" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(${SUN.x} ${LEDGE - 100}) scale(780 205) translate(${-SUN.x} ${100 - LEDGE})">
      <stop offset="0" stop-color="#ffd58a"/><stop offset=".3" stop-color="#ffa257" stop-opacity=".86"/><stop offset=".62" stop-color="#f06a48" stop-opacity=".42"/><stop offset="1" stop-color="#e3613f" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="glow" cx="${SUN.x}" cy="${SUN.y}" r="330" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#fff0c2" stop-opacity=".9"/><stop offset=".22" stop-color="#ffc77a" stop-opacity=".44"/><stop offset="1" stop-color="#ff9a5a" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="sun" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fffbe6"/><stop offset="1" stop-color="#ffd878"/></linearGradient>
    <linearGradient id="far" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="${W}" y2="0"><stop offset="0" stop-color="#6a3277"/><stop offset=".45" stop-color="#8a3d79"/><stop offset=".8" stop-color="#b9527a"/><stop offset="1" stop-color="#a64a7a"/></linearGradient>
    <linearGradient id="mid" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="${W}" y2="0"><stop offset="0" stop-color="#48215f"/><stop offset=".8" stop-color="#622c66"/><stop offset="1" stop-color="#5a2863"/></linearGradient>
    <radialGradient id="wine" cx="${SUN.x}" cy="${level + 6}" r="170" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#ff8a45"/><stop offset=".3" stop-color="#e2373f"/><stop offset=".62" stop-color="#9a1639"/><stop offset="1" stop-color="#560c2b"/>
    </radialGradient>
    <linearGradient id="sunk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe6a3"/><stop offset="1" stop-color="#ff8f3f"/></linearGradient>
    <linearGradient id="front" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1b0f30"/><stop offset="1" stop-color="#110822"/></linearGradient>
    <radialGradient id="pool" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ff5068" stop-opacity=".26"/><stop offset="1" stop-color="#ff5068" stop-opacity="0"/></radialGradient>
    <linearGradient id="edge" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#ffc480" stop-opacity=".12"/><stop offset=".72" stop-color="#ffc480" stop-opacity=".7"/><stop offset="1" stop-color="#ffc480" stop-opacity=".3"/>
    </linearGradient>
    <clipPath id="bowl"><path d="${bowl}"/></clipPath>
    <clipPath id="under"><rect x="0" y="${level}" width="${W}" height="${H}"/></clipPath>
  </defs>

  <rect width="${W}" height="${LEDGE}" fill="url(#sky)"/>
  ${stars}
  <rect width="${W}" height="${LEDGE}" fill="url(#bloom)"/>
  <rect width="${W}" height="${LEDGE}" fill="url(#glow)"/>
  <circle cx="${SUN.x}" cy="${SUN.y}" r="${SUN.r}" fill="url(#sun)"/>
  <path d="${ridgePath(ridge.far)}" fill="url(#far)"/>
  <path d="${ridgePath(ridge.mid)}" fill="url(#mid)"/>
  ${houses([[118, 30, 22, [[6, 7], [18, 7]]], [156, 36, 28, [[7, 8], [22, 8]]], [202, 28, 20, [[11, 6]]], [470, 34, 26, [[7, 8], [21, 8]]],
    [512, 28, 21, [[6, 6], [16, 6]]], [550, 38, 30, [[8, 9], [24, 9]]], [1004, 30, 22, [[12, 7]]]])}
  <path d="${ridgePath(ridge.near)}" fill="#2c1745"/>

  <!-- the ledge: a thin top face that catches the last light, and the front in shadow -->
  <rect y="${LEDGE}" width="${W}" height="${H - LEDGE}" fill="url(#front)"/>
  <rect y="${LEDGE - 9}" width="${W}" height="9" fill="#3a2050"/>
  <rect y="${LEDGE - 10}" width="${W}" height="2" fill="url(#edge)"/>
  <ellipse cx="${x}" cy="${LEDGE + 5}" rx="140" ry="20" fill="url(#pool)"/>

  <!-- the glass -->
  <g clip-path="url(#bowl)">
    <rect x="${x - wide}" y="${rim}" width="${wide * 2}" height="${level - rim}" fill="#fff" opacity=".05"/>
    <g clip-path="url(#under)">
      <rect x="${x - wide}" y="${level}" width="${wide * 2}" height="${bottom - level}" fill="url(#wine)"/>
      <circle cx="${SUN.x}" cy="${SUN.y}" r="${SUN.r}" fill="url(#sunk)" opacity=".9"/>
      <path d="M${x - 104} ${level + 44} C${x - 92} ${level + 86} ${x - 62} ${level + 112} ${x - 34} ${level + 124}" fill="none" stroke="#ffb0a8" stroke-opacity=".3" stroke-width="5" stroke-linecap="round"/>
    </g>
  </g>
  <ellipse cx="${x}" cy="${level}" rx="${wide - 1.5}" ry="13" fill="#ff8a72" opacity=".26"/>
  <ellipse cx="${x}" cy="${level}" rx="${wide - 1.5}" ry="13" fill="none" stroke="#ffd9c4" stroke-opacity=".62" stroke-width="1.5"/>
  <ellipse cx="${x}" cy="${level + 1}" rx="58" ry="3.5" fill="#fff6d6" opacity=".92"/>
  <path d="${stem}" fill="#fff1e0" fill-opacity=".2"/>
  <path d="${stemL}" fill="none" stroke="#fff1e0" stroke-opacity=".9" stroke-width="2.5" stroke-linecap="round"/>
  <path d="${stemR}" fill="none" stroke="#fff1e0" stroke-opacity=".9" stroke-width="2.5" stroke-linecap="round"/>
  <ellipse cx="${x}" cy="${foot + 2}" rx="${footR}" ry="9" fill="#fff1e0" fill-opacity=".16" stroke="#fff1e0" stroke-opacity=".9" stroke-width="2.5"/>
  <path d="${bowl}" fill="none" stroke="#fff1e0" stroke-opacity=".92" stroke-width="3" stroke-linejoin="round"/>
  <ellipse cx="${x}" cy="${rim}" rx="${rimR}" ry="9" fill="#fff" fill-opacity=".06" stroke="#fff1e0" stroke-opacity=".9" stroke-width="2.5"/>
  <path d="M${x - rimR + 12} ${rim + 34} C${x - rimR + 4} ${rim + 92} ${x - wide + 14} ${level - 104} ${x - wide + 13} ${level - 40}" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="5" stroke-linecap="round"/>
  <path d="M${x + rimR - 10} ${rim + 30} C${x + rimR - 4} ${rim + 62} ${x + wide - 22} ${rim + 96} ${x + wide - 16} ${rim + 124}" fill="none" stroke="#fff" stroke-opacity=".26" stroke-width="3" stroke-linecap="round"/>
</svg>`;
}

// ---------------------------------------------------------------- the page
const fontUrl = (p) => pathToFileURL(path.join(ROOT, p)).href;
function pageHtml(s) {
  const half = Math.ceil(s.rows.length / 2);
  const row = (r) => `<div class="row${r.off ? " off" : ""}"><b>${esc(r.month)} ${r.day}</b><i></i><span>${esc(r.time)}</span></div>`;
  const notes = s.rows.filter((r) => r.off).map((r) => `<p class="note"><u></u>${esc(r.month)} starts at ${esc(r.time)}${REASONS[r.iso] ? ", " + esc(REASONS[r.iso]) : ""}.</p>`).join("");
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${esc(s.title)}, ${s.year}</title><style>
@font-face{font-family:"Gloock";src:url("${fontUrl("scripts/fonts/Gloock-Regular.ttf")}")}
@font-face{font-family:"Plus Jakarta Sans";src:url("${fontUrl("fonts/plus-jakarta-sans-latin.woff2")}");font-weight:500 800}
*{box-sizing:border-box;margin:0;padding:0}
html,body{width:${W}px;height:${H}px;overflow:hidden;background:#130d36;color:#fff3e2;-webkit-font-smoothing:antialiased;
  font-family:"Plus Jakarta Sans",sans-serif;font-weight:500}
.scene{position:absolute;inset:0}
.title{position:absolute;left:70px;top:98px;font:400 116px/1.02 "Gloock",serif;letter-spacing:-.012em;white-space:nowrap;text-shadow:0 2px 34px rgba(16,9,44,.5)}
.at{position:absolute;left:72px;top:352px;font:400 50px/1 "Gloock",serif;letter-spacing:-.004em;color:#ffd08a;white-space:nowrap;text-shadow:0 2px 24px rgba(16,9,44,.4)}
.panel{position:absolute;left:72px;right:72px;top:${LEDGE}px}
.head{display:flex;align-items:baseline;justify-content:space-between;padding:38px 0 18px;border-bottom:1px solid rgba(255,243,226,.2)}
.head h2{font:400 47px/1 "Gloock",serif;letter-spacing:-.006em;white-space:nowrap}
.head p{font-size:27px;font-weight:600;color:#ffd08a;white-space:nowrap}
.cols{display:grid;grid-template-columns:1fr 1fr;column-gap:84px;margin-top:22px}
.row{display:flex;align-items:baseline;height:57px;white-space:nowrap}
.row b{font-size:35px;font-weight:700;letter-spacing:-.014em}
.row i{flex:1;height:0;margin:0 13px;border-bottom:2px dotted rgba(255,243,226,.3);transform:translateY(-6px)}
.row span{font-size:31px;font-weight:500;color:rgba(255,243,226,.88);font-variant-numeric:tabular-nums}
.row.off span{font-weight:800;font-size:29px;color:#2a1430;background:#ffc15e;border-radius:10px;padding:3px 13px 4px}
.note{display:flex;align-items:center;gap:13px;margin-top:10px;font-size:25px;font-weight:600;color:#ffd08a;white-space:nowrap}
.note u{flex:none;width:13px;height:13px;border-radius:4px;background:#ffc15e;text-decoration:none}
.foot{margin-top:24px;padding-top:25px;border-top:1px solid rgba(255,243,226,.2);font-size:25.5px;line-height:1.5;white-space:nowrap}
.foot p{color:rgba(255,243,226,.9)}
.foot p + p{font-weight:700;color:#fff3e2}
</style></head><body>
${scene()}
<h1 class="title">Wine Down<br>Wednesday</h1>
${s.place ? `<p class="at">at ${esc(s.place)}</p>` : ""}
<div class="panel">
  <div class="head"><h2>${s.year} Schedule</h2><p>Third Wednesday of every month</p></div>
  <div class="cols"><div>${s.rows.slice(0, half).map(row).join("")}</div><div>${s.rows.slice(half).map(row).join("")}</div></div>
  ${notes}
  <div class="foot"><p>Bring your favorite bottle of wine, and something to snack on if you wish.</p><p>All Tesoro Highlands residents are welcome.</p></div>
</div>
</body></html>`;
}

// ---------------------------------------------------------------- headless Chrome over CDP
function findChrome() {
  const c = [process.env.CHROME_PATH,
    "C:/Program Files/Google/Chrome/Application/chrome.exe", "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
    "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser"];
  const hit = c.find((p) => p && fs.existsSync(p));
  if (!hit) throw new Error("Chrome not found. Set CHROME_PATH");
  return hit;
}
async function photograph(html, outputs) {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), "wine-chrome-"));
  const tmp = path.join(profile, "picture.html");
  fs.writeFileSync(tmp, html);
  const proc = spawn(findChrome(), ["--headless=new", "--remote-debugging-port=0", "--user-data-dir=" + profile, "--hide-scrollbars",
    "--no-first-run", "--no-default-browser-check", "--disable-extensions", "--allow-file-access-from-files", "about:blank"], { stdio: ["ignore", "ignore", "pipe"] });
  try {
    const wsUrl = await new Promise((resolve, reject) => {
      let buf = ""; const t = setTimeout(() => reject(new Error("Chrome did not start")), 20000);
      proc.stderr.on("data", (d) => { buf += d; const m = buf.match(/DevTools listening on (ws:\/\/\S+)/); if (m) { clearTimeout(t); resolve(m[1]); } });
      proc.on("exit", () => reject(new Error("Chrome exited early")));
    });
    const ws = new WebSocket(wsUrl);
    await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = () => reject(new Error("DevTools socket failed")); });
    let id = 0; const pending = new Map(), waiters = [];
    ws.onmessage = (m) => {
      const d = JSON.parse(m.data);
      if (d.id && pending.has(d.id)) { const p = pending.get(d.id); pending.delete(d.id); d.error ? p.reject(new Error(d.error.message)) : p.resolve(d.result); return; }
      for (let i = waiters.length - 1; i >= 0; i--) if (waiters[i].method === d.method && waiters[i].sessionId === d.sessionId) waiters.splice(i, 1)[0].resolve(d.params);
    };
    const send = (method, params = {}, sessionId) => new Promise((resolve, reject) => { const i = ++id; pending.set(i, { resolve, reject }); ws.send(JSON.stringify({ id: i, method, params, sessionId })); });
    const { targetId } = await send("Target.createTarget", { url: "about:blank" });
    const { sessionId } = await send("Target.attachToTarget", { targetId, flatten: true });
    await send("Page.enable", {}, sessionId);
    await send("Emulation.setDeviceMetricsOverride", { width: W, height: H, deviceScaleFactor: 1, mobile: false }, sessionId);
    const loaded = new Promise((resolve) => waiters.push({ method: "Page.loadEventFired", sessionId, resolve }));
    await send("Page.navigate", { url: pathToFileURL(tmp).href }, sessionId);
    await loaded;
    // Both typefaces must be in before the shutter clicks, and nothing may run off the picture.
    const r = await send("Runtime.evaluate", { awaitPromise: true, returnByValue: true, expression:
      `Promise.all([document.fonts.load('116px "Gloock"'), document.fonts.load('700 35px "Plus Jakarta Sans"'), document.fonts.ready]).then(() => {
        const out = [];
        for (const el of document.querySelectorAll("h1,h2,p,.row b,.row span")) {
          const b = el.getBoundingClientRect();
          if (b.left < 40 || b.right > ${W} - 40 || b.top < 40 || b.bottom > ${H} - 40) out.push((el.textContent || "").slice(0, 40));
        }
        return { gloock: document.fonts.check('116px "Gloock"'), sans: document.fonts.check('700 35px "Plus Jakarta Sans"'), out };
      })` }, sessionId);
    const info = (r.result && r.result.value) || {};
    if (!info.gloock || !info.sans) throw new Error("A typeface did not load (Gloock: " + info.gloock + ", Plus Jakarta Sans: " + info.sans + ")");
    if (info.out && info.out.length) throw new Error("Text runs into the margin: " + info.out.join(" | "));
    for (const o of outputs) {
      const shot = await send("Page.captureScreenshot", { format: o.format, ...(o.format === "png" ? {} : { quality: 92 }), clip: { x: 0, y: 0, width: W, height: H, scale: 1 } }, sessionId);
      fs.mkdirSync(path.dirname(o.file), { recursive: true });
      fs.writeFileSync(o.file, Buffer.from(shot.data, "base64"));
      console.log("  wrote", path.relative(ROOT, o.file), Math.round(fs.statSync(o.file).size / 1024) + " KB");
    }
    try { ws.close(); } catch {}
  } finally {
    try { proc.kill(); } catch {}
    await new Promise((r) => setTimeout(r, 400));
    try { fs.rmSync(profile, { recursive: true, force: true }); } catch {}
  }
}

// ---------------------------------------------------------------- main
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const opt = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : null; };
  const s = readSchedule(JSON.parse(fs.readFileSync(path.join(ROOT, "community-events.json"), "utf8")));
  const html = pageHtml(s);
  if (opt("--html")) fs.writeFileSync(path.resolve(opt("--html")), html);
  const outputs = [{ format: "webp", file: opt("--out") ? path.resolve(opt("--out")) : path.join(ROOT, "img", "wine-down-wednesday-" + s.year + ".webp") }];
  if (opt("--png")) outputs.push({ format: "png", file: path.resolve(opt("--png")) });
  await photograph(html, outputs);
  console.log("  " + s.rows.length + " dates, " + s.usual + " unless marked: " + (s.rows.filter((r) => r.off).map((r) => r.month + " " + r.day + " at " + r.time).join(", ") || "none marked"));
}

export { pageHtml, W, H };
