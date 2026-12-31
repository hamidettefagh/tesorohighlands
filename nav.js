/* Tesoro Highlands — shared top nav, theme toggle, and live "right now" status.
   Injected on every page. Renders a big hero on the Home hub, a slim strip on
   other pages, and nothing on the Fire page (which has its own hero).
   Status is cached in sessionStorage for 5 min for instant paint, then
   refreshed in the background. */

/* Vercel Web Analytics + Speed Insights — both anonymous and cookieless (no
   cookies, no IP storage, no personal data, no cross-site tracking): Analytics
   counts visits/pages, Speed Insights measures real page-load performance. Each
   script route is served by Vercel only when that feature is enabled for the
   project; it 404s harmlessly elsewhere (e.g. local preview). */
(function () {
  var head = document.head || document.documentElement;
  // Web Analytics
  window.va = window.va || function () { (window.vaq = window.vaq || []).push(arguments); };
  var a = document.createElement("script");
  a.defer = true; a.src = "/_vercel/insights/script.js";
  head.appendChild(a);
  // Speed Insights
  window.si = window.si || function () { (window.siq = window.siq || []).push(arguments); };
  var p = document.createElement("script");
  p.defer = true; p.src = "/_vercel/speed-insights/script.js";
  head.appendChild(p);
})();

/* A link to a folded section (/living#pros, #during) opens it and whatever it sits inside,
   then brings it into view. Printing opens every fold, so paper never shows a bare title. */
(function () {
  function openLinked(id) {
    var el = null;
    try { el = id && document.getElementById(decodeURIComponent(id)); } catch (e) {}
    if (!el) return;
    var moved = false;
    for (var d = el; d; d = d.parentElement) if (d.tagName === "DETAILS" && !d.open) { d.open = true; moved = true; }
    if (moved && el.scrollIntoView) el.scrollIntoView();
  }
  openLinked(location.hash.slice(1));
  window.addEventListener("hashchange", function () { openLinked(location.hash.slice(1)); });
  document.addEventListener("click", function (e) {
    var a = e.target && e.target.closest && e.target.closest('a[href^="#"]');
    if (a) openLinked(a.getAttribute("href").slice(1));
  });
  window.addEventListener("beforeprint", function () {
    [].forEach.call(document.querySelectorAll("details"), function (d) { d.open = true; });
  });
})();

(function () {
  "use strict";

  var path = location.pathname.replace(/index\.html$/, "").replace(/\.html$/, "");
  if (path.length > 1) path = path.replace(/\/$/, "");
  var isHome = path === "/" || path === "";
  var isFire = path === "/fire";
  var isWeather = path === "/weather";

  // `short` is what a phone shows; the rest of the label sits in a .lg span that
  // th.css hides under 560px. Six full labels need ~450px of a 390px screen, so
  // four destinations used to be parked off-screen behind a silent sideways scroll.
  var NAV = [
    { href: "/", label: "Home", on: isHome },
    { href: "/fire", label: "Fire", rest: " & Emergency", on: isFire },
    { href: "/weather", label: "Weather", on: isWeather },
    { href: "/living", label: "Living", rest: " Here", on: path === "/living" },
    { href: "/events", label: "Events", on: path === "/events" },
    { href: "/hoa", label: "HOA", on: path === "/hoa" }
  ];
  // Holidays joins the tabs for the season. The page is written for one winter (its dates
  // and prices), so its season is spelled out here instead of "every December", and between
  // seasons this is null and there is no tab. It has been away since Dec 31, 2026, with the
  // page and the lights map; archive/README.md has the steps to bring them back.
  // In season: { from: "2027-11-01", until: "2028-01-02" }, Pacific dates. The lights map
  // (/lights) is part of it, so the tab is lit there too.
  var HOLIDAYS = null;
  var pacificDay = (function () {
    try {
      var o = {};
      new Intl.DateTimeFormat("en-US", { timeZone: "America/Los_Angeles", year: "numeric", month: "2-digit", day: "2-digit" })
        .formatToParts(new Date()).forEach(function (p) { o[p.type] = p.value; });
      return o.year + "-" + o.month + "-" + o.day;
    } catch (e) { return ""; }
  })();
  var isHolidays = path === "/holidays";
  if (HOLIDAYS && (isHolidays || (pacificDay >= HOLIDAYS.from && pacificDay <= HOLIDAYS.until))) {
    NAV.push({ href: "/holidays", label: "Holidays", on: isHolidays, near: path === "/lights", cls: "tabhol",
      icon: '<svg class="ic" aria-hidden="true" viewBox="0 0 24 24"><path d="m17 14 3 3.3a1 1 0 0 1-.7 1.7H4.7a1 1 0 0 1-.7-1.7L7 14h-.3a1 1 0 0 1-.7-1.7L9 9h-.2A1 1 0 0 1 8 7.3L12 3l4 4.3a1 1 0 0 1-.8 1.7H15l3 3.3a1 1 0 0 1-.7 1.7H17Z"/><path d="M12 22v-3"/></svg>' });
  }
  var BRAND =
    '<svg aria-hidden="true" viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg"><rect width="64" height="64" rx="14" fill="#14161b"/><circle cx="43" cy="21" r="6.5" fill="#e8a33d"/><path d="M3 53 L21 29 L31 41 L41 27 L61 53 Z" fill="#e7e9ee"/></svg>';

  // Skip link first so keyboard users can jump past the sticky nav.
  if (!document.querySelector("a.skip")) {
    var skip = document.createElement("a");
    skip.className = "skip";
    skip.href = "#main";
    skip.textContent = "Skip to content";
    document.body.insertBefore(skip, document.body.firstChild);
  }

  var nav = document.createElement("nav");
  nav.className = "thnav" + (NAV.length > 6 ? " n7" : "");   // n7: th.css tightens the phone row for a seventh tab
  nav.setAttribute("aria-label", "Primary");
  nav.innerHTML =
    '<a class="brand" href="/">' + BRAND + "<span>Tesoro Highlands</span></a>" +
    '<div class="links">' +
    NAV.map(function (n) {
      // aria-label carries the full name even when the phone shows the short one.
      var full = n.label + (n.rest || "");
      return '<a href="' + n.href + '"' + (n.cls ? ' class="' + n.cls + (n.near ? " near" : "") + '"' : "") +
        (n.on ? ' aria-current="page"' : "") +
        (n.rest ? ' aria-label="' + full + '"' : "") + ">" + (n.icon || "") + "<span>" + n.label +
        (n.rest ? '<span class="lg">' + n.rest + "</span>" : "") + "</span></a>";
    }).join("") +
    "</div>" +
    '<button class="themebtn" id="thThemeBtn" type="button"></button>';
  var anchor = document.querySelector("a.skip");
  document.body.insertBefore(nav, anchor && anchor.nextSibling ? anchor.nextSibling : document.body.firstChild);

  // If the row still scrolls (320px screens, or text enlarged past the labels),
  // make sure the page you are ON is the part you can see.
  (function () {
    var cur = nav.querySelector('.links a[aria-current="page"]');
    if (!cur || !cur.scrollIntoView) return;
    try { cur.scrollIntoView({ inline: "center", block: "nearest" }); } catch (e) {}
  })();

  /* ---- theme toggle: auto → dark → light → auto ---- */
  (function () {
    var btn = document.getElementById("thThemeBtn");
    if (!btn || !window.__theme) { if (btn) btn.style.display = "none"; return; }
    var ICONS = { auto: "◐", light: "☀", dark: "☾" };
    var NEXT = { auto: "dark", dark: "light", light: "auto" };
    function label(mode) { return "Theme: " + mode.charAt(0).toUpperCase() + mode.slice(1) + " — click for " + NEXT[mode]; }
    function paint() {
      var m = window.__theme.get();
      btn.textContent = ICONS[m];
      btn.title = label(m);
      btn.setAttribute("aria-label", label(m));
    }
    btn.addEventListener("click", function () { window.__theme.set(NEXT[window.__theme.get()]); paint(); });
    paint();
  })();

  /* ---- "spot something wrong?" — one visible corrections path on every page ----
     An honesty-first site needs somewhere to send a correction. Injected here so
     all pages get the same one and it can't drift. One route, the group chat: it's
     where neighbors already send them, and it needs no extra account. */
  (function () {
    var foot = document.querySelector(".thfoot") || document.getElementById("footAbout") || document.getElementById("foot");
    if (!foot) return;
    var p = document.createElement("p");
    p.className = "fixit";
    p.innerHTML = '<b>Spot a mistake?</b> Tell the community group chat.';
    // The fire page's footer is itself a <p>, and a <p> can't nest — insert after.
    if (foot.tagName === "P") foot.parentNode.insertBefore(p, foot.nextSibling);
    else foot.appendChild(p);
  })();

  /* ---- live status ---- */
  function haversine(la1, lo1, la2, lo2) {
    var R = 3958.8, t = function (x) { return x * Math.PI / 180; };
    var dla = t(la2 - la1), dlo = t(lo2 - lo1);
    var h = Math.sin(dla / 2) * Math.sin(dla / 2) + Math.cos(t(la1)) * Math.cos(t(la2)) * Math.sin(dlo / 2) * Math.sin(dlo / 2);
    return 2 * R * Math.asin(Math.sqrt(h));
  }
  function loc() {
    // Fire page hard-codes the community point; an old tesoro.loc override
    // (from a removed editor) made Home/nav distances disagree with Fire.
    try { localStorage.removeItem("tesoro.loc"); } catch (e) {}
    return { lat: 34.478, lon: -118.531 };
  }
  // The houses behind the gate, [lon, lat]: same points as STREETS in
  // api/_power.js (scripts/evac-zone.test.mjs checks the copies match). The loc()
  // point is ~1.8 mi east of them, in a different evacuation zone; in the Hughes
  // Fire (Jan 2025) the streets were under an ORDER while that point's zone was a
  // WARNING. A zone is ours when it covers loc() or any street. Same rule in
  // fire.html and scripts/alert-watch.mjs.
  var STREETS = [[-118.5581,34.4878],[-118.5573,34.4878],[-118.559,34.4876],[-118.5627,34.487],[-118.5588,34.487],[-118.5565,34.487],[-118.5578,34.4869],[-118.5624,34.4865],[-118.5596,34.4863],[-118.5584,34.4861],[-118.5578,34.4858],[-118.5607,34.4856],[-118.559,34.4853],[-118.5592,34.4845],[-118.561,34.4843],[-118.5623,34.4841],[-118.5673,34.484],[-118.5707,34.484],[-118.5632,34.4837],[-118.5674,34.4837],[-118.5657,34.4834],[-118.569,34.4834],[-118.5581,34.4833],[-118.5608,34.4833],[-118.5634,34.4828],[-118.5686,34.4827]];
  function coversUs(rings) {
    function inPoly(px, py) {
      var inside = false;
      for (var r = 0; r < rings.length; r++) {
        var g = rings[r];
        for (var i = 0, j = g.length - 1; i < g.length; j = i++) {
          var xi = g[i][0], yi = g[i][1], xj = g[j][0], yj = g[j][1];
          if (((yi > py) !== (yj > py)) && (px < (xj - xi) * (py - yi) / (yj - yi) + xi)) inside = !inside;
        }
      }
      return inside;
    }
    var L = loc();
    if (inPoly(L.lon, L.lat)) return true;
    for (var k = 0; k < STREETS.length; k++) if (inPoly(STREETS[k][0], STREETS[k][1])) return true;
    return false;
  }

  var CACHE_KEY = "tesoro.status.v28";  // v28: a storm warning for a burn area says "mud and debris flows", so a saved "(Pointe Fire)" line must not linger
  // What the strip last saw about our power. A one-request check runs every
  // minute and redraws the strip only when this changes; the full status check
  // hits nine feeds, so it stays at every 4 minutes.
  var powerSig = null;
  function powerSigOf(p) {
    if (!p || !p.ok) return "unknown";
    var o = p.ours;
    return (o ? o.stage + "|" + (o.ert || "") + "|" + (o.windowEnd || "") : "none") + "|" +
      (p.outages || []).map(function (x) { return x.dist + ":" + (x.ert || ""); }).join(",") + "|" +
      (p.reports ? p.reports.on + ":" + p.reports.off : "");
  }
  // Neighbor check-ins during a shutoff ("my power's back" / "still out"). SCE's map
  // lags homes that already have power; enough check-ins say so before SCE does.
  // One anonymous random token per device; your own answer is kept for 12 hours.
  var powerBust = "";   // set for one read right after a check-in, to skip the 30 s edge cache
  function powerToken() {
    var t = null;
    try { t = localStorage.getItem("tesoro.power.token"); } catch (e) {}
    if (!t || !/^[A-Za-z0-9_-]{16,64}$/.test(t)) {
      var a = new Uint8Array(18); (window.crypto || window.msCrypto).getRandomValues(a);
      t = Array.prototype.map.call(a, function (b) { return ("0" + b.toString(16)).slice(-2); }).join("");
      try { localStorage.setItem("tesoro.power.token", t); } catch (e) {}
    }
    return t;
  }
  function myPower() {
    try { var m = JSON.parse(localStorage.getItem("tesoro.power.mine") || "null"); return m && Date.now() - m.t < 12 * 3600 * 1000 ? m.s : ""; } catch (e) { return ""; }
  }
  function neighborsBack(r) {
    return r && r.on ? " " + r.on + (r.on === 1 ? " neighbor says theirs is" : " neighbors say theirs is") + " back." : "";
  }
  // A fire this far contained stops raising alerts (same number as fire.html and
  // scripts/alert-watch.mjs; scripts/fire-status.test.mjs checks they match).
  var WELL_CONTAINED = 75;
  // Feed strings (alert names, Cal OES notes) end up in innerHTML — escape them.
  // "Sat 5 AM", or just "5 PM" today — for SCE's times.
  function whenT(ms) {
    var d = new Date(ms); if (isNaN(d)) return "";
    var o = { hour: "numeric" }; if (d.getMinutes()) o.minute = "2-digit";
    if (d.toDateString() !== new Date().toDateString()) o.weekday = "short";
    return d.toLocaleString([], o);
  }
  function escT(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  // Cal OES NOTES sometimes carries a whole public alert ("LEAVE NOW. Your
  // safety is in danger…") — never echo that inside OUR banner. Keep short
  // notes as-is, extract just the fire name from long ones, else drop it.
  // A storm warning for an old burn area names the fire that burned there, and
  // "(Pointe Fire)" on its own read like a fire burning in the rain (2026-12-01,
  // seventeen of them in one night). Those say what the warning is for instead.
  // The same function, word for word in its results, is in fire.html.
  var MUD_NOTE = /\b(?:mud|debris)\s*(?:flow|slide)|\bmud or debris\b|\bburn scar\b/i;
  function briefNote(s) {
    s = String(s == null ? "" : s).trim();
    var m = s.match(/([A-Z][A-Za-z']+(?:\s+[A-Z][A-Za-z']+){0,3}\s+(?:Brush\s+)?Fire)\b/);
    var fire = m ? m[1] : "";
    if (!fire) {
      // The Sheriff's notes often shout the name: "CANYON FIRE burn scar area".
      var up = s.match(/\b([A-Z][A-Z']+(?:\s+[A-Z][A-Z']+){0,2})\s+FIRE\b/);
      if (up) fire = up[1].toLowerCase().replace(/\b[a-z]/g, function (c) { return c.toUpperCase(); }) + " Fire";
    }
    if (MUD_NOTE.test(s)) return "mud and debris flows" + (fire ? ", " + fire + " burn area" : "");
    if (s.length <= 48) return s;
    return fire;
  }
  var stripEl = null;

  async function computeStatus() {
    var L = loc(), lvl = 0, text = "", ask = false;
    var okAir = false, okAlerts = false, okFires = false, okEvac = false;
    var airAqi = null;
    // The checks race each other, so choose what to SAY by priority rather than by
    // whichever request happened to land last: an evacuation outranks a fire, and
    // a fire outranks the air it is busy smoking up.
    var said = -1;
    function say(prio, level, msg) { lvl = Math.max(lvl, level); if (prio > said) { said = prio; text = msg; } }
    // Every active NWS alert, not just the headline one — a Red Flag or Extreme
    // Heat Warning shouldn't vanish because a fire outranked it for the one line.
    var activeAlerts = [];
    // Rain is the best fire-weather news there is, and the strip had no way to
    // know it was happening. Informational only — it never changes the level.
    var rain = null;
    // A feed that hangs must fail like one that errors — otherwise a single stalled
    // upstream freezes this whole strip (CAL FIRE's API did exactly that, 2026-09-18).
    function withTimeout(p, ms) {
      return Promise.race([p, new Promise(function (_, rej) { setTimeout(function () { rej(new Error("timeout")); }, ms); })]);
    }
    var jobs = [
      // Our own power: SCE's status for our circuit (via /api/power, edge-cached 30
      // seconds). Same tiers as fire.html: off 72, expected or restoring 71, on SCE's
      // list 62; a repair outage near our streets 64. A failed read says nothing.
      fetch("/api/power" + powerBust).then(function (r) { return r.json(); }).then(function (p) {
        if (!p || !p.ok) return;
        powerSig = powerSigOf(p);
        var o = p.ours, rep = p.reports || {}, back = o && o.ert ? " SCE's estimate: back by " + whenT(o.ert) + "." : "";
        // Neighbors can check in while SCE has our circuit off, expected off, or coming back.
        ask = !!(o && /^(off|restoring|expected)$/.test(o.stage));
        // Enough neighbors say their power is back: say so, ahead of SCE's map.
        if (o && /^(off|restoring)$/.test(o.stage) && rep.verdict === "back") say(71, 1, "💡 Power is back for most of us: " + rep.on +
          " neighbors say theirs is on. SCE's map still says " + (o.stage === "off" ? "shut off" : "restoring") + ".");
        else if (o && o.stage === "off") say(72, 1, "⚡ Our power is off — SCE safety shutoff" + (o.wholeNeighborhood ? "" : " for part of the neighborhood") + "." + back + neighborsBack(rep));
        // SCE marks a circuit "restoring" while crews bring streets back one by one,
        // and its map often lags homes that already have power.
        else if (o && o.stage === "restoring") say(71, 1, "⚡ SCE is restoring our power. If yours is already back, SCE's map just hasn't caught up" +
          (o.ert ? "; its estimate for everyone is " + whenT(o.ert) + "." : ".") + neighborsBack(rep));
        else if (o && o.stage === "expected") say(71, 1, "⚡ SCE expects to shut off our power soon — charge phones and batteries now.");
        else if (o && o.stage === "watch") say(62, 1, "⚡ SCE may shut off our power" + (o.windowEnd ? " until " + whenT(o.windowEnd) : "") + ".");
        else if (p.outages && p.outages.length) {
          var x = p.outages[0];
          say(64, 1, "⚡ SCE reports a power outage ~" + (x.dist < 1 ? "under a mile" : x.dist + " mi") + " " + escT(x.dir) + " of our streets" +
            (x.customers ? " (" + Number(x.customers).toLocaleString() + " customers)" : "") + (x.ert ? " — estimate: back by " + whenT(x.ert) : "") + ".");
        }
      }).catch(function () {}),
      fetch("/api/tempest").then(function (r) { return r.json(); }).then(function (t) {
        if (t && t.ok && t.station && t.station.rainingNow) rain = t.station;
      }).catch(function () {}),
      Promise.all([
        // Backyard PurpleAir first (most relevant), then EPA AirNow, then model.
        fetch("/api/purpleair").then(function (r) { return r.json(); }).catch(function () { return null; }),
        fetch("https://air-quality-api.open-meteo.com/v1/air-quality?latitude=" + L.lat + "&longitude=" + L.lon + "&current=us_aqi&timezone=America%2FLos_Angeles").then(function (r) { return r.json(); }).catch(function () { return null; }),
        fetch("https://services.arcgis.com/cJ9YHowT8TU7DUyn/arcgis/rest/services/Air%20Now%20Current%20Monitor%20Data%20Public/FeatureServer/0/query?where=" + encodeURIComponent("OZONEPM_AQI IS NOT NULL") + "&geometry=" + (L.lon - 0.35) + "," + (L.lat - 0.30) + "," + (L.lon + 0.35) + "," + (L.lat + 0.30) + "&geometryType=esriGeometryEnvelope&inSR=4326&spatialRel=esriSpatialRelIntersects&outFields=OZONEPM_AQI,ValidTime&returnGeometry=true&outSR=4326&f=json").then(function (r) { return r.json(); }).catch(function () { return null; })
      ]).then(function (res) {
        var pa = res[0], a = res[1], an = res[2], aqi = null;
        if (pa && pa.ok && pa.primary && pa.primary.aqi != null) aqi = pa.primary.aqi;
        if (aqi == null && an && an.features) {
          var best = null, bestD = 99;
          for (var i = 0; i < an.features.length; i++) {
            var f = an.features[i], at = f.attributes || {}, g = f.geometry || {};
            if (at.OZONEPM_AQI == null || at.ValidTime == null || Date.now() - at.ValidTime > 2.5 * 3600 * 1000) continue;
            var d = haversine(L.lat, L.lon, g.y, g.x);
            if (d <= 15 && d < bestD) { bestD = d; best = at.OZONEPM_AQI; }
          }
          if (best != null) aqi = best;
        }
        if (aqi == null) aqi = a && a.current ? a.current.us_aqi : null;
        if (aqi == null) return; okAir = true; airAqi = aqi;
        // /weather shows the AQI card right below, so the strip used to skip air
        // entirely there — which left it GREEN at AQI 180. The level (colour)
        // has to follow the air everywhere; only the all-clear wording stays short.
        var age = (pa && pa.ok && pa.primary && pa.primary.ageSec >= 600) ? " · reading " + Math.round(pa.primary.ageSec / 60) + " min old" : "";
        if (aqi > 150) { say(80, 2, "Air is unhealthy (AQI " + Math.round(aqi) + ")" + age + " — limit time outside."); }
        else if (aqi > 100) { say(40, 1, "Air unhealthy for sensitive groups (AQI " + Math.round(aqi) + ")" + age + "."); }
      }).catch(function () {}),
      fetch("https://api.weather.gov/alerts/active?point=" + L.lat + "," + L.lon, { headers: { Accept: "application/geo+json" } }).then(function (r) { return r.json(); }).then(function (al) {
        if (!al || !al.features) return; okAlerts = true;
        var feats = al.features.map(function (f) {
          var p = f.properties || {}, par = p.parameters || {};
          return { ev: p.event ? escT(p.event) : "", until: p.ends || p.expires || null,
            // Flash floods — see the flood block below and overall() in fire.html.
            threat: String((par.flashFloodDamageThreat || [])[0] || "").toUpperCase(),
            past: String(p.urgency || "").toLowerCase() === "past" };
        }).filter(function (x) { return x.ev; });
        var evs = feats.map(function (x) { return x.ev; });
        activeAlerts = evs.filter(function (e, i) { return evs.indexOf(e) === i; });
        // "until 7 PM" is the next thing a neighbor wants to know. NWS `ends` is
        // when the event ends; `expires` is only when the bulletin lapses.
        var fmtUntil = function (iso) {
          if (!iso) return "";
          var d = new Date(iso); if (isNaN(d)) return "";
          var o = { hour: "numeric" }; if (d.getMinutes()) o.minute = "2-digit";
          if (d.toDateString() !== new Date().toDateString()) o.weekday = "short";
          return " until " + d.toLocaleString([], o);
        };
        var until = function (name) {
          var f = null; for (var i = 0; i < feats.length; i++) { if (feats[i].ev === name) { f = feats[i]; break; } }
          return f ? fmtUntil(f.until) : "";
        };
        // Flash floods get their own line and tier (2026-09-30, ahead of a very strong
        // El Niño). NWS keeps the event name "Flash Flood Warning" and flags the
        // dangerous ones in a damage-threat tag: CONSIDERABLE, or CATASTROPHIC for a
        // Flash Flood Emergency. Both set off Wireless Emergency Alerts, so both go
        // red; a plain warning is amber. Keep in step with overall() in fire.html.
        var ffwRank = function (t) { return t === "CATASTROPHIC" ? 2 : t === "CONSIDERABLE" ? 1 : 0; };
        var ffw = null;
        for (var k = 0; k < feats.length; k++) {
          if (!/flash flood warning/i.test(feats[k].ev) || feats[k].past) continue;
          if (!ffw || ffwRank(feats[k].threat) > ffwRank(ffw.threat)) ffw = feats[k];
        }
        if (ffw) {
          if (ffw.threat === "CATASTROPHIC") { say(85, 2, "Flash Flood Emergency" + fmtUntil(ffw.until) + " — life-threatening flooding. Stay off the roads, and move to higher ground if water is rising near you."); }
          else if (ffw.threat === "CONSIDERABLE") { say(82, 2, "Flash Flood Warning" + fmtUntil(ffw.until) + " — dangerous flooding. Stay off the roads and out of moving water."); }
          else { say(65, 1, "Flash Flood Warning" + fmtUntil(ffw.until) + " — never drive or walk into moving water, and stay off canyon roads."); }
        }
        var rest = evs.filter(function (e) { return !/flash flood warning/i.test(e); });
        var red = rest.find(function (e) { return /red flag|fire weather/i.test(e); });
        var heat = rest.find(function (e) { return /heat/i.test(e); });
        var warn = rest.find(function (e) { return /warning/i.test(e) && !/heat/i.test(e); });
        if (red) { say(60, 1, red + until(red) + " — elevated fire danger."); }
        else if (heat) { say(30, 1, heat + until(heat) + " — hydrate and plan around the heat."); }
        else if (warn) { say(20, 1, warn + " in effect" + until(warn) + "."); }
        // Anything else active (Air Quality Alert, Dense Smoke Advisory, …) still
        // counts — otherwise the strip claims "no active alerts" while one is up.
        else if (rest.length) { say(15, 1, rest[0] + " in effect" + until(rest[0]) + "."); }
      }).catch(function () {}),
      Promise.all([
        fetch("https://services3.arcgis.com/T4QMspbfLg3qTGWY/arcgis/rest/services/WFIGS_Incident_Locations_Current/FeatureServer/0/query?where=" + encodeURIComponent("IncidentTypeCategory='WF' AND FireOutDateTime IS NULL AND (PercentContained < 100 OR PercentContained IS NULL)") + "&outFields=IncidentName,IncidentSize,PercentContained,ModifiedOnDateTime_dt&geometry=" + (L.lon - 1.3) + "," + (L.lat - 1) + "," + (L.lon + 1.3) + "," + (L.lat + 1) + "&geometryType=esriGeometryEnvelope&inSR=4326&spatialRel=esriSpatialRelIntersects&returnGeometry=true&outSR=4326&f=geojson").then(function (r) { return r.json(); }),
        // This strip only speaks up at 50+ acres, and the federal feed leaves local
        // fires unsized — so without CAL FIRE the hero silently missed a 58-acre
        // fire five miles away. See /api/calfire.
        withTimeout(fetch("/api/calfire").then(function (r) { return r.json(); }), 5000).catch(function () { return null; })
      ]).then(function (res) {
        var f = res[0], cal = (res[1] && res[1].fires) || [];
        if (!f || !f.features) return; okFires = true;
        function nrm(s) { return String(s || "").toUpperCase().replace(/\bFIRE\b/g, " ").replace(/[^A-Z0-9]/g, ""); }
        var fires = f.features.filter(function (ft) { return ft.geometry && ft.geometry.coordinates; }).map(function (ft) {
          var c = ft.geometry.coordinates, p = ft.properties || {};
          var acres = p.IncidentSize, mod = p.ModifiedOnDateTime_dt, contain = p.PercentContained, calDist = null;
          for (var i = 0; i < cal.length; i++) {
            var cf = cal[i];
            if (cf.acres == null || nrm(cf.name) !== nrm(p.IncidentName)) continue;
            if (cf.lat == null || cf.lon == null) continue;
            var cd = haversine(c[1], c[0], cf.lat, cf.lon);
            if (cd > 15) continue;  // same name, but ours?
            calDist = cd;
            var cu = cf.updated ? Date.parse(cf.updated) : NaN;
            var calFresher = !isNaN(cu) && (mod == null || cu >= mod);
            // CAL FIRE wins on gaps and when it's fresher: the federal feed often
            // freezes a local fire at its dispatch-time 0.1 acres and walks away,
            // which would keep it under this strip's 50-acre bar forever.
            if (acres == null || acres === 0 || calFresher) acres = cf.acres;
            if (cf.contained != null && (contain == null || calFresher)) contain = cf.contained;
            if (!isNaN(cu) && (mod == null || cu > mod)) mod = cu;
            break;
          }
          return { name: p.IncidentName, acres: acres || 0, contain: contain, mod: mod, calDist: calDist, lat: c[1], lon: c[0], d: haversine(L.lat, L.lon, c[1], c[0]) };
        });
        // IRWIN can carry one fire as two records miles apart — same name within
        // 10 mi is one fire; keep the sized record, then the fresher (the SAME
        // rule as the fire page and the watcher, so all three agree on distance).
        var kept = [];
        for (var k2 = 0; k2 < fires.length; k2++) {
          var c2 = fires[k2], hit = -1;
          for (var j2 = 0; j2 < kept.length; j2++) {
            if (nrm(kept[j2].name) === nrm(c2.name) && haversine(kept[j2].lat, kept[j2].lon, c2.lat, c2.lon) < 10) { hit = j2; break; }
          }
          if (hit < 0) { kept.push(c2); continue; }
          // score → nearest to CAL FIRE's authoritative point → freshest
          // (enrichment gives both dupes the same timestamp, so mod alone ties)
          var sA = kept[hit].acres > 0 ? 1 : 0, sB = c2.acres > 0 ? 1 : 0;
          var dA = kept[hit].calDist == null ? 1e9 : kept[hit].calDist, dB = c2.calDist == null ? 1e9 : c2.calDist;
          if (sB > sA || (sB === sA && dB < dA) || (sB === sA && dB === dA && (c2.mod || 0) > (kept[hit].mod || 0))) kept[hit] = c2;
        }
        fires = kept.filter(function (x) {
          // Sizable, still being reported on (a record nobody has touched in two
          // days is a fire that's out but never got flagged out), and not yet
          // well contained.
          return x.acres >= 50 && (x.mod == null || (Date.now() - x.mod) < 48 * 3600 * 1000) &&
            !(x.contain != null && Number(x.contain) >= WELL_CONTAINED);
        }).sort(function (a, b) { return a.d - b.d; });
        if (fires[0] && fires[0].d <= 15) {
          // Incident names come from WFIGS — escape before they hit innerHTML.
          var nm = escT(String(fires[0].name || "").toLowerCase().replace(/\b[a-z]/g, function (m) { return m.toUpperCase(); }));
          // Tone matches distance: close = stay aware; farther = calm awareness.
          // (Distances are straight-line, which reads shorter than driving miles.)
          if (fires[0].d <= 8) say(70, 1, nm + " Fire ~" + fires[0].d.toFixed(0) + " mi away — stay aware.");
          else say(70, 1, nm + " Fire burning ~" + fires[0].d.toFixed(0) + " mi out — no action needed for us, keeping watch.");
        }
      }).catch(function () {}),
      fetch("https://services.arcgis.com/BLN4oKB0N1YSgvY8/arcgis/rest/services/CA_EVACUATIONS_CalOESHosted_view/FeatureServer/0/query?where=1%3D1&geometry=" + (L.lon - 0.35) + "," + (L.lat - 0.35) + "," + (L.lon + 0.35) + "," + (L.lat + 0.35) + "&geometryType=esriGeometryEnvelope&inSR=4326&spatialRel=esriSpatialRelIntersects&outFields=STATUS,NOTES&returnGeometry=true&outSR=4326&f=json").then(function (r) { return r.json(); }).then(function (ev) {
        if (!ev || ev.error || !ev.features) return; okEvac = true;
        // "Our zone" means our streets (or loc()) are INSIDE the polygon — see
        // coversUs(). A zone merely inside the search box gets distance-and-
        // direction wording instead (a warning 13 mi away in another county is
        // context, not "your area").
        var COMPASS = ["N","NNE","NE","ENE","E","ESE","SE","SSE","S","SSW","SW","WSW","W","WNW","NW","NNW"];
        var zones = [];
        for (var i = 0; i < ev.features.length; i++) {
          var f = ev.features[i], a = f.attributes || {}, rings = (f.geometry && f.geometry.rings) || [];
          var st = String(a.STATUS || "");
          // Cal OES also publishes "Shelter in Place" — dropping it read as all-clear.
          var isOrder = /order/i.test(st), isShelter = /shelter/i.test(st), isWarn = /warning/i.test(st);
          if ((!isOrder && !isWarn && !isShelter) || !rings.length) continue;
          var cx = 0, cy = 0, n = 0;
          for (var r2 = 0; r2 < rings.length; r2++) for (var p = 0; p < rings[r2].length; p++) { cx += rings[r2][p][0]; cy += rings[r2][p][1]; n++; }
          cx /= n; cy /= n;
          var yb = Math.sin((cx - L.lon) * Math.PI / 180) * Math.cos(cy * Math.PI / 180);
          var xb = Math.cos(L.lat * Math.PI / 180) * Math.sin(cy * Math.PI / 180) - Math.sin(L.lat * Math.PI / 180) * Math.cos(cy * Math.PI / 180) * Math.cos((cx - L.lon) * Math.PI / 180);
          zones.push({
            order: isOrder,
            shelter: isShelter && !isOrder,
            covers: coversUs(rings),
            dist: haversine(L.lat, L.lon, cy, cx),
            dir: COMPASS[Math.round(((Math.atan2(yb, xb) * 180 / Math.PI + 360) % 360) / 22.5) % 16],
            notes: escT(briefNote(a.NOTES))
          });
        }
        zones.sort(function (a, b) { return a.dist - b.dist; });
        var covOrder = null, covShelter = null, covWarn = null, nearOrder = null, nearShelter = null, nearWarn = null;
        // A zone we're INSIDE always counts. A zone we're merely NEAR only makes
        // the headline within a real-awareness radius — an order 28 mi across the
        // valley is map context, not a banner for our street.
        for (var k = 0; k < zones.length; k++) {
          var z = zones[k];
          if (z.order) { if (z.covers && !covOrder) covOrder = z; if (!nearOrder && z.dist <= 15) nearOrder = z; }
          else if (z.shelter) { if (z.covers && !covShelter) covShelter = z; if (!nearShelter && z.dist <= 10) nearShelter = z; }
          else { if (z.covers && !covWarn) covWarn = z; if (!nearWarn && z.dist <= 10) nearWarn = z; }
        }
        if (covOrder) { say(100, 2, "EVACUATION ORDER for our zone — leave now."); }
        else if (covShelter) { say(95, 2, "SHELTER IN PLACE for our zone" + (covShelter.notes ? " (" + covShelter.notes + ")" : "") + " — stay inside, doors and windows closed."); }
        else if (covWarn) { say(90, 1, "Evacuation WARNING includes our zone" + (covWarn.notes ? " (" + covWarn.notes + ")" : "") + " — be packed and ready; those needing extra time should leave now."); }
        else if (nearOrder) { say(50, 1, "Evacuation ORDER ~" + Math.round(nearOrder.dist) + " mi to our " + nearOrder.dir + (nearOrder.notes ? " (" + nearOrder.notes + ")" : "") + " — not our zone; stay aware."); }
        else if (nearShelter) { say(50, 1, "Shelter-in-place ~" + Math.round(nearShelter.dist) + " mi " + nearShelter.dir + " of us" + (nearShelter.notes ? " (" + nearShelter.notes + ")" : "") + " — not our zone."); }
        else if (nearWarn) { say(50, 1, "Evacuation warning ~" + Math.round(nearWarn.dist) + " mi " + nearWarn.dir + " of us" + (nearWarn.notes ? " (" + nearWarn.notes + ")" : "") + " — not our zone."); }
      }).catch(function () {})
    ];
    // 12 s per check, then it counts as not-loaded ("some feeds unavailable").
    await Promise.allSettled(jobs.map(function (j) { return withTimeout(j, 12000); }));

    var okCount = [okAir, okAlerts, okFires, okEvac].filter(Boolean).length;
    if (lvl === 0) {
      if (okCount === 4) {
        var wet = rain ? (rain.rainLastHourIn != null && rain.rainLastHourIn >= 0.1 ? "it's raining steadily" : "it's raining") : "";
        text = isWeather
          ? "No active alerts." + (wet ? " " + wet.charAt(0).toUpperCase() + wet.slice(1) + "." : "")
          // "Good" is EPA's word for AQI 0–50; 51–100 is Moderate, and saying "good" there overstates it.
          : "All clear — " + (wet ? wet + ", " : "") + "air is " + (airAqi != null && airAqi > 50 ? "moderate" : "good") + " and no active alerts.";
      }
      else if (okCount === 0) return { level: "neutral", text: "Live status unavailable right now — open the dashboard for details.", alerts: [], ask: ask };
      else return { level: "neutral", text: "No alerts in the live checks that loaded (" + okCount + "/4) — see the dashboard.", alerts: activeAlerts, ask: ask };
    }
    return { level: lvl >= 2 ? "danger" : lvl >= 1 ? "caution" : "ok", text: text, alerts: activeAlerts, ask: ask };
  }

  function render(st) {
    if (isFire) return; // fire page shows the full hero itself
    if (isHome) {
      var hero = document.getElementById("th-hero");
      if (!hero) return;
      hero.className = "hub-hero " + st.level;
      // Every active alert gets its own chip, so an Extreme Heat Warning or a Red
      // Flag stays visible even when a fire owns the one-line headline.
      var chips = (st.alerts || []).map(function (a) {
        var ico = /heat/i.test(a) ? "🌡️" : /red flag|fire/i.test(a) ? "🚩" : /wind/i.test(a) ? "💨" : "⚠️";
        return '<span class="halert">' + ico + " " + a + "</span>";
      }).join("");
      hero.innerHTML =
        '<div class="eyebrow">Right now in Tesoro Highlands</div>' +
        '<div class="htext">' + st.text + "</div>" +
        (chips ? '<div class="halerts">' + chips + "</div>" : "") +
        (st.ask ? (function (m) {
          return '<div class="pwask" role="group" aria-label="Is your power back?"><span>' + (m ? "Thanks for checking in. Changed?" : "Is your power back?") + "</span>" +
            '<button type="button" data-pw="on" aria-pressed="' + (m === "on") + '">💡 Yes, it&#39;s back</button>' +
            '<button type="button" data-pw="off" aria-pressed="' + (m === "off") + '">🕯️ Still out</button></div>';
        })(myPower()) : "") +
        '<a class="hlink" href="/fire">Open the full fire &amp; emergency dashboard &rarr;</a>';
    } else {
      paintStrip(st.level, st.text);
    }
  }
  function paintStrip(level, text) {
    if (!stripEl) {
      stripEl = document.createElement("a");
      stripEl.href = "/fire";
      stripEl.setAttribute("aria-live", "polite");
      // Keep the emergency strip inside <main> so "Skip to content" does not
      // jump past the line that may say "EVACUATION ORDER for our zone".
      var main = document.getElementById("main");
      if (main) main.insertBefore(stripEl, main.firstChild);
      else nav.parentNode.insertBefore(stripEl, nav.nextSibling);
    }
    stripEl.className = "thstrip " + level;
    stripEl.innerHTML = '<span class="dot"></span><span class="txt">' + text + '</span><span class="arrow">Fire &amp; Emergency &rarr;</span>';
  }

  var statusShown = false;
  function refreshStatus() {
    computeStatus().then(function (st) {
      try { sessionStorage.setItem(CACHE_KEY, JSON.stringify({ ts: Date.now(), st: st })); } catch (e) {}
      render(st); statusShown = true;
    }).catch(function () {
      // Never leave "Checking…" up forever; never imply all clear either.
      if (!statusShown) render({ level: "neutral", text: "Couldn't check conditions just now.", alerts: [], ask: false });
    });
  }
  // A check-in from the home page: anonymous, one per device; the strip re-reads
  // right away (skipping the edge cache) so the tally includes it.
  if (isHome) document.addEventListener("click", function (ev) {
    var b = ev.target.closest && ev.target.closest(".pwask button[data-pw]");
    if (!b) return;
    var state = b.getAttribute("data-pw");
    b.disabled = true;
    fetch("/api/power", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ state: state, token: powerToken() }) })
      .then(function (r) { return r.json(); }).then(function (j) {
        if (!j || !j.ok) throw new Error("no");
        try { localStorage.setItem("tesoro.power.mine", JSON.stringify({ s: state, t: Date.now() })); } catch (e) {}
        powerBust = "?r=" + Date.now(); refreshStatus(); powerBust = "";
      }).catch(function () { b.disabled = false; b.textContent = "Couldn't send, tap to retry"; });
  });
  if (!isFire) {
    var painted = false;
    try {
      var c = JSON.parse(sessionStorage.getItem(CACHE_KEY));
      if (c && c.st && Date.now() - c.ts < 5 * 60 * 1000) { render(c.st); painted = statusShown = true; }
    } catch (e) {}
    // First visit: hold the strip's place now, so the page doesn't jump down
    // when the live status arrives a second or two later.
    if (!painted && !isHome) paintStrip("neutral", "Checking fire, air and power for our streets…");
    refreshStatus();
    // Keep an open page current: a shutoff can start or end while it sits there.
    setInterval(function () { if (document.visibilityState === "visible") refreshStatus(); }, 4 * 60 * 1000);
    function checkPower() {
      fetch("/api/power").then(function (r) { return r.json(); }).then(function (p) {
        var s = powerSigOf(p);
        if (powerSig !== null && s !== "unknown" && s !== powerSig) refreshStatus();
      }).catch(function () {});
    }
    setInterval(function () { if (document.visibilityState === "visible") checkPower(); }, 60 * 1000);
    // Phones pause background tabs — recheck when the tab comes back if the
    // cached status is older than 5 minutes, so the strip can't silently age.
    document.addEventListener("visibilitychange", function () {
      if (document.visibilityState !== "visible") return;
      try {
        var c2 = JSON.parse(sessionStorage.getItem(CACHE_KEY));
        if (c2 && Date.now() - c2.ts < 5 * 60 * 1000) { checkPower(); return; }
      } catch (e) {}
      refreshStatus();
    });
  }
})();
