// Draws the pictures in "What's coming to Santa Clarita" on /living (img/coming/*.webp).
//
//   node scripts/make-coming.mjs                      every picture
//   node scripts/make-coming.mjs parking park         just these
//   node scripts/make-coming.mjs parking --draft      a quick, grainier look
//   node scripts/make-coming.mjs --out D:/tmp         write somewhere else, as PNG
//
// Each project is a small 3D model of the published design, built in scripts/coming/scenes.js
// and photographed by scripts/coming/kit.js in headless Chrome. They are our own drawings:
// no logo, and nobody's rendering is copied. Change a project there, run this, and commit
// the new picture. Chrome is found automatically; set CHROME_PATH to override.

import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { ROOT, findChrome } from "./flyer-kit.mjs";

const args = process.argv.slice(2), take = (f) => { const i = args.indexOf(f); return i < 0 ? null : args.splice(i, 2)[1]; }, flag = (f) => { const i = args.indexOf(f); if (i >= 0) args.splice(i, 1); return i >= 0; };
const out = take("--out"), size = (take("--size") || "960x480").split("x").map(Number), draft = flag("--draft"), passes = Number(take("--passes")) || (draft ? 90 : 420);
const dir = out ? path.resolve(out) : path.join(ROOT, "img", "coming");
fs.mkdirSync(dir, { recursive: true });

const url = (p) => pathToFileURL(path.join(ROOT, "scripts", "coming", p)).href;
const page = `<!doctype html><meta charset="utf-8"><body><script type="module">
import { photograph } from "${url("kit.js")}"; import { scenes } from "${url("scenes.js")}";
window.names = Object.keys(scenes);
window.shoot = async (name, w, h, passes, type) => { const c = document.createElement("canvas"); c.width = w; c.height = h; const { model, shot } = scenes[name](); const t = performance.now(), info = await photograph(c, model, shot, { passes, map: shot.map || 2048 });
  return { ...info, ms: Math.round(performance.now() - t), data: c.toDataURL(type, 0.84) }; };
window.ready = true;</script>`;

const profile = fs.mkdtempSync(path.join(os.tmpdir(), "coming-chrome-")), html = path.join(profile, "shop.html"); fs.writeFileSync(html, page);
const proc = spawn(findChrome(), ["--headless=new", "--remote-debugging-port=0", "--user-data-dir=" + profile, "--no-first-run", "--no-default-browser-check", "--disable-extensions", "--allow-file-access-from-files", "--ignore-gpu-blocklist", "about:blank"], { stdio: ["ignore", "ignore", "pipe"] });
let failed = false;
try {
  const ws = new WebSocket(await new Promise((resolve, reject) => { let buf = ""; const t = setTimeout(() => reject(new Error("Chrome did not start")), 20000); proc.stderr.on("data", (d) => { buf += d; const m = buf.match(/DevTools listening on (ws:\/\/\S+)/); if (m) { clearTimeout(t); resolve(m[1]); } }); }));
  await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = () => reject(new Error("DevTools socket failed")); });
  let id = 0; const pending = new Map(), said = [];
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.method === "Runtime.exceptionThrown") said.push(d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text); const p = pending.get(d.id); if (p) { pending.delete(d.id); d.error ? p.reject(new Error(d.error.message)) : p.resolve(d.result); } };
  const send = (method, params = {}, sessionId) => new Promise((resolve, reject) => { const i = ++id; pending.set(i, { resolve, reject }); ws.send(JSON.stringify({ id: i, method, params, sessionId })); });
  const { targetId } = await send("Target.createTarget", { url: pathToFileURL(html).href }), { sessionId } = await send("Target.attachToTarget", { targetId, flatten: true });
  await send("Runtime.enable", {}, sessionId);
  const run = async (expression) => { const r = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true }, sessionId); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; };
  for (let i = 0; i < 100 && !(await run("!!window.ready")); i++) { if (said.length) throw new Error(said.join("\n")); await new Promise((r) => setTimeout(r, 50)); }
  const all = await run("window.names"), want = args.length ? args : all, bad = want.filter((n) => !all.includes(n)); if (bad.length) throw new Error(`No such picture: ${bad.join(", ")}. There are: ${all.join(", ")}`);
  for (const name of want) {
    const type = out ? "image/png" : "image/webp", r = await run(`window.shoot(${JSON.stringify(name)}, ${size[0]}, ${size[1]}, ${passes}, "${type}")`), file = path.join(dir, name + (out ? ".png" : ".webp"));
    fs.writeFileSync(file, Buffer.from(r.data.split(",")[1], "base64"));
    console.log(`${name.padEnd(12)} ${(r.triangles / 1000).toFixed(0)}k triangles, ${(r.ms / 1000).toFixed(1)} s, ${(fs.statSync(file).size / 1024).toFixed(0)} KB  ${path.relative(ROOT, file).startsWith("..") ? file : path.relative(ROOT, file)}${name === want[0] ? "\n             " + r.gpu : ""}`);
  }
  ws.close();
} catch (e) { failed = true; console.error(String(e.message || e)); }
finally { proc.kill(); await new Promise((r) => setTimeout(r, 300)); try { fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch {} }
process.exit(failed ? 1 : 0);
