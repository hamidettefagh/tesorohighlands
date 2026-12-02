import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { mapForecast } = require("../api/tempest-forecast.js");

const raw = {
  status: { status_code: 0 },
  latitude: 34.47,
  longitude: -118.53,
  location_name: "SECRET HOUSE",
  station: { station_id: 5550001, is_station_online: true, elevation: 400 },
  current_conditions: {
    time: Math.floor(Date.now() / 1000) - 60,
    air_temperature: 78,
    feels_like: 76,
    conditions: "Partly Cloudy",
    icon: "partly-cloudy-day",
    relative_humidity: 28,
    wind_avg: 6,
    wind_gust: 11,
    wind_direction: 315,
    wind_direction_icon: "wind-rose-nw",
    uv: 8,
    precip_accum_local_day: 0,
    precip_minutes_local_day: 0,
    sea_level_pressure: 1012,
    pressure_trend: "steady",
    dew_point: 42
  },
  forecast: {
    hourly: [
      {
        time: Math.floor(Date.now() / 1000) + 3600,
        icon: "clear-day",
        conditions: "Clear",
        air_temperature: 80,
        feels_like: 78,
        precip_probability: 5,
        precip: 0,
        wind_avg: 7,
        uv: 7
      }
    ],
    daily: [
      {
        day_start_local: 1700000000,
        icon: "clear-day",
        conditions: "Clear",
        air_temp_high: 84,
        air_temp_low: 62,
        precip_probability: 10,
        sunrise: 1700001000,
        sunset: 1700040000
      }
    ]
  }
};

const out = mapForecast(raw);
if (out.ok !== true) throw new Error("ok");
if (out.currentStale !== false) throw new Error("stale");
if (out.latitude || out.station || (out.current && out.current.precipIn != null)) throw new Error("leaked");
if (JSON.stringify(out).includes("SECRET") || JSON.stringify(out).includes("5550001")) throw new Error("pii");
if (out.current.icon === "wind-rose-nw") throw new Error("wind rose");
if (out.current.wdir !== 315) throw new Error("wdir");
if (out.hourly[0].precipProbability !== 5) throw new Error("pop");
if (out.daily[0].dayStart !== 1700000000) throw new Error("dayStart");
if (out.daily[0].windMph != null) throw new Error("no daily wind");

const staleRaw = JSON.parse(JSON.stringify(raw));
staleRaw.current_conditions.time = Math.floor(Date.now() / 1000) - 4000;
const stale = mapForecast(staleRaw);
if (stale.current !== null || stale.currentStale !== true) throw new Error("stale current");
if (!stale.hourly.length) throw new Error("keep hourly");

const bad = mapForecast({ status: { status_code: 1 }, forecast: { hourly: [], daily: [] } });
if (bad.ok !== false) throw new Error("status");

const noForecast = mapForecast({
  status: { status_code: 0 },
  current_conditions: raw.current_conditions,
  station: { is_station_online: true }
});
if (noForecast.ok !== false) throw new Error("missing forecast ok");
if (noForecast.current !== null || noForecast.hourly !== null || noForecast.daily !== null) {
  throw new Error("missing forecast nulls");
}

const emptyForecast = mapForecast({
  status: { status_code: 0 },
  current_conditions: raw.current_conditions,
  forecast: { hourly: [], daily: [] }
});
if (emptyForecast.ok !== true) throw new Error("empty forecast arrays");

// ---- rain: today's total and forecast inches per day (2026-12-01)
// Today's rain must come through when WeatherFlow's Rain Check has adjusted it. It used to
// be dropped then, which hid the total on every rainy day.
const wet = JSON.parse(JSON.stringify(raw));
wet.current_conditions.precip_accum_local_day = 0.19;
wet.current_conditions.is_precip_local_day_rain_check = true;
const D0 = 1796112000; // midnight Pacific, Tuesday, December 1, 2026
wet.forecast.daily = [
  { day_start_local: D0, icon: "thunderstorm", conditions: "Thunderstorms Likely", air_temp_high: 57, air_temp_low: 53, precip_probability: 100 },
  { day_start_local: D0 + 86400, icon: "rainy", conditions: "Rain Likely", air_temp_high: 63, air_temp_low: 48, precip_probability: 70 },
  { day_start_local: D0 + 2 * 86400, icon: "clear-day", conditions: "Clear", air_temp_high: 60, air_temp_low: 47, precip_probability: 0 },
  { day_start_local: D0 + 3 * 86400, icon: "clear-day", conditions: "Clear", air_temp_high: 60, air_temp_low: 47, precip_probability: 0 }
];
wet.forecast.hourly = [
  { time: D0 + 3600, precip_probability: 95, precip: 0.09 },        // 1 AM today
  { time: D0 + 2 * 3600, precip_probability: 95, precip: 0.17 },
  { time: D0 + 23 * 3600, precip_probability: 80, precip: 0.3 },    // 11 PM today
  { time: D0 + 86400, precip_probability: 65, precip: 0.02 },       // midnight belongs to tomorrow
  { time: D0 + 86400 + 5 * 3600, precip_probability: 20, precip: 0.011 },
  { time: D0 + 2 * 86400 + 3600, precip_probability: 0, precip: 0 },
  { time: D0 + 2 * 86400 + 7200, precip_probability: 0 }             // no amount given: counts as none
];
const wetOut = mapForecast(wet);
if (wetOut.current.precipTodayIn !== 0.19) throw new Error("today's rain with Rain Check on");
if (wetOut.current.precipRainCheck !== true) throw new Error("Rain Check flag");
if (out.current.precipTodayIn !== 0 || out.current.precipRainCheck !== undefined) throw new Error("a dry day reads 0 with no flag");
if (wetOut.daily[0].precipIn !== 0.56) throw new Error("today's hours summed: " + wetOut.daily[0].precipIn);
if (wetOut.daily[1].precipIn !== 0.03) throw new Error("tomorrow's hours summed: " + wetOut.daily[1].precipIn);
if (wetOut.daily[2].precipIn !== 0) throw new Error("a dry day with hourly rows is 0");
if (wetOut.daily[3].precipIn !== undefined) throw new Error("a day with no hourly rows has no amount");
if (out.daily[0].precipIn !== undefined) throw new Error("no hourly rows in that day: no amount");

// ---- hourly gusts, for the hour-by-hour chart (2026-12-01)
const gusty = JSON.parse(JSON.stringify(raw));
gusty.forecast.hourly[0].wind_gust = 31.26;
const gustOut = mapForecast(gusty);
if (gustOut.hourly[0].gustMph !== 31.3) throw new Error("hourly gust: " + gustOut.hourly[0].gustMph);
if (out.hourly[0].gustMph !== undefined) throw new Error("no gust given: no gust field");

console.log("tempest-forecast.test.mjs ok");
