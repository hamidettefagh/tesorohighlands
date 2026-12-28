// Dummy backyard weather payloads for local `server.js` design preview only.
// Times are generated at request so hourly/daily windows stay current.

function laDayStartUnix(offsetDays) {
  const when = new Date(Date.now() + offsetDays * 86400000);
  const ymd = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Los_Angeles",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).format(when);
  return Math.floor(new Date(ymd + "T12:00:00-07:00").getTime() / 1000);
}

function demoPurpleair() {
  const lastSeen = Math.floor(Date.now() / 1000) - 4 * 60;
  return {
    generatedAt: new Date().toISOString(),
    source: "PurpleAir",
    ok: true,
    demo: true,
    primary: {
      label: "Neighbor PurpleAir near Tesoro Highlands",
      aqi: 81,
      pm25: 22.4,
      pm25Raw: 28.1,
      humidity: 32,
      confidence: 100,
      lastSeen: lastSeen,
      ageSec: 240,
      conversion: "US-EPA",
      averageMin: 10,
      aqiEpa: 68,
      pm25Epa: 19.6,
      epaAverageMin: 60,
      epaConversion: "EPA-2021-ATM-5seg"
    },
    peers: null
  };
}

function demoHistory() {
  const now = Math.floor(Date.now() / 1000);
  const history = [];
  const wave = [52, 48, 45, 49, 55, 61, 66, 70, 74, 72, 69, 64, 60, 58, 62, 67, 71, 68, 63, 59, 56, 54, 57, 61];
  for (let i = 0; i < 24; i++) {
    history.push({ t: now - (23 - i) * 3600, aqi: wave[i] });
  }
  return {
    generatedAt: new Date().toISOString(),
    ok: true,
    demo: true,
    history: history
  };
}

// ---- Scenarios -------------------------------------------------------------------------
// The weather pages change a lot with the weather, so the dummy feeds come in a few kinds.
// Pick one with ?demo=<name> on the page address (server.js reads it from the Referer), or
// set WEATHER_DEMO for every request:
//   (none)   a warm, mostly sunny week with one small shower: the everyday look
//   storm    the first hour of a 4-inch day, modeled on December 1, 2026
//   after    the day after that storm, with showers still around
//   dry      rainy season, but no rain behind us or ahead; a dry, windy day three days out
//   wind     a dry Santa Ana day: gusts in the 40s that ease by morning, no rain
//   down     the rain feed is failing (the forecast still answers)
// Each day is [icon, high, low, chance of rain, inches].
// nws is the Weather Service's forecast for the same days (api/nws-forecast.js): each
// day is [inches, peak gust, peak wind, driest humidity]. It covers seven days, so the
// last three days of the 10-day row fall back to the station's model. Its inches differ
// from the model's on purpose, so it is plain which of the two a page is showing.
const STORM_HOURS = [0.09, 0.08, 0.17, 0.25, 0.4, 0.55, 0.6, 0.45, 0.35, 0.3, 0.25, 0.2, 0.2, 0.15, 0.12, 0.1, 0.08, 0.05, 0.04, 0.03, 0.02, 0.01, 0, 0];
const SCENES = {
  "": {
    current: { conditions: "Partly cloudy", icon: "partly-cloudy-day", tempF: 89, feelsLikeF: 87, rh: 28, windMph: 6.2, gustMph: 11.4, wdir: 225, uv: 8, pressureMb: 1011, dewpointF: 51, pressureTrend: "falling" },
    hour: function (i) {
      const icons = ["clear-day", "clear-day", "partly-cloudy-day", "partly-cloudy-day", "partly-cloudy-day", "cloudy", "possibly-rainy-day", "rainy"];
      return { icon: icons[i % 8], conditions: i % 8 === 7 ? "Rain likely" : "Partly cloudy", temp: 78 + Math.round(10 * Math.sin((i - 4) / 4)), pop: i % 8 === 7 ? 55 : i % 8 === 6 ? 30 : 5, rain: i % 8 === 7 ? 0.04 : 0 };
    },
    days: [["clear-day", 97, 68, 0, 0], ["clear-day", 99, 70, 0, 0], ["partly-cloudy-day", 95, 67, 10, 0], ["possibly-rainy-day", 88, 64, 40, 0.12], ["cloudy", 86, 63, 20, 0],
      ["clear-day", 92, 65, 0, 0], ["clear-day", 98, 69, 0, 0], ["partly-cloudy-day", 101, 72, 5, 0], ["clear-day", 100, 71, 0, 0], ["clear-day", 96, 68, 0, 0]],
    rain: { today: 0, lastHour: 0, minutes: 0, raining: false, past: [0.31, 0.08, 0, 0, 0, 0, 0, 0, 0.02, 0, 0, 0, 0, 0], season: 2.41, rainDays: 9, lastRain: [5, 0.02] },
    nws: [[0, 14, 8, 24], [0, 16, 9, 22], [0, 15, 8, 26], [0.06, 18, 10, 41], [0, 13, 7, 38], [0, 12, 7, 30], [0, 15, 9, 25]]
  },
  storm: {
    current: { conditions: "Heavy Rain", icon: "rainy", tempF: 57, feelsLikeF: 57, rh: 98, windMph: 4, gustMph: 7, wdir: 114, uv: 0, pressureMb: 1005.8, dewpointF: 56, pressureTrend: "falling" },
    hour: function (i) {
      const r = STORM_HOURS[i] || 0;
      const w = Math.round(9 + 9 * Math.exp(-Math.pow((i - 6) / 5, 2)));
      return { icon: r >= 0.15 ? "thunderstorm" : r > 0 ? "rainy" : "cloudy", conditions: r >= 0.15 ? "Thunderstorms Likely" : r > 0 ? "Rain Likely" : "Cloudy", temp: 57 - Math.round(i / 6), pop: r >= 0.05 ? 95 : r > 0 ? 70 : 25, rain: r, wind: w, gust: Math.round(w * 2.1) };
    },
    days: [["thunderstorm", 57, 53, 100, 4.49], ["rainy", 63, 48, 70, 0.03], ["possibly-rainy-day", 60, 47, 30, 0], ["thunderstorm", 57, 45, 50, 0.06], ["clear-day", 60, 40, 0, 0],
      ["partly-cloudy-day", 58, 40, 10, 0], ["clear-day", 59, 40, 0, 0], ["clear-day", 61, 40, 0, 0], ["clear-day", 61, 41, 0, 0], ["clear-day", 62, 42, 0, 0]],
    rain: { today: 0.19, lastHour: 0.2, minutes: 52, raining: true, past: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.05], season: 1.85, rainDays: 9, lastRain: [1, 0.05] },
    // A wet, windy day: gusts near 40 with soaked ground. Wind like this is not fire weather.
    nws: [[2.95, 39, 20, 88], [0.02, 22, 11, 71], [0, 14, 8, 55], [0.03, 17, 9, 62], [0, 12, 6, 44], [0, 10, 6, 40], [0, 11, 6, 38]]
  },
  after: {
    current: { conditions: "Rain Possible", icon: "possibly-rainy-day", tempF: 55, feelsLikeF: 54, rh: 88, windMph: 6, gustMph: 12, wdir: 300, uv: 2, pressureMb: 1012.4, dewpointF: 51, pressureTrend: "rising" },
    hour: function (i) {
      const r = i === 2 ? 0.02 : i === 3 ? 0.01 : 0;
      return { icon: r > 0 ? "possibly-rainy-day" : i < 8 ? "cloudy" : "partly-cloudy-day", conditions: r > 0 ? "Rain Possible" : "Mostly Cloudy", temp: 55 + Math.round(5 * Math.sin((i - 2) / 4)), pop: r > 0 ? 45 : i < 6 ? 20 : 5, rain: r };
    },
    days: [["possibly-rainy-day", 63, 48, 45, 0.03], ["partly-cloudy-day", 60, 47, 10, 0], ["rainy", 57, 45, 60, 0.34], ["clear-day", 60, 40, 0, 0], ["clear-day", 58, 40, 0, 0],
      ["clear-day", 59, 40, 0, 0], ["clear-day", 61, 40, 0, 0], ["clear-day", 61, 41, 0, 0], ["clear-day", 62, 42, 0, 0], ["clear-day", 63, 43, 0, 0]],
    rain: { today: 0.02, lastHour: 0, minutes: 9, raining: false, past: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.05, 4.61], season: 6.48, rainDays: 10, lastRain: [1, 4.61] },
    nws: [[0.02, 18, 10, 66], [0, 13, 7, 52], [0.21, 24, 13, 70], [0, 14, 8, 45], [0, 11, 6, 40], [0, 10, 6, 38], [0, 12, 7, 36]]
  },
  dry: {
    current: { conditions: "Clear", icon: "clear-day", tempF: 68, feelsLikeF: 68, rh: 22, windMph: 5, gustMph: 9, wdir: 20, uv: 4, pressureMb: 1019, dewpointF: 28, pressureTrend: "steady" },
    hour: function (i) { return { icon: "clear-day", conditions: "Clear", temp: 62 + Math.round(8 * Math.sin((i - 4) / 4)), pop: 0, rain: 0 }; },
    days: [["clear-day", 72, 45, 0, 0], ["clear-day", 74, 46, 0, 0], ["clear-day", 75, 47, 0, 0], ["partly-cloudy-day", 71, 46, 5, 0], ["clear-day", 70, 44, 0, 0],
      ["clear-day", 72, 45, 0, 0], ["clear-day", 73, 46, 0, 0], ["clear-day", 74, 47, 0, 0], ["clear-day", 73, 46, 0, 0], ["clear-day", 72, 45, 0, 0]],
    rain: { today: 0, lastHour: 0, minutes: 0, raining: false, past: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], season: 1.85, rainDays: 8, lastRain: [19, 0.31] },
    // Calm now, with one dry, windy day three days out: the day Fire warns about ahead of time.
    nws: [[0, 12, 7, 24], [0, 14, 8, 21], [0, 19, 11, 18], [0, 42, 27, 9], [0, 28, 16, 12], [0, 15, 8, 20], [0, 12, 7, 24]]
  },
  wind: {
    current: { conditions: "Windy", icon: "windy", tempF: 74, feelsLikeF: 72, rh: 9, windMph: 28, gustMph: 44, wdir: 40, uv: 5, pressureMb: 1022, dewpointF: 12, pressureTrend: "rising" },
    hour: function (i) {
      const w = Math.round(i < 14 ? 26 - i * 0.3 : Math.max(8, 22 - (i - 14) * 2.2));
      return { icon: i < 14 ? "windy" : "clear-day", conditions: i < 14 ? "Windy" : "Clear", temp: 70 + Math.round(7 * Math.sin((i - 3) / 4)), pop: 0, rain: 0, wind: w, gust: Math.round(w * 1.65) };
    },
    days: [["windy", 78, 52, 0, 0], ["clear-day", 80, 50, 0, 0], ["clear-day", 79, 49, 0, 0], ["clear-day", 76, 48, 0, 0], ["clear-day", 74, 47, 0, 0],
      ["clear-day", 73, 46, 0, 0], ["clear-day", 72, 45, 0, 0], ["partly-cloudy-day", 70, 45, 10, 0], ["clear-day", 71, 45, 0, 0], ["clear-day", 72, 46, 0, 0]],
    rain: { today: 0, lastHour: 0, minutes: 0, raining: false, past: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], season: 1.85, rainDays: 8, lastRain: [19, 0.31] },
    nws: [[0, 44, 28, 8], [0, 31, 18, 12], [0, 17, 9, 19], [0, 13, 7, 23], [0, 12, 7, 26], [0, 11, 6, 28], [0, 12, 7, 27]]
  }
};
SCENES.down = Object.assign({}, SCENES.storm, { rain: null });

function scene(name) { return SCENES[name] || SCENES[""]; }

function laYmd(offsetDays) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Los_Angeles", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(Date.now() + offsetDays * 86400000));
}

function demoForecast(name) {
  const sc = scene(name);
  const now = Math.floor(Date.now() / 1000);
  const hourly = [];
  for (let i = 0; i < 24; i++) {
    const h = sc.hour(i);
    hourly.push({
      time: now - (now % 3600) + (i + 1) * 3600,
      icon: h.icon,
      conditions: h.conditions,
      tempF: h.temp,
      feelsLikeF: h.temp - 1,
      precipProbability: h.pop,
      precipIn: h.rain,
      windMph: h.wind != null ? h.wind : 4 + (i % 5),
      gustMph: h.gust != null ? h.gust : 9 + (i % 5),
      uv: i >= 8 && i <= 16 ? Math.max(0, 9 - Math.abs(i - 13)) : 0
    });
  }

  const dayKey = (t) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Los_Angeles" }).format(new Date(t * 1000));
  const daily = sc.days.map(function (d, i) {
    const dayStart = laDayStartUnix(i);
    const row = {
      dayStart: dayStart,
      icon: d[0],
      conditions: d[3] >= 40 ? "Chance of rain" : "Sunny",
      tempHighF: d[1],
      tempLowF: d[2],
      precipProbability: d[3]
    };
    // Today and tomorrow: what the hourly rows above add up to, as the live endpoint does
    // (so today is "still to come", and no amount at all once today has no hours left).
    // Later days are past the 24 dummy hours, so they carry the number written above.
    if (i <= 1) {
      const inDay = hourly.filter((h) => dayKey(h.time) === dayKey(dayStart));
      if (inDay.length) row.precipIn = Math.round(inDay.reduce((a, h) => a + (h.precipIn || 0), 0) * 100) / 100;
    } else {
      row.precipIn = d[4];
    }
    return row;
  });

  return {
    generatedAt: new Date().toISOString(),
    source: "Tempest",
    ok: true,
    demo: true,
    currentStale: false,
    current: Object.assign({}, sc.current, {
      precipMinutesToday: sc.rain ? sc.rain.minutes : 0,
      precipTodayIn: sc.rain ? sc.rain.today : 0,
      obsTime: now - 90,
      ageSec: 90
    }),
    hourly: hourly,
    daily: daily
  };
}

// The season spell by spell, for the "Rain totals this season" card: runs of wet days in the
// scene's last two weeks, plus three made-up earlier spells that carry the rest of its season
// total. Oldest first, the same shape api/tempest-rain.js answers with.
function demoSpells(r, seasonStart) {
  const days = r.past.map(function (v, i) { return { date: laYmd(i - r.past.length), in: v }; });
  days.push({ date: laYmd(0), in: r.today });
  const recent = [];
  let run = null;
  days.forEach(function (d) {
    if (d.in >= 0.01) {
      if (!run) run = { start: d.date, end: d.date, in: 0, days: 0 };
      run.end = d.date; run.in = Math.round((run.in + d.in) * 100) / 100; run.days++;
    } else if (run) { recent.push(run); run = null; }
  });
  if (run) { run.open = true; recent.push(run); }
  const rest = Math.round((r.season - recent.reduce(function (a, s) { return a + s.in; }, 0)) * 100) / 100;
  const early = [];
  if (rest > 0.02) {
    [[48, 47, 0.2], [33, 33, 0.3], [21, 20, 0.5]].forEach(function (e) {
      const s = { start: laYmd(-e[0]), end: laYmd(-e[1]), in: Math.round(rest * e[2] * 100) / 100, days: e[0] - e[1] + 1 };
      if (s.start >= seasonStart && s.in >= 0.01) early.push(s);
    });
  }
  return early.concat(recent);
}

// /api/tempest-rain: today so far, the 14 days before it, the season.
function demoRain(name) {
  const r = scene(name).rain;
  if (!r) return { generatedAt: new Date().toISOString(), source: "Tempest", ok: false, demo: true, today: null, days: null, season: null, spells: null, lastRain: null, error: "Tempest feed unavailable" };
  const now = Math.floor(Date.now() / 1000);
  const year = Number(laYmd(0).slice(0, 4)), month = Number(laYmd(0).slice(5, 7));
  const seasonStart = (month >= 10 ? year : year - 1) + "-10-01";
  return {
    generatedAt: new Date().toISOString(),
    source: "Tempest",
    ok: true,
    demo: true,
    today: { date: laYmd(0), in: r.today, lastHourIn: r.lastHour, minutes: r.minutes, rainingNow: r.raining, obsTime: now - 60, ageSec: 60 },
    days: r.past.map(function (v, i) { return { date: laYmd(i - r.past.length), in: v, min: v > 0 ? Math.round(v * 120) + 5 : 0 }; }),
    season: { start: seasonStart, in: r.season, rainDays: r.rainDays },
    spells: demoSpells(r, seasonStart),
    lastRain: r.lastRain ? { date: laYmd(-r.lastRain[0]), in: r.lastRain[1] } : null
  };
}

// /api/nws-forecast: the Weather Service's days, for the 10-day row and Fire's look ahead.
// ?demo=down has it failing too, so that scene shows both pages with only their fallbacks.
function demoNws(name) {
  const sc = scene(name);
  if (name === "down" || !sc.nws) return { ok: false, generatedAt: new Date().toISOString(), source: "NWS", demo: true, error: "Weather Service forecast unavailable", days: null };
  return {
    ok: true,
    generatedAt: new Date().toISOString(),
    source: "NWS",
    demo: true,
    updated: new Date(Date.now() - 40 * 60000).toISOString(),
    days: sc.nws.map(function (d, i) { return { date: laYmd(i), rainIn: d[0], gustMph: d[1], windMph: d[2], rhMin: d[3] }; })
  };
}

// /api/tempest: the station snapshot the status strip, Home and Fire read.
function demoStation(name) {
  const sc = scene(name), c = sc.current, r = sc.rain || { today: 0, lastHour: 0, minutes: 0, raining: false };
  const now = Math.floor(Date.now() / 1000);
  return {
    generatedAt: new Date().toISOString(),
    source: "Tempest",
    ok: true,
    demo: true,
    station: {
      label: "Neighbor Tempest near Tesoro Highlands",
      tempF: c.tempF, rh: c.rh, windMph: c.windMph, gustMph: c.gustMph, wdir: c.wdir,
      rainingNow: r.raining || r.lastHour >= 0.01, rainLastHourIn: r.lastHour, rainTodayIn: r.today, rainMinutesToday: r.minutes,
      obsTime: now - 60, ageSec: 60
    }
  };
}

module.exports = { demoPurpleair, demoHistory, demoForecast, demoRain, demoStation, demoNws };
