// The National Weather Service's forecast for our area, one row a day.
//
// Why this exists (2026-12-28): ahead of a big storm the Weather page showed 6.4 and
// 11.5 inches for two days, from the model that comes with the neighbor station. The
// Weather Service's own forecast for the same days was 3.0 and 4.4, and five other
// models agreed with it. The same week the Fire page called a day with 91% humidity
// and three inches of rain "elevated fire weather", because its table looked at wind
// alone, and the two pages gave different gusts for the same day (53 mph and 30).
//
// So the numbers a neighbor plans a day around (how much rain, how hard the wind
// gusts, whether a dry, windy day is coming) now come from the forecasters, in one
// place, for both pages. The station model still draws the hour-by-hour.
//
// The Weather Service publishes the forecast as a grid: for our 2.5 km cell, a list
// of periods for each element (rain in mm over 6 hours, gusts in km/h for each hour,
// and so on). The whole file is several hundred KB, far too much to send a phone for
// eight numbers, so it is read here and boiled down to days.
//
// Cached at the CDN edge for ten minutes: this runs about six times an hour however
// many neighbors have a page open. It is not cached longer because today's row is the
// rest of today as of the moment it was worked out, and the Weather page adds it to a
// rain gauge that keeps climbing.

const POINT = "34.478,-118.531";   // the point both pages already ask the Weather Service about
const HEADERS = { "User-Agent": "tesorohighlands.com (neighbor community site)", Accept: "application/geo+json" };
const HOUR = 3600000;

const laDay = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Los_Angeles", year: "numeric", month: "2-digit", day: "2-digit" });
const dayOf = (ms) => laDay.format(new Date(ms));

// Units the grid is known to use. Anything else is left out, never guessed at.
const TO_INCHES = { "wmoUnit:mm": 1 / 25.4 };
const TO_MPH = { "wmoUnit:km_h-1": 0.621371, "wmoUnit:m_s-1": 2.236936 };
const TO_PERCENT = { "wmoUnit:percent": 1 };

// One element of the grid as hours: Map of hour start (ms) -> { v: value, n: hours in
// its period }. A period reads "2026-12-31T08:00:00+00:00/PT6H".
function hoursOf(series) {
  const out = new Map();
  if (!series || !Array.isArray(series.values)) return out;
  for (const x of series.values) {
    if (!x || typeof x.validTime !== "string" || x.value == null) continue;
    const v = Number(x.value);
    if (!Number.isFinite(v)) continue;
    const parts = x.validTime.split("/");
    const t0 = Date.parse(parts[0]);
    const m = /^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:\d+M)?)?$/.exec(parts[1] || "");
    if (isNaN(t0) || !m) continue;
    const n = (Number(m[1] || 0) * 24 + Number(m[2] || 0)) || 1;
    for (let i = 0; i < n; i++) out.set(t0 + i * HOUR, { v: v, n: n });
  }
  return out;
}

// The grid, by day in Los Angeles time. Each row: { date, rainIn, gustMph, windMph, rhMin }.
// A number is given only when the grid covers every hour of that day that is still to
// come, so a half-covered last day never shows up as a quiet one. Today's row is the
// rest of today: rain still to fall, the strongest gust still ahead.
function mapGrid(grid, nowMs) {
  const p = grid && grid.properties;
  if (!p || typeof p !== "object") return null;
  const hourNow = nowMs - (nowMs % HOUR);

  // How many hours each day has from this hour on (23 or 25 on a clock-change day).
  const want = {};
  for (let t = hourNow; t < hourNow + 9 * 24 * HOUR; t += HOUR) { const k = dayOf(t); want[k] = (want[k] || 0) + 1; }

  const days = {};
  const day = (k) => days[k] || (days[k] = { rain: 0, rainN: 0, gust: null, gustN: 0, wind: null, windN: 0, rh: null, rhN: 0 });

  const rainK = p.quantitativePrecipitation ? TO_INCHES[p.quantitativePrecipitation.uom] : null;
  if (rainK) for (const [t, h] of hoursOf(p.quantitativePrecipitation)) {
    if (t < hourNow) continue;
    // A period's rain is spread evenly over its hours, and the hour we are in counts
    // only for the part of it still to come.
    const share = t === hourNow ? (hourNow + HOUR - nowMs) / HOUR : 1;
    const d = day(dayOf(t));
    d.rain += (h.v / h.n) * rainK * share; d.rainN++;
  }
  const peak = (series, table, field, pick) => {
    const k = series ? table[series.uom] : null;
    if (!k) return;
    for (const [t, h] of hoursOf(series)) {
      if (t < hourNow) continue;
      const d = day(dayOf(t)), v = h.v * k;
      d[field] = d[field] == null ? v : pick(d[field], v); d[field + "N"]++;
    }
  };
  peak(p.windGust, TO_MPH, "gust", Math.max);
  peak(p.windSpeed, TO_MPH, "wind", Math.max);
  peak(p.relativeHumidity, TO_PERCENT, "rh", Math.min);

  const rows = [];
  for (const k of Object.keys(want).sort()) {
    const d = days[k];
    if (!d) continue;
    const row = { date: k };
    if (d.rainN >= want[k]) row.rainIn = Math.round(d.rain * 100) / 100;
    if (d.gustN >= want[k]) row.gustMph = Math.round(d.gust);
    if (d.windN >= want[k]) row.windMph = Math.round(d.wind);
    if (d.rhN >= want[k]) row.rhMin = Math.round(d.rh);
    if (Object.keys(row).length > 1) rows.push(row);
  }
  return { updated: typeof p.updateTime === "string" ? p.updateTime : null, days: rows };
}

async function getJson(url) {
  // A hung upstream must fail like a dead one (see api/calfire.js).
  const r = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(4000) });
  if (!r.ok) throw new Error("upstream " + r.status);
  return r.json();
}

// The address of our grid cell. It is looked up from the point once for each running
// copy of this function, and again if the cell ever stops answering.
let gridUrl = null;

async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Cache-Control", "public, s-maxage=600, stale-while-revalidate=1800");
  try {
    if (!gridUrl) {
      const pt = await getJson("https://api.weather.gov/points/" + POINT);
      const u = pt && pt.properties && pt.properties.forecastGridData;
      if (!/^https:\/\/api\.weather\.gov\/gridpoints\/[A-Z]{3}\/\d+,\d+$/.test(String(u))) throw new Error("no grid cell");
      gridUrl = u;
    }
    let grid;
    try { grid = await getJson(gridUrl); } catch (e) { gridUrl = null; throw e; }
    const out = mapGrid(grid, Date.now());
    if (!out || !out.days.length) throw new Error("empty grid");
    res.status(200).json({ ok: true, generatedAt: new Date().toISOString(), source: "NWS", updated: out.updated, days: out.days });
  } catch (e) {
    // Non-fatal by design: both pages fall back to the model they used before.
    // 200 with a short cache, as in api/calfire.js, so an outage costs one slow
    // request a minute and not one for every page view.
    res.setHeader("Cache-Control", "public, s-maxage=60, stale-while-revalidate=120");
    res.status(200).json({ ok: false, generatedAt: new Date().toISOString(), source: "NWS", error: "Weather Service forecast unavailable", days: null });
  }
}

module.exports = handler;
module.exports.mapGrid = mapGrid;
