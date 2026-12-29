// Tiny zero-dependency static server for the Tesoro Highlands site (local dev only).
const http = require("http");
const fs = require("fs");
const path = require("path");

const { demoPurpleair, demoHistory, demoForecast, demoRain, demoStation, demoNws } = require("./scripts/weather-demo-payloads.js");

// Halloween treat map and holiday lights map APIs, with an in-memory store so
// /treats and /lights work locally. Local-only codes: TREAT_CODE (default
// "pumpkin"; the lights map needs none), TREAT_ADMIN_CODE (default "pumpkin-admin").
// TREAT_NOW=2026-11-01T00:30:00-07:00 sets the server clock, to try a map before
// it opens or after it closes.
const treatNow = process.env.TREAT_NOW ? () => Date.parse(process.env.TREAT_NOW) : Date.now;
const mapEnv = { TREAT_CODE: process.env.TREAT_CODE || "pumpkin", TREAT_ADMIN_CODE: process.env.TREAT_ADMIN_CODE || "pumpkin-admin" };
const treatsMod = require("./api/treats.js");
const treatsApi = treatsMod.makeHandler({ env: mapEnv, store: treatsMod.memoryStore(treatNow), now: treatNow });
const lightsMod = require("./api/lights.js");
const lightsApi = lightsMod.makeHandler({ env: mapEnv, store: lightsMod.memoryStore(treatNow), now: treatNow });

// Neighbor-owned businesses API, same in-memory store idea. The local admin code is
// TREAT_ADMIN_CODE (default "pumpkin-admin"); submissions vanish on restart.
const bizMod = require("./api/business.js");
const bizApi = bizMod.makeHandler({
  env: { TREAT_ADMIN_CODE: process.env.TREAT_ADMIN_CODE || "pumpkin-admin" },
  store: bizMod.memoryStore(),
  notify: async name => console.log("[business] new submission waiting for approval: " + name),
});

// Live SCE power status for our circuit: the real handler, reading SCE's live data,
// with neighbor check-ins kept in memory (they vanish on restart).
const powerApi = require("./api/power.js").makeHandler({ store: require("./api/_kv.js").memoryStore() });

// The Weather Service forecast by day. It needs no key, so with WEATHER_LIVE=1 the real
// function answers here too (it is written for Vercel, hence the two-method stand-in).
const nwsApi = require("./api/nws-forecast.js");
function vercelStyle(res) {
  res.status = function (code) { res.statusCode = code; return res; };
  res.json = function (obj) { res.setHeader("Content-Type", "application/json; charset=utf-8"); res.end(JSON.stringify(obj)); };
  return res;
}

const dir = __dirname;
const port = process.env.PORT || 3100;
const liveFeeds = process.env.WEATHER_LIVE === "1";

function sendJson(res, obj) {
  res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(obj));
}
const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".css": "text/css",
  ".svg": "image/svg+xml",
  ".json": "application/json",
  ".ico": "image/x-icon",
  ".png": "image/png",
  ".webp": "image/webp",
  ".woff2": "font/woff2",
  ".ics": "text/calendar; charset=utf-8",
};

http
  .createServer((req, res) => {
    let p = decodeURIComponent((req.url || "/").split("?")[0]);
    if (p === "/api/treats") return treatsApi(req, res);
    if (p === "/api/lights") return lightsApi(req, res);
    if (p === "/api/business") return bizApi(req, res);
    if (p === "/api/power") return powerApi(req, res);
    if (!liveFeeds) {
      // Which weather to pretend it is: ?demo=storm (or after, dry, down) on the page that
      // asked, or WEATHER_DEMO for every request. See scripts/weather-demo-payloads.js.
      let demo = process.env.WEATHER_DEMO || "";
      try { demo = new URL(req.headers.referer || "http://x/").searchParams.get("demo") || demo; } catch (e) {}
      if (p === "/api/purpleair") return sendJson(res, demoPurpleair());
      if (p === "/api/tempest-forecast") return sendJson(res, demoForecast(demo));
      if (p === "/api/tempest-rain") return sendJson(res, demoRain(demo));
      if (p === "/api/nws-forecast") return sendJson(res, demoNws(demo));
      // The station snapshot stays a 404 here unless a scenario is named, so Home and Fire
      // keep showing their model fallback the way they always have locally.
      if (p === "/api/tempest" && demo) return sendJson(res, demoStation(demo));
      if (p === "/purpleair-history.json") return sendJson(res, demoHistory());
    }
    if (p === "/api/nws-forecast") return nwsApi(req, vercelStyle(res));
    if (p === "/" || p === "") p = "/index.html";
    let fp = path.join(dir, p);
    if (!fp.startsWith(dir)) {
      res.writeHead(403);
      return res.end("forbidden");
    }
    if (!path.extname(fp)) fp += ".html"; // clean URLs: /fire -> fire.html
    fs.readFile(fp, (err, data) => {
      if (err) {
        res.writeHead(404);
        return res.end("not found");
      }
      res.writeHead(200, { "Content-Type": types[path.extname(fp)] || "application/octet-stream" });
      res.end(data);
    });
  })
  .listen(port, () => {
    console.log("Tesoro Highlands running on http://localhost:" + port);
    if (!liveFeeds) console.log("Local dummy weather feeds on (WEATHER_LIVE=1 to disable)");
    console.log("Treat map (/treats) and lights map (/lights) codes, local only: neighbor \"" + mapEnv.TREAT_CODE + "\", admin \"" + mapEnv.TREAT_ADMIN_CODE + "\"");
  });
