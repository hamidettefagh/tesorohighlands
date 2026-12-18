#!/usr/bin/env node
// Behaviour check for the trail map (/trails), using the installed Chrome. No dependencies.
//
//   node scripts/trail-map-check.mjs [url]      default http://localhost:3100/trails
//
// Drives the page the way a visitor does and checks what happens: taps, a double-tap, a pinch
// and a finger drag on a phone; pointing, clicking, the wheel, a drag, a double-click and the
// keyboard on a desktop; and the window changing size (a phone turned on its side). Exit code
// 1 if any check fails. Run it after any change to trails.html, next to ux-probe.mjs, which
// measures the page at rest and sees none of this.
//
// The lengths and counts it expects ("about 0.7 mi", four asphalt trails) come from
// trail-map.json as traced. Update them here if that file is rebuilt.
//
// Why it exists: on 2026-12-18 it found that a phone turned on its side left the map too big
// for its box, and that a double-tap let go of the trail it had just lit. Both had passed
// checks made by hand in a browser tab, where a hidden tab draws and times things differently.
// Chrome is found automatically; set CHROME_PATH to override.
import { spawn } from "node:child_process";
import fs from "node:fs"; import os from "node:os"; import path from "node:path";

const URL = process.argv[2] || "http://localhost:3100/trails";
function findChrome() {
  const c = [process.env.CHROME_PATH, "C:/Program Files/Google/Chrome/Application/chrome.exe", "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser"];
  const hit = c.find((p) => p && fs.existsSync(p));
  if (!hit) throw new Error("Chrome not found — set CHROME_PATH");
  return hit;
}
const profile = fs.mkdtempSync(path.join(os.tmpdir(), "trail-map-check-"));
const proc = spawn(findChrome(), ["--headless=new", "--remote-debugging-port=0", "--user-data-dir=" + profile, "--hide-scrollbars", "--no-first-run",
  "--no-default-browser-check", "--disable-extensions", "about:blank"], { stdio: ["ignore", "ignore", "pipe"] });
const wsUrl = await new Promise((resolve, reject) => {
  let buf = ""; const t = setTimeout(() => reject(new Error("Chrome did not start")), 20000);
  proc.stderr.on("data", (d) => { buf += d; const m = buf.match(/DevTools listening on (ws:\/\/\S+)/); if (m) { clearTimeout(t); resolve(m[1]); } });
});
const ws = new WebSocket(wsUrl);
await new Promise((res, rej) => { ws.onopen = res; ws.onerror = () => rej(new Error("socket failed")); });
let id = 0; const pending = new Map(), waiters = [];
ws.onmessage = (m) => {
  const d = JSON.parse(m.data);
  if (d.id && pending.has(d.id)) { const p = pending.get(d.id); pending.delete(d.id); d.error ? p.reject(new Error(d.error.message)) : p.resolve(d.result); return; }
  for (let i = waiters.length - 1; i >= 0; i--) if (waiters[i].method === d.method && waiters[i].sessionId === d.sessionId) waiters.splice(i, 1)[0].resolve(d.params);
};
const send = (method, params = {}, sessionId) => new Promise((resolve, reject) => { const i = ++id; pending.set(i, { resolve, reject }); ws.send(JSON.stringify({ id: i, method, params, sessionId })); });
const waitFor = (method, sessionId) => new Promise((resolve) => waiters.push({ method, sessionId, resolve }));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const { targetId } = await send("Target.createTarget", { url: "about:blank" });
const { sessionId: s } = await send("Target.attachToTarget", { targetId, flatten: true });
await send("Page.enable", {}, s); await send("Runtime.enable", {}, s);
const errors = [];
const onEvent = ws.onmessage;
ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.method === "Runtime.exceptionThrown") errors.push(d.params.exceptionDetails.text + " " + ((d.params.exceptionDetails.exception || {}).description || "").slice(0, 200)); onEvent(m); };

const ev = async (expression) => {
  const r = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true }, s);
  if (r.exceptionDetails) throw new Error("page threw: " + JSON.stringify(r.exceptionDetails).slice(0, 300));
  return r.result.value;
};
const device = async (w, h, { mobile = false, dpr = 1, touch = false } = {}) => {
  await send("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: dpr, mobile }, s);
  await send("Emulation.setTouchEmulationEnabled", { enabled: touch, maxTouchPoints: touch ? 5 : 1 }, s);
};
const load = async () => {
  const loaded = waitFor("Page.loadEventFired", s);
  await send("Page.navigate", { url: URL }, s); await loaded;
  await ev(`new Promise((res) => { const t0 = Date.now(); (function w() { if (document.querySelector("#tmap svg.tm-over") && !document.querySelector("#tmap .still")) return res(true); if (Date.now() - t0 > 8000) return res(false); setTimeout(w, 50); })(); })`);
  await sleep(300);
};
const STATE = `(() => {
  const t = document.getElementById("tmap"), m = t.getBoundingClientRect(), img = t.querySelector(".tm-sheet"), sr = img ? img.getBoundingClientRect() : null, r = document.getElementById("readout"), over = t.querySelector("svg.tm-over");
  return { vp: [innerWidth, innerHeight], scrollY: Math.round(scrollY), box: [Math.round(m.left), Math.round(m.top), Math.round(m.width), Math.round(m.height)],
    sheet: sr ? [Math.round(sr.left - m.left), Math.round(sr.top - m.top), Math.round(sr.width), Math.round(sr.height)] : null,
    u: over ? +getComputedStyle(over).getPropertyValue("--u") : null, grab: t.classList.contains("leaflet-grab"), minusOff: !!t.querySelector(".leaflet-control-zoom-out.leaflet-disabled"),
    pic: img ? img.getAttribute("src").replace(/^.*trail-map/, "") : null, readout: r.hidden ? null : r.innerText.replace(/\\n/g, " | "),
    lit: t.querySelectorAll(".t.lit").length, kin: t.querySelectorAll(".t.kin").length, pressed: [...document.querySelectorAll('.nm[aria-pressed="true"]')].map((b) => b.dataset.kind).join(","),
    on: [...document.querySelectorAll(".nm.on")].map((b) => b.dataset.kind).join(","), coarse: matchMedia("(pointer:coarse)").matches, sideways: document.documentElement.scrollWidth > innerWidth + 1,
    intro: getComputedStyle(document.querySelector(".by-touch")).display !== "none" ? "touch" : "mouse" };
})()`;
const state = () => ev(STATE);
const onTrail = (kind, t, f) => ev(`(() => { const h = document.querySelector('.hit[data-kind="${kind}"][data-t="${t}"]'); const p = h.getPointAtLength(h.getTotalLength() * ${f}); const m = h.getScreenCTM(); return [Math.round(p.x * m.a + m.e), Math.round(p.y * m.d + m.f)]; })()`);
const nameAt = (kind) => ev(`(() => { const b = document.querySelector('.nm[data-kind="${kind}"]'); b.scrollIntoView({ block: "center" }); const r = b.getBoundingClientRect(); return [Math.round(r.left + r.width / 2), Math.round(r.top + r.height / 2)]; })()`);
const fits = (st) => { const [, , bw, bh] = st.box, [sx, sy, sw, sh] = st.sheet; return Math.abs(Math.min(bw / sw, bh / sh) - 1) < 0.02 && sx >= 0 && sy >= 0 && sx + sw <= bw && sy + sh <= bh && Math.abs((bw - sw) / 2 - sx) <= 1 && Math.abs((bh - sh) / 2 - sy) <= 1; };
// Raw touch events: in headless Chrome the synthesized tap and scroll gestures reach the page
// as a bare touchstart/touchend, with no click and no movement.
let lastTap = 0;
const rawTap = async (x, y) => { await send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y, id: 1 }] }, s); await sleep(50); await send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] }, s); };
// Desktop Chrome counts taps up to 700 ms apart as a double-tap, so separate taps wait longer.
const tap = async (x, y) => { const wait = 900 - (Date.now() - lastTap); if (wait > 0) await sleep(wait); await rawTap(x, y); lastTap = Date.now(); };
const doubleTap = async (x, y) => { const wait = 900 - (Date.now() - lastTap); if (wait > 0) await sleep(wait); await rawTap(x, y); await sleep(90); await rawTap(x, y); lastTap = Date.now(); };
const swipe = async (x, y, dx, dy) => {
  await send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y, id: 1 }] }, s);
  for (let i = 1; i <= 12; i++) { await send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: x + dx * i / 12, y: y + dy * i / 12, id: 1 }] }, s); await sleep(16); }
  await send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] }, s);
};
const mouse = (type, x, y, extra = {}) => send("Input.dispatchMouseEvent", { type, x, y, button: type === "mouseMoved" || type === "mouseWheel" ? "none" : "left", clickCount: type === "mouseMoved" || type === "mouseWheel" ? 0 : 1, pointerType: "mouse", ...extra }, s);
const click = async (x, y) => { await mouse("mouseMoved", x, y); await mouse("mousePressed", x, y); await mouse("mouseReleased", x, y); };

let fails = 0;
const check = (label, ok, detail) => { if (!ok) fails++; console.log((ok ? "  ok    " : "  FAIL  ") + label + (detail !== undefined ? "   " + (typeof detail === "string" ? detail : JSON.stringify(detail)) : "")); };

try {
  // ------------------------------------------------------------ phone, touch
  console.log("\nPhone 390x844, touch");
  await device(390, 844, { mobile: true, dpr: 3, touch: true });
  await load();
  let a = await state();
  check("the whole map fits its box", fits(a), { box: a.box, sheet: a.sheet });
  check("opens with the half-size picture", a.pic === "-1256.webp", a.pic);
  check("phone wording, coarse pointer", a.intro === "touch" && a.coarse, { intro: a.intro, coarse: a.coarse });
  check("no sideways scroll", !a.sideways);
  check("zoomed right out: map is not draggable, minus is off", !a.grab && a.minusOff);

  const cx = a.box[0] + a.box[2] / 2, cy = a.box[1] + a.box[3] / 2;
  await swipe(cx, cy + 120, 0, -240); await sleep(700);
  let b = await state();
  check("a finger dragged up over the map scrolls the page", b.scrollY > a.scrollY + 150 && b.u === a.u, { scrollY: [a.scrollY, b.scrollY], u: [a.u, b.u] });
  await ev("window.scrollTo(0, 0)"); await sleep(200);

  let p = await onTrail("dg", 0, 0.3);
  await tap(p[0], p[1]); await sleep(350);
  b = await state();
  check("tap a trail: that stretch lights up", b.lit === 1 && b.kin === 6 && /This stretch: about 0\.7 mi · HOA/.test(b.readout || "") && b.on === "dg", { readout: b.readout, lit: b.lit, kin: b.kin, on: b.on });
  await tap(p[0] + 9, p[1]); await sleep(350);
  b = await state();
  check("tap it again (a thumb's width off the line): it lets go", b.lit === 0 && b.readout === null, { readout: b.readout, lit: b.lit });
  await tap(p[0], p[1]); await sleep(300);
  await tap(a.box[0] + 50, a.box[1] + 90); await sleep(350);
  b = await state();
  check("tap a trail, then an empty part of the map: it lets go", b.lit === 0 && b.readout === null, { readout: b.readout, lit: b.lit });

  let n = await nameAt("asphalt"); await sleep(250);
  await tap(n[0], n[1]); await sleep(400);
  b = await state();
  check("tap a name: every trail of that kind lights up, button pressed", b.lit === 4 && b.pressed === "asphalt" && /About 2\.0 mi in all · HOA/.test(b.readout || ""), { readout: b.readout, lit: b.lit, pressed: b.pressed });
  check("...and the map did not move", b.u === a.u && fits(b), { u: b.u, sheet: b.sheet });
  await ev("window.scrollTo(0, 0)"); await sleep(250);
  await tap(a.box[0] + 50, a.box[1] + 90); await sleep(350);
  b = await state();
  check("empty part of the map tapped: the name stays pressed", b.pressed === "asphalt" && b.lit === 4, { pressed: b.pressed, lit: b.lit });
  n = await nameAt("asphalt"); await sleep(250);
  await tap(n[0], n[1]); await sleep(400);
  b = await state();
  check("tap the name again: it lets go", b.pressed === "" && b.lit === 0, { pressed: b.pressed, lit: b.lit });
  n = await nameAt("sidewalk"); await sleep(250);
  await tap(n[0], n[1]); await sleep(400); b = await state();
  check("sidewalks light up from their name", b.pressed === "sidewalk" && b.lit === 1 && b.readout === "Concrete sidewalk | Along the streets", { readout: b.readout });
  n = await nameAt("service"); await sleep(250);
  await tap(n[0], n[1]); await sleep(400); b = await state();
  check("service roads light up from their name", b.pressed === "service" && b.lit === 1 && b.readout === "Service road | At the parks and rec centers", { readout: b.readout });
  await tap(n[0], n[1]); await sleep(300);
  await ev("window.scrollTo(0, 0)"); await sleep(250);

  p = await onTrail("dg", 0, 0.3);
  await doubleTap(p[0], p[1]); await sleep(1200);
  b = await state();
  check("double-tap a trail: the map zooms in and the trail stays lit", b.u < a.u * 0.75 && b.lit === 1 && /This stretch/.test(b.readout || ""), { u: [a.u, b.u], lit: b.lit, readout: b.readout });
  await sleep(1500); b = await state();
  check("...and the full picture is fetched", b.pic === ".webp", b.pic);
  await tap(a.box[0] + 30, a.box[1] + 30); await sleep(350);
  b = await state();
  check("...a tap on an empty part lets go", b.lit === 0, { lit: b.lit });
  await load(); a = await state();

  await send("Input.synthesizePinchGesture", { x: cx, y: cy, scaleFactor: 2.6, relativeSpeed: 600, gestureSourceType: "touch" }, s); await sleep(900);
  let z = await state();
  check("pinch zooms the map in, and now a finger can move it", z.u < a.u * 0.7 && z.grab && !z.minusOff, { u: [a.u, z.u], grab: z.grab });
  await sleep(1500); z = await state();
  check("the full picture has taken over after zooming", z.pic === ".webp", z.pic);
  const before = z.sheet;
  await swipe(cx, cy + 60, -60, -90); await sleep(700);
  let z2 = await state();
  check("zoomed in: a finger moves the map, the page stays put", (z2.sheet[0] !== before[0] || z2.sheet[1] !== before[1]) && z2.scrollY === z.scrollY, { sheet: [before, z2.sheet], scrollY: [z.scrollY, z2.scrollY] });
  check("lines keep their width: --u follows the zoom", Math.abs(z2.u - 2512 / z2.sheet[2]) < 0.02, { u: z2.u, expected: +(2512 / z2.sheet[2]).toFixed(3) });
  p = await onTrail("asphalt", 0, 0.5);
  const inBox = p[0] > z2.box[0] + 10 && p[0] < z2.box[0] + z2.box[2] - 10 && p[1] > z2.box[1] + 10 && p[1] < z2.box[1] + z2.box[3] - 10;
  if (inBox) { await tap(p[0], p[1]); await sleep(350); b = await state(); check("zoomed in: tapping a trail still lights it", b.lit === 1 && /This stretch/.test(b.readout || ""), { readout: b.readout }); await tap(p[0], p[1]); await sleep(250); }
  n = await nameAt("natural"); await sleep(250);
  await tap(n[0], n[1]); await sleep(1600);
  await ev("window.scrollTo(0, 0)"); await sleep(300);
  b = await state();
  const nat = await ev(`(() => { const r = document.querySelector('.hit[data-kind="natural"]').getBoundingClientRect(), m = document.getElementById("tmap").getBoundingClientRect(); return r.left >= m.left - 1 && r.right <= m.right + 1 && r.top >= m.top - 1 && r.bottom <= m.bottom + 1; })()`);
  check("pressing a name while zoomed in elsewhere brings its trail into view", nat && b.pressed === "natural", { pressed: b.pressed, inView: nat });

  await device(844, 390, { mobile: true, dpr: 3, touch: true }); await sleep(700);
  b = await state();
  check("turned sideways while zoomed in: stays zoomed in, no sideways scroll", b.grab && !b.sideways, { grab: b.grab, box: b.box, sheet: b.sheet });

  console.log("\nPhone, turning it with the map zoomed right out");
  await device(390, 844, { mobile: true, dpr: 3, touch: true }); await load();
  a = await state(); check("upright: fits", fits(a), { box: a.box, sheet: a.sheet });
  await device(844, 390, { mobile: true, dpr: 3, touch: true }); await sleep(700);
  b = await state(); check("sideways: fits again, still not draggable", fits(b) && !b.grab && b.minusOff && !b.sideways, { box: b.box, sheet: b.sheet, grab: b.grab });
  check("sideways: --u matches", Math.abs(b.u - 2512 / b.sheet[2]) < 0.05, { u: b.u, expected: +(2512 / b.sheet[2]).toFixed(3) });
  await device(390, 844, { mobile: true, dpr: 3, touch: true }); await sleep(700);
  b = await state(); check("upright again: fits", fits(b) && !b.grab && b.minusOff, { box: b.box, sheet: b.sheet });
  await device(320, 640, { mobile: true, dpr: 2, touch: true }); await sleep(700);
  b = await state(); check("320 wide: fits, no sideways scroll", fits(b) && !b.sideways, { box: b.box, sheet: b.sheet });
  check("still the half-size picture (never zoomed)", b.pic === "-1256.webp", b.pic);

  // ------------------------------------------------------------ desktop, mouse
  console.log("\nDesktop 1280x800, mouse");
  await device(1280, 800, { mobile: false, dpr: 1, touch: false });
  await load();
  a = await state();
  check("fits, and the whole map with its zoom buttons is on screen", fits(a) && a.box[1] + a.box[3] <= 800, { box: a.box, sheet: a.sheet });
  check("mouse wording", a.intro === "mouse" && !a.coarse, { intro: a.intro });
  check("opens with the half-size picture", a.pic === "-1256.webp", a.pic);
  p = await onTrail("asphalt", 0, 0.2);
  await mouse("mouseMoved", p[0] - 60, p[1] - 60); await mouse("mouseMoved", p[0], p[1]); await sleep(300);
  b = await state();
  check("point at a trail: it lights up, its name too", b.lit === 1 && b.kin === 3 && b.on === "asphalt" && /This stretch: about 1\.0 mi · HOA/.test(b.readout || ""), { readout: b.readout, lit: b.lit, kin: b.kin, on: b.on });
  check("nothing is pinned by pointing", b.pressed === "");
  await mouse("mouseMoved", a.box[0] + 60, a.box[1] + 100); await sleep(350);
  b = await state();
  check("point away: the light goes out", b.lit === 0 && b.readout === null, { readout: b.readout });
  n = await nameAt("cliffie");
  await mouse("mouseMoved", n[0], n[1]); await sleep(300); b = await state();
  check("point at a name: its trail lights up", b.lit === 1 && b.on === "cliffie" && /About 1\.7 mi on this map · LA County/.test(b.readout || "") && b.pressed === "", { readout: b.readout, on: b.on });
  await mouse("mouseMoved", n[0] + 400, n[1] + 300); await sleep(300); b = await state();
  check("point away from the name: out again", b.lit === 0, { lit: b.lit });
  await click(p[0], p[1]); await mouse("mouseMoved", a.box[0] + 60, a.box[1] + 100); await sleep(350); b = await state();
  check("click a trail, move away: it stays lit", b.lit === 1 && /This stretch/.test(b.readout || ""), { readout: b.readout });
  await click(a.box[0] + 60, a.box[1] + 100); await sleep(300); b = await state();
  check("click an empty part of the map: it lets go", b.lit === 0, { lit: b.lit });

  n = await nameAt("dg"); await click(n[0], n[1]); await sleep(300);
  await mouse("mouseMoved", a.box[0] + 60, a.box[1] + 100); await sleep(300);
  await ev("document.activeElement && document.activeElement.blur()");
  const y0 = (await state()).scrollY;
  await mouse("mouseWheel", a.box[0] + a.box[2] / 2, a.box[1] + a.box[3] / 2, { deltaX: 0, deltaY: 240 }); await sleep(500);
  b = await state();
  check("wheel over the map before clicking it: the page scrolls, the map does not zoom", b.u === a.u && b.scrollY > y0, { u: [a.u, b.u], scrollY: [y0, b.scrollY] });
  await ev("window.scrollTo(0, 0)"); await sleep(250);
  await click(a.box[0] + 60, a.box[1] + 100); await sleep(250); b = await state();
  check("clicking the map (to use the wheel) keeps the pressed name lit", b.pressed === "dg" && b.lit === 7, { pressed: b.pressed, lit: b.lit });
  await mouse("mouseWheel", a.box[0] + a.box[2] / 2, a.box[1] + a.box[3] / 2, { deltaX: 0, deltaY: -240 }); await sleep(900);
  z = await state();
  check("wheel after clicking the map: zooms in", z.u < a.u - 0.2 && z.grab && z.scrollY === 0, { u: [a.u, z.u], grab: z.grab, scrollY: z.scrollY });
  await sleep(1500); z = await state();
  check("full picture after zooming", z.pic === ".webp", z.pic);
  const s0 = z.sheet;
  await mouse("mouseMoved", 480, 500); await mouse("mousePressed", 480, 500);
  for (let i = 1; i <= 6; i++) await mouse("mouseMoved", 480 - i * 15, 500 - i * 10, { button: "left", buttons: 1 });
  await mouse("mouseReleased", 390, 440); await sleep(500);
  z2 = await state();
  check("drag moves the map and does not count as a click", (z2.sheet[0] !== s0[0] || z2.sheet[1] !== s0[1]) && z2.pressed === "dg", { sheet: [s0, z2.sheet], pressed: z2.pressed });
  await ev(`document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }))`); await sleep(200); b = await state();
  check("Escape lets go of everything", b.lit === 0 && b.pressed === "", { lit: b.lit, pressed: b.pressed });
  await device(1000, 700, { mobile: false, dpr: 1, touch: false }); await sleep(700);
  b = await state(); check("window made smaller while zoomed in: stays zoomed, no sideways scroll", b.grab && !b.sideways, { box: b.box });
  await load(); b = await state();
  check("1000x700 fresh: fits and is on screen", fits(b) && b.box[1] + b.box[3] <= 700, { box: b.box, sheet: b.sheet });
  await device(1280, 800, { mobile: false, dpr: 1, touch: false }); await sleep(700);
  b = await state(); check("window made bigger: fits again", fits(b) && !b.grab, { box: b.box, sheet: b.sheet });
  await device(900, 800, { mobile: false, dpr: 1, touch: false }); await sleep(700);
  b = await state(); check("window made narrower: fits again", fits(b) && !b.grab && !b.sideways, { box: b.box, sheet: b.sheet });

  await device(1280, 800, { mobile: false, dpr: 1, touch: false }); await load(); a = await state();
  p = await onTrail("cliffie", 0, 0.5);
  await mouse("mouseMoved", p[0], p[1]);
  await mouse("mousePressed", p[0], p[1]); await mouse("mouseReleased", p[0], p[1]);
  await mouse("mousePressed", p[0], p[1], { clickCount: 2 }); await mouse("mouseReleased", p[0], p[1], { clickCount: 2 }); await sleep(1200);
  await mouse("mouseMoved", a.box[0] + 8, a.box[1] + 8); await sleep(400);
  b = await state();
  check("double-click a trail: the map zooms in and the trail stays lit", b.u < a.u * 0.75 && b.lit === 1 && /LA County/.test(b.readout || ""), { u: [a.u, b.u], lit: b.lit, readout: b.readout });

  await device(1280, 800, { mobile: false, dpr: 1, touch: false }); await load();
  await device(2560, 1440, { mobile: false, dpr: 2, touch: false }); await sleep(2500);
  b = await state();
  check("a window grown past what the half-size picture can fill: fits, and the full picture is fetched", fits(b) && b.pic === ".webp", { box: b.box, sheet: b.sheet, pic: b.pic });

  // keyboard
  await device(1280, 800, { mobile: false, dpr: 1, touch: false }); await load();
  await ev(`document.querySelector('.nm[data-kind="natural"]').focus({ focusVisible: true })`); await sleep(250); b = await state();
  check("tab to a name: its trail lights up", b.lit === 1 && b.on === "natural", { lit: b.lit, on: b.on, readout: b.readout });
  await send("Input.dispatchKeyEvent", { type: "keyDown", key: "Enter", code: "Enter", windowsVirtualKeyCode: 13, text: "\r" }, s);
  await send("Input.dispatchKeyEvent", { type: "keyUp", key: "Enter", code: "Enter", windowsVirtualKeyCode: 13 }, s); await sleep(300); b = await state();
  check("Enter on a name presses it", b.pressed === "natural", { pressed: b.pressed });
  await ev("document.activeElement.blur()"); await sleep(200); b = await state();
  check("moving on leaves it lit", b.pressed === "natural" && b.lit === 1, { pressed: b.pressed, lit: b.lit });

  check("no script errors on the page", errors.length === 0, errors.length ? errors : undefined);
  console.log(fails ? `\n${fails} check(s) FAILED` : "\nall checks pass");
} finally {
  try { ws.close(); } catch {}
  try { proc.kill(); } catch {}
  setTimeout(() => { try { fs.rmSync(profile, { recursive: true, force: true }); } catch {} }, 500);
}
process.exitCode = fails ? 1 : 0;
