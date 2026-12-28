// node --test scripts/nws-forecast.test.mjs
// The Weather Service grid, boiled down to days (api/nws-forecast.js). No network: the
// grid below is made up, in the shape api.weather.gov answers with.
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { mapGrid } = require("../api/nws-forecast.js");

const HOUR = 3600000;
const NOW = Date.parse("2026-12-28T18:30:00Z");        // 10:30 AM in Los Angeles
const at = (iso, span, value) => ({ validTime: iso + "+00:00/" + span, value });
const hourly = (fromIso, values) => values.map((v, i) => at(new Date(Date.parse(fromIso + "Z") + i * HOUR).toISOString().slice(0, 19), "PT1H", v));
const eq = (got, want, label) => { if (got !== want) throw new Error(label + ": got " + got + ", want " + want); };
const row = (out, date) => out.days.find((d) => d.date === date);

// Rain comes in 6-hour periods that do not line up with Los Angeles midnight (08:00 UTC),
// so a period has to be split between two days, and the hour we are in counts in part.
const rain = { uom: "wmoUnit:mm", values: [
  at("2026-12-28T12:00:00", "PT6H", 6),          // already over: must not count
  at("2026-12-28T18:00:00", "PT6H", 12.7),       // 10 AM to 4 PM today; half an hour of it is gone
  at("2026-12-29T00:00:00", "PT6H", 0),
  at("2026-12-29T06:00:00", "PT6H", 25.4),       // 10 PM today to 4 AM tomorrow: two hours today, four tomorrow
  at("2026-12-29T12:00:00", "PT6H", 0),
  at("2026-12-29T18:00:00", "PT6H", 0),
  at("2026-12-30T00:00:00", "PT6H", 0),
  at("2026-12-30T06:00:00", "PT6H", 50.8)        // 10 PM tomorrow to 4 AM on Dec 30, where the grid ends
] };
// Gusts by the hour, in km/h, from 2 AM today (past) to the end of tomorrow.
const gusts = { uom: "wmoUnit:km_h-1", values: hourly("2026-12-28T10:00:00", [
  120, 120, 120, 120, 120, 120, 120, 120,          // 10:00 to 17:00 UTC: before now, ignored
  20, 30, 40, 64.4, 30, 20, 20, 20, 20, 20, 20, 20, 20, 20,   // the 14 hours left today, peak 64.4 km/h = 40 mph
  10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 48.3, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10   // all of tomorrow, peak 30 mph
]) };
const humidity = { uom: "wmoUnit:percent", values: [
  at("2026-12-28T10:00:00", "PT8H", 5),          // before now, ignored
  at("2026-12-28T18:00:00", "PT14H", 22),        // the rest of today
  at("2026-12-29T08:00:00", "PT12H", 91),
  at("2026-12-29T20:00:00", "PT12H", 80),
  at("2026-12-30T08:00:00", "PT24H", 70)         // the one element that covers all of Dec 30
] };
const grid = { properties: { updateTime: "2026-12-28T18:26:51+00:00", quantitativePrecipitation: rain, windGust: gusts, windSpeed: { uom: "wmoUnit:knot", values: hourly("2026-12-28T18:00:00", new Array(40).fill(10)) }, relativeHumidity: humidity } };

const out = mapGrid(grid, NOW);
eq(out.updated, "2026-12-28T18:26:51+00:00", "when the forecasters last updated it");
eq(out.days.map((d) => d.date).join(" "), "2026-12-28 2026-12-29 2026-12-30", "days, in Los Angeles dates");

// Today is the rest of today: 5.5 of the six hours of the first period, plus two of the
// six hours of the late one. (12.7 * 5.5/6 + 25.4 * 2/6) / 25.4 = 0.79 in.
eq(row(out, "2026-12-28").rainIn, 0.79, "rain still to come today");
eq(row(out, "2026-12-28").gustMph, 40, "the strongest gust still ahead today, in mph");
eq(row(out, "2026-12-28").rhMin, 22, "driest hour still ahead today");
// Tomorrow: four of the six hours of one period and two of the six of the last one.
// (25.4 * 4/6 + 50.8 * 2/6) / 25.4 = 1.33 in.
eq(row(out, "2026-12-29").rainIn, 1.33, "tomorrow's rain");
eq(row(out, "2026-12-29").gustMph, 30, "tomorrow's peak gust");
eq(row(out, "2026-12-29").rhMin, 80, "tomorrow's driest hour");
// The day after is covered until 4 AM only. Over an inch falls in those hours, and
// printing that as the whole day would be a guess, so the day carries no rain at all.
eq(row(out, "2026-12-30").rainIn, undefined, "a part-covered day has no rain amount");
eq(row(out, "2026-12-30").gustMph, undefined, "a part-covered day has no gust");
eq(row(out, "2026-12-30").rhMin, 70, "and keeps what does cover it");
// A unit this code does not know is left out, never converted by guesswork.
eq(out.days.some((d) => "windMph" in d), false, "an unknown unit is left out");

// The same grid in metres per second gives the same answer in mph.
const ms = JSON.parse(JSON.stringify(grid));
ms.properties.windSpeed = { uom: "wmoUnit:m_s-1", values: hourly("2026-12-28T18:00:00", new Array(38).fill(10)) };
eq(row(mapGrid(ms, NOW), "2026-12-28").windMph, 22, "m/s to mph");

// Late in the day the rest of today is short, and still counts as covered.
const late = mapGrid(grid, Date.parse("2026-12-29T07:15:00Z"));    // 11:15 PM
eq(row(late, "2026-12-28").rainIn, 0.13, "45 minutes of the last hour: 25.4/6 * 0.75 mm");
eq(row(late, "2026-12-28").gustMph, 12, "the last hour's gust");

// Rubbish in, nothing out, and no throw.
eq(mapGrid(null, NOW), null, "no grid");
eq(mapGrid({}, NOW), null, "no properties");
eq(mapGrid({ properties: {} }, NOW).days.length, 0, "an empty grid has no days");
eq(mapGrid({ properties: { quantitativePrecipitation: { uom: "wmoUnit:mm", values: [{ validTime: "nonsense", value: 3 }, { validTime: "2026-12-28T18:00:00+00:00/XYZ", value: 3 }, null] } } }, NOW).days.length, 0, "bad periods are skipped");

console.log("nws-forecast.test.mjs ok");
