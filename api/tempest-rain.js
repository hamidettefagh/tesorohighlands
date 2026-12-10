// WeatherFlow / Tempest rain proxy: how much rain the backyard station has measured.
//
// Two upstream reads, both server-side (the token has no CORS for browsers):
//   /observations/station/{id}  the live reading: today so far, the last hour, raining now
//   /stats/station/{id}         one row for every local day since the station was set up
// Re-served trimmed to rain numbers in inches. No station name, id or coordinates.
//
// Besides today, the last 14 days and the season total, the answer lists the season's rain
// spell by spell: each run of days in a row with measurable rain, with its dates and total.
//
// Shapes were checked against the live station on 2026-12-01 (a preview build, not guessed):
//   - Both endpoints answer in millimetres whatever units the query asks for.
//   - stats_day rows hold 34 values: [0] local date "YYYY-MM-DD", [26] one-minute records
//     that day (1,440 when complete), [28] rain in mm, [29] the same day after WeatherFlow's
//     Rain Check, [30] and [31] minutes of rain before and after it.
//   - /observations/device (the other way to get history) is no good for totals: over more
//     than a day it returns samples, not sums, and read 0.84 mm for a 1.33 mm day.
//
// Rain Check: the station senses rain by the tap of drops on its lid, which is less exact than
// a bucket gauge. WeatherFlow corrects each day against radar and nearby gauges and publishes
// the result as the "final" value. That is the number the owner sees in the app, so it is the
// one used here whenever it exists.

const MM_PER_IN = 25.4;
const PAST_DAYS = 14;
const MAX_AGE_SEC = 30 * 60;
const TZ = "America/Los_Angeles";
// A day with more rain than this is a misread column, not weather: the wettest day on record
// for Los Angeles County is about 26 inches (660 mm), in the San Gabriel Mountains.
const MAX_DAY_MM = 700;

function softFail(res, reason) {
  res.status(200).json({
    generatedAt: new Date().toISOString(),
    source: "Tempest",
    ok: false,
    today: null,
    days: null,
    season: null,
    spells: null,
    lastRain: null,
    error: reason
  });
}

function num(v) {
  if (v == null || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

// Hundredths of an inch, the precision rain is reported in.
function mmToIn(mm) {
  return mm == null ? null : Math.round((mm / MM_PER_IN) * 100) / 100;
}

function laDate(ms) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(ms));
}

function addDays(ymd, n) {
  const p = ymd.split("-").map(Number);
  return new Date(Date.UTC(p[0], p[1] - 1, p[2] + n)).toISOString().slice(0, 10);
}

// California counts rain by the water year, October 1 through September 30.
function seasonStart(today) {
  const p = today.split("-").map(Number);
  return (p[1] >= 10 ? p[0] : p[0] - 1) + "-10-01";
}

// Latest observation as a plain object. Same shapes api/tempest.js accepts.
function pickObs(raw) {
  if (!raw || typeof raw !== "object") return null;
  if (Array.isArray(raw.obs) && raw.obs.length) {
    const first = raw.obs[0];
    if (first && typeof first === "object" && !Array.isArray(first)) return first;
    if (Array.isArray(first) && Array.isArray(raw.ob_fields)) {
      const obj = {};
      raw.ob_fields.forEach((key, i) => { obj[key] = first[i]; });
      return obj;
    }
  }
  return null;
}

// The live reading: null when missing or older than half an hour.
function mapLive(raw, nowMs) {
  const obs = pickObs(raw);
  if (!obs) return null;
  const obsTime = num(obs.timestamp);
  if (obsTime == null) return null;
  const ageSec = Math.max(0, Math.floor(nowMs / 1000) - obsTime);
  if (ageSec > MAX_AGE_SEC) return null;
  // Inches only when the response itself says so (see unitsOf in api/tempest.js);
  // `station_units` is the owner's display preference and does not describe these numbers.
  const unit = String((raw.units && (raw.units.units_precip || raw.units.precip)) || "").toLowerCase();
  const toMm = (v) => (v == null ? null : unit === "in" ? v * MM_PER_IN : v);
  const fin = toMm(num(obs.precip_accum_local_day_final));
  const rawMm = toMm(num(obs.precip_accum_local_day));
  const dayMm = fin != null ? fin : rawMm;
  if (dayMm == null || dayMm < 0 || dayMm > MAX_DAY_MM) return null;
  const hourMm = toMm(num(obs.precip_accum_last_1hr));
  const minuteMm = toMm(num(obs.precip));
  const minutes = num(obs.precip_minutes_local_day);
  return {
    mm: dayMm,
    lastHourIn: hourMm != null && hourMm >= 0 ? mmToIn(hourMm) : null,
    minutes: minutes != null ? Math.floor(minutes) : null,
    // Rain in the last minute. "It rained in the last hour" is a different fact, and the
    // page words the two differently.
    rainingNow: minuteMm != null && minuteMm > 0,
    obsTime: obsTime,
    ageSec: ageSec
  };
}

// Daily history as a map of local date -> { mm, min, records }. Null when the answer does
// not look like the layout documented at the top of this file.
function mapStats(raw) {
  const rows = raw && Array.isArray(raw.stats_day) ? raw.stats_day : null;
  if (!rows || !rows.length) return null;
  const by = new Map();
  for (const r of rows) {
    if (!Array.isArray(r) || r.length < 32 || typeof r[0] !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(r[0])) return null;
    const fin = num(r[29]);
    const rawMm = num(r[28]);
    const mm = fin != null ? fin : rawMm;
    if (mm == null) continue; // a day with no rain reading stays unknown, never zero
    const minFin = num(r[31]);
    const min = minFin != null ? minFin : num(r[30]);
    // Rain is never negative, never 700 mm in a day, and minutes fit in a day. Anything
    // else means the columns moved, and a wrong column must not be printed as rain.
    if (mm < 0 || mm > MAX_DAY_MM || (min != null && (min < 0 || min > 1440))) return null;
    by.set(r[0], { mm: mm, min: min != null ? Math.floor(min) : null, records: num(r[26]) });
  }
  if (!by.size) return null;
  const first = typeof raw.first_ob_day_local === "string" && /^\d{4}-\d{2}-\d{2}$/.test(raw.first_ob_day_local) ? raw.first_ob_day_local : null;
  return { by: by, first: first };
}

function mapRain(obsRaw, statsRaw, nowMs) {
  const now = nowMs == null ? Date.now() : nowMs;
  const generatedAt = new Date(now).toISOString();
  const todayYmd = laDate(now);
  const live = mapLive(obsRaw, now);
  const stats = mapStats(statsRaw);

  if (!live && !stats) {
    return { generatedAt, source: "Tempest", ok: false, today: null, days: null, season: null, spells: null, lastRain: null, error: "no rain data" };
  }

  // Today: the live reading when there is one. The history's own row for today runs a few
  // minutes behind, so it only stands in when the live reading is missing.
  let today = null;
  if (live) {
    today = { date: todayYmd, in: mmToIn(live.mm), lastHourIn: live.lastHourIn, minutes: live.minutes, rainingNow: live.rainingNow, obsTime: live.obsTime, ageSec: live.ageSec };
  } else if (stats.by.has(todayYmd)) {
    const t = stats.by.get(todayYmd);
    today = { date: todayYmd, in: mmToIn(t.mm), lastHourIn: null, minutes: t.min, rainingNow: null, obsTime: null, ageSec: null };
  }

  let days = null, season = null, spells = null, lastRain = null;
  if (stats) {
    days = [];
    for (let i = PAST_DAYS; i >= 1; i--) {
      const date = addDays(todayYmd, -i);
      const row = stats.by.get(date);
      const d = { date: date, in: row ? mmToIn(row.mm) : null };
      if (row && row.min != null) d.min = row.min;
      // The station was offline for a good part of that day, so rain may have been missed.
      if (row && row.records != null && row.records < 1000) d.partial = true;
      days.push(d);
    }

    const start = seasonStart(todayYmd);
    const from = stats.first && stats.first > start ? stats.first : start;
    let mm = 0, rainDays = 0;
    for (const [date, row] of stats.by) {
      if (date < from || date >= todayYmd) continue;
      mm += row.mm;
      if (mmToIn(row.mm) >= 0.01) rainDays++;
    }
    const todayMm = live ? live.mm : stats.by.has(todayYmd) ? stats.by.get(todayYmd).mm : 0;
    mm += todayMm;
    if (mmToIn(todayMm) >= 0.01) rainDays++;
    season = { start: from, in: mmToIn(mm), rainDays: rainDays };
    // The station's history begins after October 1, so this is not the whole season.
    if (from !== start) season.partial = true;

    // The season spell by spell, oldest first: days in a row with measurable rain. A dry day
    // ends a spell, and so does a day with no reading (rain that day is unknown, so the days
    // either side are not joined across it). Today counts with what has fallen so far.
    spells = [];
    let run = null;
    for (let date = from; date <= todayYmd; date = addDays(date, 1)) {
      const row = stats.by.get(date);
      const dayMm = date === todayYmd ? todayMm : row ? row.mm : null;
      if (dayMm != null && mmToIn(dayMm) >= 0.01) {
        if (!run) run = { start: date, end: date, mm: 0, days: 0 };
        run.end = date;
        run.mm += dayMm;
        run.days++;
        // The station was offline for a good part of one of its days, so rain may be missing.
        if (date !== todayYmd && row && row.records != null && row.records < 1000) run.partial = true;
      } else if (run) {
        spells.push(run);
        run = null;
      }
    }
    if (run) spells.push(run);
    spells = spells.map((s) => {
      const o = { start: s.start, end: s.end, in: mmToIn(s.mm), days: s.days };
      if (s.partial) o.partial = true;
      // It reaches today, so the total can still grow.
      if (s.end === todayYmd) o.open = true;
      return o;
    });

    const dates = Array.from(stats.by.keys()).filter((d) => d < todayYmd).sort();
    for (let k = dates.length - 1; k >= 0; k--) {
      const inches = mmToIn(stats.by.get(dates[k]).mm);
      if (inches >= 0.01) { lastRain = { date: dates[k], in: inches }; break; }
    }
  }

  return { generatedAt, source: "Tempest", ok: true, today: today, days: days, season: season, spells: spells, lastRain: lastRain };
}

async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Cache-Control", "public, s-maxage=60, stale-while-revalidate=300");

  if (req.method && req.method !== "GET" && req.method !== "HEAD") {
    softFail(res, "method not allowed");
    return;
  }

  const token = process.env.TEMPEST_TOKEN;
  // Env-only, no default. Same rule as api/tempest.js: the id resolves to a neighbor's yard.
  const stationIdRaw = process.env.TEMPEST_STATION_ID;
  if (!token) { softFail(res, "TEMPEST_TOKEN not configured"); return; }
  if (!stationIdRaw) { softFail(res, "TEMPEST_STATION_ID not configured"); return; }
  const id = encodeURIComponent(String(Number(stationIdRaw) || stationIdRaw));

  // Bearer header, not ?token= (query strings land in upstream logs). A hung upstream must
  // fail like a dead one, and one read failing must not take the other down with it.
  const get = (url) =>
    fetch(url, {
      signal: AbortSignal.timeout(8000),
      headers: { Authorization: "Bearer " + token, Accept: "application/json", "User-Agent": "tesorohighlands.com (neighbor community site)" }
    }).then((r) => {
      if (!r.ok) throw new Error("upstream " + r.status);
      return r.json();
    });

  const base = "https://swd.weatherflow.com/swd/rest";
  const [obs, stats] = await Promise.allSettled([get(base + "/observations/station/" + id), get(base + "/stats/station/" + id)]);
  try {
    const out = mapRain(obs.status === "fulfilled" ? obs.value : null, stats.status === "fulfilled" ? stats.value : null, Date.now());
    if (!out.ok) { softFail(res, "Tempest feed unavailable"); return; }
    res.status(200).json(out);
  } catch (e) {
    softFail(res, "Tempest feed unavailable");
  }
}

module.exports = handler;
module.exports.mapRain = mapRain;
