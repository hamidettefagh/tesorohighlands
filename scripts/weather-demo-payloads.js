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

// Scenario: "dry" (default), "rain", "wind", "uv". Local preview only —
// open /weather?wx=rain or set WEATHER_DEMO=rain (see server.js).
function demoScenario(name) {
  return ["rain", "wind", "uv"].indexOf(name) >= 0 ? name : "dry";
}

function demoTempest(scenario) {
  scenario = demoScenario(scenario);
  const now = Math.floor(Date.now() / 1000);
  const st = {
    label: "Neighbor Tempest near Tesoro Highlands",
    tempF: 89,
    rh: 28,
    windMph: 6.2,
    gustMph: 11.4,
    wdir: 225,
    rainingNow: false,
    rainLastHourIn: 0,
    rainTodayIn: 0,
    rainMinutesToday: 0,
    obsTime: now - 60,
    ageSec: 60
  };
  if (scenario === "rain") {
    Object.assign(st, {
      tempF: 53, rh: 98, windMph: 4, gustMph: 6, wdir: 343,
      rainingNow: true, rainLastHourIn: 0.18, rainTodayIn: 2.89, rainMinutesToday: 410
    });
  } else if (scenario === "wind") {
    Object.assign(st, { tempF: 61, rh: 22, windMph: 28, gustMph: 41, wdir: 286 });
  } else if (scenario === "uv") {
    Object.assign(st, { tempF: 92, rh: 18 });
  }
  return { generatedAt: new Date().toISOString(), source: "Tempest", ok: true, demo: true, station: st };
}

function demoForecast(scenario) {
  scenario = demoScenario(scenario);
  const now = Math.floor(Date.now() / 1000);
  const hourIcons = [
    "clear-day", "clear-day", "partly-cloudy-day", "partly-cloudy-day",
    "partly-cloudy-day", "cloudy", "possibly-rainy-day", "rainy"
  ];
  const wet = scenario === "rain";
  const windy = scenario === "wind";
  const hourly = [];
  // -24h .. +23h so the storm charts have a "last 24 h" half to draw. Better
  // Forecast's hourly list likewise runs from earlier today.
  for (let i = -24; i < 24; i++) {
    const t = now - (now % 3600) + i * 3600;
    const temp = 78 + Math.round(10 * Math.sin((i - 4) / 4));
    const k = ((i % 8) + 8) % 8;
    const rainIn = wet ? Math.round(Math.max(0, 0.05 + 0.1 * Math.sin(i / 3) + (i < 0 ? 0.04 : 0)) * 100) / 100 : (k === 7 ? 0.04 : 0);
    hourly.push({
      time: t,
      icon: wet ? "rainy" : hourIcons[k],
      conditions: wet ? "Rain" : (k === 7 ? "Rain likely" : "Partly cloudy"),
      tempF: wet ? 50 + Math.round(4 * Math.sin(i / 5)) : temp,
      feelsLikeF: wet ? 49 : temp - 2,
      precipProbability: wet ? 90 : k === 7 ? 55 : k === 6 ? 30 : 5,
      precipIn: rainIn,
      windMph: windy ? 22 + Math.round(8 * Math.sin(i / 2.5)) : Math.round(5 + 3 * Math.sin(i / 3)),
      uv: !wet && i >= 8 && i <= 16 ? Math.max(0, (scenario === "uv" ? 9 : 5) - Math.abs(i - 13)) : 0
    });
  }

  const days = [
    { icon: "clear-day", hi: 97, lo: 68, pop: 0 },
    { icon: "clear-day", hi: 99, lo: 70, pop: 0 },
    { icon: "partly-cloudy-day", hi: 95, lo: 67, pop: 10 },
    { icon: "possibly-rainy-day", hi: 88, lo: 64, pop: 40 },
    { icon: "cloudy", hi: 86, lo: 63, pop: 20 },
    { icon: "clear-day", hi: 92, lo: 65, pop: 0 },
    { icon: "clear-day", hi: 98, lo: 69, pop: 0 },
    { icon: "partly-cloudy-day", hi: 101, lo: 72, pop: 5 },
    { icon: "clear-day", hi: 100, lo: 71, pop: 0 },
    { icon: "clear-day", hi: 96, lo: 68, pop: 0 }
  ];
  if (wet) days[0] = { icon: "rainy", hi: 56, lo: 48, pop: 95 };

  const daily = days.map(function (d, i) {
    return {
      dayStart: laDayStartUnix(i),
      icon: d.icon,
      conditions: d.pop >= 40 ? "Chance of rain" : "Sunny",
      tempHighF: d.hi,
      tempLowF: d.lo,
      precipProbability: d.pop
    };
  });

  const current = wet
    ? { conditions: "Heavy Rain", icon: "rainy", tempF: 53, feelsLikeF: 53, rh: 98, windMph: 4, gustMph: 6, wdir: 343,
        uv: 1, pressureMb: 1002, dewpointF: 52, precipMinutesToday: 410, precipTodayIn: 2.89, pressureTrend: "falling" }
    : windy
      ? { conditions: "Windy", icon: "windy", tempF: 61, feelsLikeF: 58, rh: 22, windMph: 28, gustMph: 41, wdir: 286,
          uv: 4, pressureMb: 1009, dewpointF: 28, precipMinutesToday: 0, precipTodayIn: 0, pressureTrend: "steady" }
      : { conditions: "Partly cloudy", icon: "partly-cloudy-day", tempF: 89, feelsLikeF: 87, rh: 28, windMph: 6.2, gustMph: 11.4, wdir: 225,
          uv: scenario === "uv" ? 8 : 4, pressureMb: 1011, dewpointF: 51, precipMinutesToday: 0, precipTodayIn: 0, pressureTrend: "falling" };
  current.obsTime = now - 90;
  current.ageSec = 90;

  return {
    generatedAt: new Date().toISOString(),
    source: "Tempest",
    ok: true,
    demo: true,
    currentStale: false,
    current: current,
    hourly: hourly,
    daily: daily
  };
}

module.exports = { demoPurpleair, demoHistory, demoForecast, demoTempest, demoScenario };
