// WeatherFlow / Tempest Better Forecast proxy.
//
// Fetches neighbor-station forecast server-side (token has no browser CORS).
// Returns trimmed current + hourly + daily without station identity or coordinates.
// Rain measured so far (today, the last 14 days, the season) is a separate endpoint:
// api/tempest-rain.js.

const MAX_AGE_SEC = 30 * 60;

function softFail(res, reason) {
  res.status(200).json({
    generatedAt: new Date().toISOString(),
    source: "Tempest",
    ok: false,
    currentStale: false,
    current: null,
    hourly: null,
    daily: null,
    error: reason
  });
}

function num(...candidates) {
  for (const v of candidates) {
    if (v == null) continue;
    const n = Number(v);
    if (Number.isFinite(n)) return n;
  }
  return null;
}

function roundTemp(value) {
  const n = num(value);
  if (n == null) return null;
  return Math.round(n);
}

function roundWind(value) {
  const n = num(value);
  if (n == null) return null;
  return Math.round(n * 10) / 10;
}

function addNum(obj, key, value, rounder) {
  const n = rounder ? rounder(value) : num(value);
  if (n != null) obj[key] = n;
}

function mapCurrent(cc, isOnline) {
  if (!cc || typeof cc !== "object") return { current: null, currentStale: true };

  const obsTime = num(cc.time);
  if (obsTime == null) return { current: null, currentStale: true };

  const ageSec = Math.max(0, Math.floor(Date.now() / 1000) - obsTime);
  const stale = !isOnline || ageSec > MAX_AGE_SEC;
  if (stale) return { current: null, currentStale: true };

  const current = {};

  if (cc.conditions != null) current.conditions = String(cc.conditions);
  if (cc.icon != null) current.icon = String(cc.icon);

  addNum(current, "tempF", cc.air_temperature, roundTemp);
  addNum(current, "feelsLikeF", cc.feels_like, roundTemp);
  addNum(current, "rh", cc.relative_humidity);
  addNum(current, "windMph", cc.wind_avg, roundWind);
  addNum(current, "gustMph", cc.wind_gust, roundWind);
  addNum(current, "wdir", cc.wind_direction);
  addNum(current, "uv", cc.uv);
  addNum(current, "pressureMb", cc.sea_level_pressure);
  addNum(current, "dewpointF", cc.dew_point, roundTemp);

  const precipMinutes = num(cc.precip_minutes_local_day);
  if (precipMinutes != null) current.precipMinutesToday = Math.floor(precipMinutes);

  // Today's rain, always. This used to be dropped whenever WeatherFlow's Rain Check had
  // touched the number, and for this station that is every rainy day: the page showed no
  // rain total through the first hours of a 4-inch storm (2026-12-01). The flag is passed
  // along instead. Rain Check is WeatherFlow's correction against radar and nearby gauges,
  // and its number is the one the station's owner sees in the app.
  addNum(current, "precipTodayIn", cc.precip_accum_local_day);
  if (cc.is_precip_local_day_rain_check) current.precipRainCheck = true;

  if (cc.pressure_trend != null) {
    const trend = String(cc.pressure_trend).toLowerCase();
    if (trend === "rising" || trend === "falling" || trend === "steady") {
      current.pressureTrend = trend;
    } else {
      current.pressureTrend = "unknown";
    }
  }

  current.obsTime = obsTime;
  current.ageSec = ageSec;

  return { current, currentStale: false };
}

function mapHourly(items) {
  if (!Array.isArray(items)) return [];
  return items.map((h) => {
    const row = {};
    addNum(row, "time", h.time);
    if (h.icon != null) row.icon = String(h.icon);
    if (h.conditions != null) row.conditions = String(h.conditions);
    addNum(row, "tempF", h.air_temperature, roundTemp);
    addNum(row, "feelsLikeF", h.feels_like, roundTemp);
    if (h.precip_probability != null) {
      addNum(row, "precipProbability", h.precip_probability);
    } else {
      row.precipProbability = null;
    }
    addNum(row, "precipIn", h.precip);
    addNum(row, "windMph", h.wind_avg, roundWind);
    addNum(row, "gustMph", h.wind_gust, roundWind); // for the hour-by-hour chart on /weather
    addNum(row, "uv", h.uv);
    return row;
  });
}

// Forecast rain for each day, in inches. The daily rows carry only a chance of rain; the
// amounts are in the hourly rows (240 of them, ten days), so each day's total is the sum of
// its hours. The hourly list starts at the next hour, which makes the first day's number
// "still to come today", not the whole day. Null when a day has no hourly rows at all.
function dayPrecip(items, hourly) {
  const starts = items.map((d) => num(d && d.day_start_local));
  const hours = Array.isArray(hourly) ? hourly : [];
  return starts.map((start, i) => {
    if (start == null) return null;
    const next = starts[i + 1];
    const end = next != null && next > start ? next : start + 86400;
    let sum = 0, n = 0;
    for (const h of hours) {
      const t = num(h && h.time);
      if (t == null || t < start || t >= end) continue;
      n++;
      const p = num(h.precip);
      if (p != null && p > 0) sum += p;
    }
    return n ? Math.round(sum * 100) / 100 : null;
  });
}

function mapDaily(items, hourly) {
  if (!Array.isArray(items)) return [];
  const rain = dayPrecip(items, hourly);
  return items.map((d, i) => {
    const row = {};
    addNum(row, "dayStart", d.day_start_local);
    if (d.icon != null) row.icon = String(d.icon);
    if (d.conditions != null) row.conditions = String(d.conditions);
    addNum(row, "tempHighF", d.air_temp_high, roundTemp);
    addNum(row, "tempLowF", d.air_temp_low, roundTemp);
    if (d.precip_probability != null) {
      addNum(row, "precipProbability", d.precip_probability);
    } else {
      row.precipProbability = null;
    }
    if (rain[i] != null) row.precipIn = rain[i];
    addNum(row, "sunrise", d.sunrise);
    addNum(row, "sunset", d.sunset);
    return row;
  });
}

function mapForecast(raw) {
  const generatedAt = new Date().toISOString();

  if (Number(raw && raw.status && raw.status.status_code) !== 0) {
    return {
      ok: false,
      generatedAt,
      source: "Tempest",
      currentStale: false,
      current: null,
      hourly: null,
      daily: null,
      error: "upstream status"
    };
  }

  const forecast =
    raw.forecast != null && typeof raw.forecast === "object" && !Array.isArray(raw.forecast)
      ? raw.forecast
      : null;
  if (!forecast) {
    return {
      ok: false,
      generatedAt,
      source: "Tempest",
      currentStale: false,
      current: null,
      hourly: null,
      daily: null,
      error: "missing forecast"
    };
  }

  const station = raw.station && typeof raw.station === "object" ? raw.station : null;
  const isOnline = station == null || station.is_station_online !== false;

  const cc = raw.current_conditions;
  const { current, currentStale } = mapCurrent(cc, isOnline);

  const hourly = mapHourly(forecast.hourly);
  const daily = mapDaily(forecast.daily, forecast.hourly);

  return {
    ok: true,
    generatedAt,
    source: "Tempest",
    currentStale,
    current,
    hourly,
    daily
  };
}

async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Cache-Control", "public, s-maxage=60, stale-while-revalidate=300");

  if (req.method && req.method !== "GET" && req.method !== "HEAD") {
    softFail(res, "method not allowed");
    return;
  }

  const token = process.env.TEMPEST_TOKEN;
  // Env-only, no default — tempestwx.com/station/<id> is a public page tied to a
  // neighbor's yard. Same rule as api/tempest.js.
  const stationIdRaw = process.env.TEMPEST_STATION_ID;
  const stationId = Number(stationIdRaw) || stationIdRaw;

  if (!token) {
    softFail(res, "TEMPEST_TOKEN not configured");
    return;
  }
  if (!stationIdRaw) {
    softFail(res, "TEMPEST_STATION_ID not configured");
    return;
  }

  try {
    const qs = new URLSearchParams({
      station_id: String(stationId),
      units_temp: "f",
      units_wind: "mph",
      units_pressure: "mb",
      units_precip: "in",
      units_distance: "mi"
    });
    const url = "https://swd.weatherflow.com/swd/rest/better_forecast?" + qs.toString();

    // Bearer header, not ?token= — same rule as api/tempest.js: query strings get
    // written to upstream access logs and proxies verbatim.
    const upstream = await fetch(url, {
      // A hung upstream must fail like a dead one (see api/calfire.js).
      signal: AbortSignal.timeout(8000),
      headers: {
        Authorization: "Bearer " + token,
        Accept: "application/json",
        "User-Agent": "tesorohighlands.com (neighbor community site)"
      }
    });
    if (!upstream.ok) throw new Error("upstream " + upstream.status);

    const raw = await upstream.json();
    const out = mapForecast(raw);
    res.status(200).json(out);
  } catch (e) {
    softFail(res, "Tempest feed unavailable");
  }
}

module.exports = handler;
module.exports.mapForecast = mapForecast;
