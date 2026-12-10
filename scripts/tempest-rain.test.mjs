import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { mapRain } = require("../api/tempest-rain.js");

function eq(got, want, what) {
  if (JSON.stringify(got) !== JSON.stringify(want)) throw new Error(what + ": got " + JSON.stringify(got) + ", want " + JSON.stringify(want));
}

// "Now" is 12:57 AM Pacific on Tuesday, December 1, 2026: the first hour of a big storm.
const NOW = Date.parse("2026-12-01T08:57:00Z");

// One stats_day row in the layout the live station returns: 34 values, rain in mm at [28],
// after Rain Check at [29], minutes of rain at [30] and [31], records that day at [26].
function row(date, mm, opts) {
  const o = opts || {};
  const r = [date, 950, 952, 948, 15, 20, 10, 60, 90, 30, 9000, 60000, 0, 0.5, 3, 0, 80, 500, 0, 1.2, 6, 0.02, 250, 15, 0, null,
    o.records == null ? 1440 : o.records, 2.7, mm, o.final === undefined ? mm : o.final, o.min == null ? (mm > 0 ? 30 : 0) : o.min, o.min == null ? (mm > 0 ? 30 : 0) : o.min, mm > 0 ? 1 : 0, 1];
  if (r.length !== 34) throw new Error("fixture row length");
  return r;
}

const stats = {
  type: "station_stats",
  station_id: 5550001,
  first_ob_day_local: "2026-07-27",
  last_ob_day_local: "2026-12-01",
  stats_day: [
    row("2026-07-27", 0.32),          // before the season: never counted
    row("2026-09-30", 10.13),         // the day before the season starts
    row("2026-10-01", 2.54),          // 0.10 in
    row("2026-10-28", 14.26),         // 0.56 in
    row("2026-11-17", 12.7),          // 0.50 in, the first of the 14 past days
    row("2026-11-18", 7.06, { final: 7.62 }), // Rain Check raised it: 0.30 in, not 0.28
    row("2026-11-19", 0),
    // Nov 20 is missing altogether: the station was offline
    row("2026-11-21", 0.1),           // 0.004 in rounds to 0: not a rain day
    row("2026-11-22", 0, { records: 400 }),
    row("2026-11-23", 0), row("2026-11-24", 0), row("2026-11-25", 0), row("2026-11-26", 0),
    row("2026-11-27", 0), row("2026-11-28", 0), row("2026-11-29", 0),
    row("2026-11-30", 1.33387, { min: 37 }),  // 0.05 in
    row("2026-12-01", 4.47727, { min: 52, records: 52 }) // today's row runs behind the live reading
  ]
};

const obs = {
  status: { status_code: 0, status_message: "SUCCESS" },
  station_id: 5550001,
  station_name: "SECRET HOUSE",
  latitude: 34.47,
  longitude: -118.53,
  station_units: { units_precip: "in", units_temp: "f" }, // the owner's display choice: must be ignored
  obs: [{
    timestamp: Math.floor(NOW / 1000) - 41,
    air_temperature: 13.9,
    precip: 0.044141,
    precip_accum_last_1hr: 5.017437,
    precip_accum_local_day: 4.762494,
    precip_accum_local_day_final: 4.762494,
    precip_accum_local_yesterday: 1.333868,
    precip_minutes_local_day: 52
  }]
};

// ---- the full answer
const out = mapRain(obs, stats, NOW);
if (out.ok !== true) throw new Error("ok");
eq(out.today, { date: "2026-12-01", in: 0.19, lastHourIn: 0.2, minutes: 52, rainingNow: true, obsTime: Math.floor(NOW / 1000) - 41, ageSec: 41 }, "today");
if (out.days.length !== 14) throw new Error("14 past days");
eq(out.days[0], { date: "2026-11-17", in: 0.5, min: 30 }, "oldest day");
eq(out.days[1], { date: "2026-11-18", in: 0.3, min: 30 }, "Rain Check value wins");
eq(out.days[3], { date: "2026-11-20", in: null }, "a missing day is unknown, not zero");
eq(out.days[5], { date: "2026-11-22", in: 0, min: 0, partial: true }, "a day the station was mostly offline is marked");
eq(out.days[13], { date: "2026-11-30", in: 0.05, min: 37 }, "yesterday");
// Season: Oct 1 through today. 2.54 + 14.26 + 12.7 + 7.62 + 0.1 + 1.33387 + 4.762494 (live) = 43.316 mm = 1.71 in.
// The 10.13 mm of Sept 30 and the 0.32 mm of July are outside it.
eq(out.season, { start: "2026-10-01", in: 1.71, rainDays: 6 }, "season");
eq(out.lastRain, { date: "2026-11-30", in: 0.05 }, "last rain");
// The season spell by spell, oldest first. Nov 17 and 18 are one spell (12.7 + 7.62 mm = 0.80 in).
// Nov 21's 0.1 mm rounds to zero and is no spell. Nov 30 runs into today (1.33387 mm plus the
// live 4.762494 mm = 0.24 in), so that spell is still open.
eq(out.spells, [
  { start: "2026-10-01", end: "2026-10-01", in: 0.1, days: 1 },
  { start: "2026-10-28", end: "2026-10-28", in: 0.56, days: 1 },
  { start: "2026-11-17", end: "2026-11-18", in: 0.8, days: 2 },
  { start: "2026-11-30", end: "2026-12-01", in: 0.24, days: 2, open: true }
], "spells");
const s = JSON.stringify(out);
if (s.includes("SECRET") || s.includes("5550001") || s.includes("34.47") || s.includes("118.53")) throw new Error("station identity leaked");

// ---- the live reading is stale: today falls back to the history's own row
const staleObs = JSON.parse(JSON.stringify(obs));
staleObs.obs[0].timestamp = Math.floor(NOW / 1000) - 4000;
const stale = mapRain(staleObs, stats, NOW);
eq(stale.today, { date: "2026-12-01", in: 0.18, lastHourIn: null, minutes: 52, rainingNow: null, obsTime: null, ageSec: null }, "stale live reading");
if (stale.days.length !== 14) throw new Error("history kept when live is stale");
eq(stale.spells[3], { start: "2026-11-30", end: "2026-12-01", in: 0.23, days: 2, open: true }, "today's spell from the history row when live is stale");

// ---- history down: the live reading alone still answers
const liveOnly = mapRain(obs, null, NOW);
if (liveOnly.ok !== true || liveOnly.today.in !== 0.19 || liveOnly.days !== null || liveOnly.season !== null || liveOnly.spells !== null) throw new Error("live only");

// ---- both down
const none = mapRain(null, null, NOW);
if (none.ok !== false || none.today !== null || none.spells !== null) throw new Error("nothing");

// ---- a layout change must not be printed as rain
const moved = JSON.parse(JSON.stringify(stats));
moved.stats_day.forEach((r) => { r[29] = 950.2; }); // a pressure where the rain should be
if (mapRain(obs, moved, NOW).days !== null) throw new Error("a pressure column must not be read as rain");
const short = JSON.parse(JSON.stringify(stats));
short.stats_day = short.stats_day.map((r) => r.slice(0, 20));
if (mapRain(obs, short, NOW).days !== null) throw new Error("short rows must be refused");

// ---- inches only when the response itself says inches
const inches = JSON.parse(JSON.stringify(obs));
inches.units = { units_precip: "in" };
inches.obs[0].precip_accum_local_day = 0.19; inches.obs[0].precip_accum_local_day_final = 0.19; inches.obs[0].precip_accum_last_1hr = 0.2;
const inOut = mapRain(inches, null, NOW);
if (inOut.today.in !== 0.19 || inOut.today.lastHourIn !== 0.2) throw new Error("inch units");

// ---- stopped raining: rain in the last hour is not "raining now"
const dry = JSON.parse(JSON.stringify(obs));
dry.obs[0].precip = 0;
if (mapRain(dry, stats, NOW).today.rainingNow !== false) throw new Error("rainingNow follows the last minute");

// ---- the season before October belongs to the year before
const spring = mapRain(null, { first_ob_day_local: "2026-07-27", stats_day: [row("2026-10-05", 25.4), row("2027-03-01", 25.4), row("2027-03-09", 0)] }, Date.parse("2027-03-10T20:00:00Z"));
eq(spring.season, { start: "2026-10-01", in: 2, rainDays: 2 }, "water year spans the new year");
eq(spring.lastRain, { date: "2027-03-01", in: 1 }, "last rain can be older than the 14 days");
if (spring.today !== null) throw new Error("no reading for today when both sources lack it");
eq(spring.spells, [{ start: "2026-10-05", end: "2026-10-05", in: 1, days: 1 }, { start: "2027-03-01", end: "2027-03-01", in: 1, days: 1 }], "spells across the new year, none open on a dry day");

// ---- a station set up after October 1 says so
const young = mapRain(null, { first_ob_day_local: "2026-11-10", stats_day: [row("2026-11-10", 2.54), row("2026-11-30", 0)] }, NOW);
eq(young.season, { start: "2026-11-10", in: 0.1, rainDays: 1, partial: true }, "partial season");
eq(young.spells, [{ start: "2026-11-10", end: "2026-11-10", in: 0.1, days: 1 }], "spells start where the station's history does");

// ---- spells: a dry day or a missing day ends one, a mostly-offline day marks it, and rain
// before October 1 is never joined on
const runs = mapRain(null, { first_ob_day_local: "2026-07-27", stats_day: [
  row("2026-09-30", 25.4),                       // last season: not part of an Oct 1 spell
  row("2026-10-01", 2.54), row("2026-10-02", 2.54, { records: 400 }), row("2026-10-03", 5.08),
  row("2026-10-04", 0),
  row("2026-10-05", 2.54),
  // Oct 6 is missing: the spell must not reach across it
  row("2026-10-07", 2.54),
  row("2026-10-08", 0)
] }, Date.parse("2026-10-09T20:00:00Z"));
eq(runs.spells, [
  { start: "2026-10-01", end: "2026-10-03", in: 0.4, days: 3, partial: true },
  { start: "2026-10-05", end: "2026-10-05", in: 0.1, days: 1 },
  { start: "2026-10-07", end: "2026-10-07", in: 0.1, days: 1 }
], "spell boundaries");
// Every spell's days add up to the season's rain days.
if (runs.spells.reduce((a, x) => a + x.days, 0) !== runs.season.rainDays) throw new Error("spell days must add up to the season's rain days");
if (out.spells.reduce((a, x) => a + x.days, 0) !== out.season.rainDays) throw new Error("spell days must add up to the season's rain days (full answer)");
// A season with no rain yet has an empty list, not a missing one.
eq(mapRain(null, { first_ob_day_local: "2026-07-27", stats_day: [row("2026-10-01", 0), row("2026-10-02", 0)] }, Date.parse("2026-10-03T20:00:00Z")).spells, [], "no rain yet this season");

console.log("tempest-rain.test.mjs ok");
