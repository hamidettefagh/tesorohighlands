// The house look for a neighborhood event picture, kept in one place: the size, the
// hills with their little lit houses, the two typefaces and the camera.
//
// scripts/make-flyer.mjs (a one-time event) and scripts/make-wine-down.mjs (the year's
// schedule) both draw with it, so every event picture on the site reads as one family:
// a sky over our hills, one drawn thing standing on a ledge, the name in Gloock at the
// top left, and the details on the dark panel under the ledge.
//
// Headless Chrome, no dependencies: it speaks the DevTools protocol over Node 22's
// built-in WebSocket, as scripts/make-og.mjs does. Chrome is found automatically; set
// CHROME_PATH to override. The name is set in Gloock (scripts/fonts/, SIL Open Font
// License) and the rest in the site's own Plus Jakarta Sans.

import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const W = 1080, H = 1350;   // 4:5, the tallest shape a chat or a feed shows whole

export const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

// The two typefaces, read from this checkout so a picture loads nothing from the web.
const fontUrl = (p) => pathToFileURL(path.join(ROOT, p)).href;
export const fontFaces = () => `@font-face{font-family:"Gloock";src:url("${fontUrl("scripts/fonts/Gloock-Regular.ttf")}")}
@font-face{font-family:"Plus Jakarta Sans";src:url("${fontUrl("fonts/plus-jakarta-sans-latin.woff2")}");font-weight:500 800}`;

// ---------------------------------------------------------------- the hills
// The hills, as on the share cards: sums of sines, sampled into paths, standing on the
// ledge. `ledge` is the y of the ledge's top, so a picture with a shorter panel under it
// gets the same hills lower down.
export function landscape(ledge) {
  const ridge = {
    far: (x) => ledge - 116 + 24 * Math.sin(x / 190 + 0.6) + 11 * Math.sin(x / 76 + 2.1),
    mid: (x) => ledge - 80 + 21 * Math.sin(x / 158 + 2.4) + 9 * Math.sin(x / 62 + 0.4),
    near: (x) => ledge - 42 + 16 * Math.sin(x / 176 + 4.0) + 7 * Math.sin(x / 55 + 1.2),
  };
  function ridgePath(f) {
    let d = "M0 " + f(0).toFixed(1);
    for (let x = 8; x <= W; x += 8) d += " L" + x + " " + f(x).toFixed(1);
    return d + ` L${W} ${ledge} L0 ${ledge} Z`;
  }
  // Little houses on the near ridge, a window or two lit: [x, width, height, windows].
  function houses(list, wall = "#21112f", glow = "#ffd27a") {
    let body = "", lit = "";
    for (const [x, w, h, win] of list) {
      const base = ridge.near(x + w / 2) + 6, top = base - h, roof = Math.round(w * 0.42);
      body += `<path d="M${x} ${base.toFixed(1)} V${top.toFixed(1)} L${x + w / 2} ${(top - roof).toFixed(1)} L${x + w} ${top.toFixed(1)} V${base.toFixed(1)} Z"/>`;
      for (const [dx, dy] of win) lit += `<rect x="${x + dx}" y="${(top + dy).toFixed(1)}" width="6" height="7" rx="1"/>`;
    }
    return `<g fill="${wall}">${body}</g><g fill="${glow}">${lit}</g>`;
  }
  return { ridge, ridgePath, houses };
}

// ---------------------------------------------------------------- the record
// img/drawn.json says which words each picture was drawn from, as a short fingerprint.
// The entries are edited by hand, and a picture does not redraw itself: when an entry
// changes and its picture is not drawn again, scripts/community-events.test.mjs finds
// the two fingerprints apart and says so.
const DRAWN = path.join(ROOT, "img", "drawn.json");
export const stampOf = (words) => createHash("sha256").update(JSON.stringify(words)).digest("hex").slice(0, 16);
export function readDrawn() {
  try { return JSON.parse(fs.readFileSync(DRAWN, "utf8")).pictures || {}; } catch { return {}; }
}
// Called after a picture is written to its own place in /img (not for a copy elsewhere).
export function recordDrawn(file, stamp) {
  const pictures = readDrawn();
  pictures[file] = stamp;
  const kept = {};
  for (const k of Object.keys(pictures).sort()) if (fs.existsSync(path.join(ROOT, k))) kept[k] = pictures[k];
  fs.writeFileSync(DRAWN, JSON.stringify({ note: "Written by scripts/make-flyer.mjs and scripts/make-wine-down.mjs. Do not edit by hand.", pictures: kept }, null, 2) + "\n");
}

// ---------------------------------------------------------------- the camera
export function findChrome() {
  const c = [process.env.CHROME_PATH,
    "C:/Program Files/Google/Chrome/Application/chrome.exe", "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
    "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser"];
  const hit = c.find((p) => p && fs.existsSync(p));
  if (!hit) throw new Error("Chrome not found. Set CHROME_PATH");
  return hit;
}

// Photographs a page of exactly W by H and writes it out, once per entry of `outputs`
// ([{ format: "webp" | "png", file }]). Before the shutter clicks, both typefaces must be
// in and no words may run into the margin.
//   fit    which elements have to stay clear of the margin (a CSS selector)
//   prep   JavaScript run in the page first, for a page that sizes its own words
//   check  JavaScript run in the page that returns a list of what is wrong with it
// Returns what `prep` returned.
export async function photograph(html, outputs, { fit = "h1,h2,p,.row b,.row span", prep = "", check = "" } = {}) {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), "flyer-chrome-"));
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
    const r = await send("Runtime.evaluate", { awaitPromise: true, returnByValue: true, expression:
      `Promise.all([document.fonts.load('116px "Gloock"'), document.fonts.load('700 35px "Plus Jakarta Sans"'), document.fonts.ready]).then(async () => {
        const prep = ${prep ? "await (" + prep + ")" : "null"};
        const out = [];
        for (const el of document.querySelectorAll(${JSON.stringify(fit)})) {
          const b = el.getBoundingClientRect();
          if (b.left < 40 || b.right > ${W} - 40 || b.top < 40 || b.bottom > ${H} - 40) out.push((el.textContent || "").slice(0, 40));
        }
        const wrong = ${check ? "await (" + check + ")" : "[]"};
        return { gloock: document.fonts.check('116px "Gloock"'), sans: document.fonts.check('700 35px "Plus Jakarta Sans"'), out, wrong, prep };
      })` }, sessionId);
    if (r.exceptionDetails) throw new Error("The page's own check failed: " + ((r.exceptionDetails.exception && r.exceptionDetails.exception.description) || r.exceptionDetails.text));
    const info = (r.result && r.result.value) || {};
    if (!info.gloock || !info.sans) throw new Error("A typeface did not load (Gloock: " + info.gloock + ", Plus Jakarta Sans: " + info.sans + ")");
    if (info.out && info.out.length) throw new Error("Text runs into the margin: " + info.out.join(" | "));
    if (info.wrong && info.wrong.length) throw new Error(info.wrong.join(" | "));
    for (const o of outputs) {
      const shot = await send("Page.captureScreenshot", { format: o.format, ...(o.format === "png" ? {} : { quality: 92 }), clip: { x: 0, y: 0, width: W, height: H, scale: 1 } }, sessionId);
      fs.mkdirSync(path.dirname(o.file), { recursive: true });
      fs.writeFileSync(o.file, Buffer.from(shot.data, "base64"));
      console.log("  wrote", path.relative(ROOT, o.file), Math.round(fs.statSync(o.file).size / 1024) + " KB");
    }
    try { ws.close(); } catch {}
    return info.prep;
  } finally {
    try { proc.kill(); } catch {}
    await new Promise((r) => setTimeout(r, 400));
    try { fs.rmSync(profile, { recursive: true, force: true }); } catch {}
  }
}
