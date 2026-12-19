// Builds events.json: attendable events in the Santa Clarita Valley.
// Sources:
//   1. Eventbrite public search pages for six SCV city slugs (deduped),
//      price-enriched from each event page, spam-filtered.
//   2. Santa Clarita Public Library calendar (santaclarita.librarycalendar.com)
//      via its server-rendered per-day calendar feed — free programs with
//      official age-group labels (Babies/Toddler/Preschool/Teens/Adults...).
//   3. LA County Library (visit.lacountylibrary.org): the County's two branches
//      in the valley, Castaic and Stevenson Ranch, from the JSON its calendar reads.
//   4. City of Santa Clarita calendar (Localist JSON).
//   5. Santa Clarita Performing Arts Center season page.
//   6. Canyon Theatre Guild and ESCAPE Theatre: the productions on sale on each
//      company's ticket pages (Arts People), with every performance left.
//   7. Valencia Town Center events page: store events, giveaways and the mall's
//      own happenings (trick-or-treating, Santa's arrival, pet adoptions).
//   8. event-tips.json: outside events a neighbor passed along by hand, such as
//      a store freebie seen in an email. Past ones drop off by themselves.
// Each event is tagged by audience (toddlers/kids/teens/adults) for the site's
// filter chips. Run by .github/workflows/refresh-events.yml (note: Eventbrite
// 405-blocks GitHub runner IPs — the library source may still work there; real
// refreshes run from a residential IP). Also runnable locally:
//   node scripts/fetch-events.mjs
// Writes the file only when content actually changed.

import { readFileSync, writeFileSync } from "node:fs";

const OUT = new URL("../events.json", import.meta.url);
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36";

const EB_SLUGS = [
  // ca--newhall and ca--canyon-country don't exist on Eventbrite (404) —
  // those venues surface under the santa-clarita search anyway.
  { slug: "ca--santa-clarita", pages: 8 },
  { slug: "ca--valencia", pages: 3 },
  { slug: "ca--stevenson-ranch", pages: 3 },
  { slug: "ca--castaic", pages: 3 },
];
const EB_MAX = 30;        // Eventbrite events kept (after filters)
const EB_ENRICH = 45;     // max event pages fetched for prices
const LIB_DAYS = 21;      // how many days of library programs to pull
const LIB_MAX = 25;       // unique library programs kept (after recurring collapse)
const LOCALIST_HOST = "calendar.santaclarita.gov"; // official City of Santa Clarita calendar (Localist)
const LOCALIST_MAX = 80;  // events kept after a repeating one is folded into a single entry
const LOCALIST_PAGES = 6; // the calendar answers 100 listings a page; 60 days runs to about 3
const WINDOW_DAYS = 60;   // how far ahead to look (Eventbrite)
const PAC_HOST = "pac.canyons.edu";  // Santa Clarita Performing Arts Center at COC
const PAC_NAME = "Santa Clarita Performing Arts Center";
const PAC_WINDOW_DAYS = 365;         // the PAC announces a whole season at once (~6 shows/yr),
                                     // so a 60-day window would show almost none of it
const SCV = /santa clarita|valencia|newhall|saugus|canyon country|castaic|stevenson ranch|agua dulce|val verde/i;
// Mass-posted corporate training-mill listings — not real community events.
const SPAM = /six sigma|\bpmp\b|\bcapm\b|\bcissp\b|\bcbap\b|\bitil\b|\bscrum\b|certification|bootcamp|classroom training|(\d+|one|two|half)[- ]day (workshop|training|technique)|training course|certified data analyst|business analyt|project management/i;
// Mill listings often stuff a non-SCV city into the title while faking an SCV venue.
const WRONG_CITY = /\b(palmdale|lancaster|burbank|glendale|northridge|sylmar|san fernando|pasadena|van nuys)\b/i;

const AUDIENCES = [
  { key: "toddlers", rx: /\btoddlers?\b|\bpre-?school(ers)?\b|\bpre-?k\b|story ?time|\btiny tots?\b|little ones|mommy (&|and) me|\bages? 0\b|\bbab(y|ies)\b/i },
  { key: "kids", rx: /\bkids?\b|\bchild(ren)?\b|\bfamily\b|\byouth\b|\bjunior\b|\bjr\.?\b|elementary|\btweens?\b|summer camp|\bcamps?\b|face ?paint|storybook|\bages? [4-9]\b/i },
  { key: "teens", rx: /\bteens?\b|\bteenagers?\b|high school|\bages? 1[3-7]\b/i },
  { key: "adults", rx: /\b21\s*\+|\b18\s*\+|\badult'?s?\b|\bwine(ry)?\b|\bbeer\b|brew(ing|ery|s)?|taproom|distillery|\bpub\b|tavern|cocktail|comedy|stand-?up|nightlife|singles|networking|happy hour|bar crawl|\bcasino\b/i },
];
function classify(text) {
  const hits = AUDIENCES.filter((a) => a.rx.test(text)).map((a) => a.key);
  return hits.length ? hits : ["everyone"];
}
// Someone hosting at home lists their street address as the "venue" (on
// Eventbrite, and on the City calendar too). The site keeps home addresses off
// its pages, so show just the city; the event's own page still has the details.
// The address may run on into a unit, city, state or ZIP ("... Rd Santa Clarita CA 91350, USA").
const STREET_ADDRESS = new RegExp(
  "^\\d+\\s+[\\w .'-]*\\b(ave(nue)?|st(reet)?|r(oa)?d|dr(ive)?|lane|ln|way|c(our)?t|pl(ace)?|blvd|boulevard|cir(cle)?|terr(ace)?|pkwy|parkway|trail|tr|hwy|highway)\\b\\.?" +
  "(\\s*(,|#|\\b(suite|ste|unit|apt)\\b).*|\\s.*\\b(CA|California|\\d{5})\\b.*)?$", "i");
// A venue typed in capitals ("KEN AND JOES POWERSPORTS") shouts next to the rest.
const VENUE_ACRONYM = /^(SCV|COC|YMCA|VFW|UMC|AMC|LA|CA|USA|DJ|BBQ|II|III|IV)$/;
function venueName(v) {
  v = String(v || "").trim();
  if (!v || STREET_ADDRESS.test(v)) return null;
  if (v.length > 6 && !/[a-z]/.test(v)) {
    v = v.split(/\s+/).map((w, i) => VENUE_ACRONYM.test(w) ? w
      : i && /^(AND|OF|THE|AT|IN|FOR)$/.test(w) ? w.toLowerCase()
      : w.charAt(0) + w.slice(1).toLowerCase()).join(" ");
  }
  return v;
}
// The City calendar's price box is free text, and a bare number there is dollars:
// "115", "25 General / 20 Students Seniors".
function tidyCost(c) {
  c = String(c || "").trim();
  if (!c || c.includes("$") || !/^\d/.test(c)) return c || null;
  return c.replace(/(^|\/\s*|,\s*)(\d+(?:\.\d{2})?)(?=\s|$|[\/,–-])/g, "$1$$$2");
}
function decode(s) {
  return String(s)
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"').replace(/&#039;|&apos;/g, "'").replace(/&nbsp;/g, " ")
    .trim();
}

async function get(url) {
  const res = await fetch(url, {
    headers: { "User-Agent": UA, Accept: "text/html,*/*", "Accept-Language": "en-US,en;q=0.9" },
    redirect: "follow",
    signal: AbortSignal.timeout(25000),
  });
  if (!res.ok) throw new Error("HTTP " + res.status);
  return res.text();
}
function serverData(html) {
  const m =
    html.match(/window\.__SERVER_DATA__\s*=\s*(\{[\s\S]*?\});\s*<\/script>/) ||
    html.match(/window\.__SERVER_DATA__\s*=\s*(\{[\s\S]*?\});/);
  return m ? JSON.parse(m[1]) : null;
}
// YYYY-MM-DD in Los Angeles time, offset by N days
function laDate(offsetDays = 0) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Los_Angeles", year: "numeric", month: "2-digit", day: "2-digit" })
    .format(new Date(Date.now() + offsetDays * 86400000));
}

/* ---------------- Source 1: Eventbrite (six SCV city searches) ---------------- */
async function fetchEventbrite() {
  const seen = new Map();
  let pagesOk = 0;
  for (const { slug, pages } of EB_SLUGS) {
    for (let p = 1; p <= pages; p++) {
      try {
        const html = await get(`https://www.eventbrite.com/d/${slug}/all-events/?page=${p}`);
        const results = serverData(html)?.search_data?.events?.results || [];
        pagesOk++;
        for (const e of results) {
          if (!e || e.is_online_event || e.is_cancelled) continue;
          const city = e.primary_venue?.address?.localized_area_display || "";
          if (!SCV.test(city)) continue;
          if (SPAM.test(e.name || "") || WRONG_CITY.test(e.name || "")) continue;
          const id = e.eventbrite_event_id || e.id || e.url;
          if (!id || seen.has(id)) continue;
          seen.set(id, {
            title: (e.name || "").trim(),
            url: e.url,
            start: e.start_date && e.start_time ? `${e.start_date}T${e.start_time}` : e.start_date,
            venue: venueName(e.primary_venue?.name),
            city: city.replace(/,\s*CA\s*$/i, "").trim().replace(/\b\w/g, (c) => c.toUpperCase()),
            free: null,
            price: null,
            audience: classify([e.name, e.summary, (e.tags || []).map((t) => t.display_name).join(" ")].join(" ")),
            source: "Eventbrite",
          });
        }
        if (results.length === 0) break;
      } catch (err) {
        console.error(`eventbrite ${slug} p${p}:`, String(err).slice(0, 100));
        if (p === 1) break; // slug entirely failing — don't hammer
      }
    }
  }

  // "Today" must be the LA calendar day, not the runner's. Event starts are LA
  // wall-clock strings; on a UTC runner, runner-midnight rolls over at 5pm PT and
  // used to drop the rest of the evening's events from the feed.
  const today = new Date(laDate(0) + "T00:00:00");
  const maxT = today.getTime() + WINDOW_DAYS * 86400000;
  let events = [...seen.values()]
    .filter((e) => { const t = new Date(e.start).getTime(); return t >= today.getTime() && t <= maxT; })
    .sort((a, b) => (a.start < b.start ? -1 : 1))
    .slice(0, EB_ENRICH);

  // enrich with price from each event page
  const fmtMoney = (n) => (Number.isInteger(n) ? String(n) : n.toFixed(2));
  async function enrich(e) {
    try {
      const html = await get(e.url);
      const free = html.match(/"isFree":(true|false)/);
      const low = html.match(/"lowPrice":"([\d.]+)"/);
      const high = html.match(/"highPrice":"([\d.]+)"/);
      if (free) e.free = free[1] === "true";
      if (low) {
        const lo = parseFloat(low[1]);
        const hi = high ? parseFloat(high[1]) : lo;
        if (lo === 0 && hi === 0) e.free = true;
        else {
          e.price = hi > lo ? `$${fmtMoney(lo)}–$${fmtMoney(hi)}` : `$${fmtMoney(lo)}`;
          if (e.free === null) e.free = false;
        }
      }
      if (e.free && !e.price) e.price = "Free";
    } catch { /* leave price unknown — UI shows a tickets link */ }
  }
  const queue = [...events];
  await Promise.all(Array.from({ length: 4 }, async () => { while (queue.length) await enrich(queue.shift()); }));

  // drop listings whose cheapest ticket is over $400 (corporate trainings), then cap
  events = events.filter((e) => {
    if (!e.price) return true;
    const lo = parseFloat((e.price.match(/[\d.]+/) || [0])[0]);
    return lo <= 400;
  }).slice(0, EB_MAX);

  return { events, pagesOk };
}

/* ---------------- Source 2: Santa Clarita Public Library calendar ---------------- */
function parseLibTime(t) {
  const m = (t || "").match(/(\d{1,2}):(\d{2})\s*(am|pm)/i);
  if (!m) return "";
  let h = +m[1] % 12;
  if (/pm/i.test(m[3])) h += 12;
  return String(h).padStart(2, "0") + ":" + m[2];
}
function mapLibGroups(groups, title) {
  const set = new Set();
  for (const g of groups) {
    const s = g.toLowerCase();
    if (/bab|toddler|preschool|early|storytime/.test(s)) set.add("toddlers");
    if (/kid|school age|tween|child|storytime|family/.test(s)) set.add("kids");
    if (/teen/.test(s)) set.add("teens");
    if (/adult|senior/.test(s)) set.add("adults");
  }
  return set.size ? [...set] : classify(title);
}
function parseLibraryDay(html, date) {
  const out = [];
  for (const c of html.split('<article class="event-card').slice(1)) {
    if (/cancell/i.test(c)) continue;
    // A holiday closing ("New Year's Eve, 1:00pm–8:00pm, Some Branches") sits in the
    // same feed as the programs. It is a notice that the doors are shut, not an event.
    if (/^[^>]*node--type-lc-closing/.test(c)) continue;
    const link = c.match(/href="(\/event\/[^"]+)"[^>]*class="lc-event__link"[^>]*>\s*([^<]+)/);
    if (!link) continue;
    const time = (c.match(/lc-event-info-item--time"\s*>\s*([^<]+)</) || [])[1] || "";
    const branch = decode(((c.match(/lc-event-info__item--categories"\s*>\s*([^<]+)</) || [])[1] || ""));
    const groups = [...c.matchAll(/This event is in the "([^"]+)" group/g)].map((m) => m[1]);
    const startTime = parseLibTime(time);
    const title = decode(link[2]);
    out.push({
      title,
      url: "https://santaclarita.librarycalendar.com" + link[1],
      start: date + (startTime ? `T${startTime}` : ""),
      venue: branch || "Santa Clarita Public Library",
      city: "Santa Clarita",
      free: true,
      price: "Free",
      audience: mapLibGroups(groups, title),
      source: "SC Library",
    });
  }
  return out;
}
async function fetchLibrary() {
  const all = [];
  let daysOk = 0;
  for (let i = 0; i < LIB_DAYS; i++) {
    const date = laDate(i);
    try {
      const html = await get(`https://santaclarita.librarycalendar.com/events/feed/html?_wrapper_format=lc_calendar_feed&current_date=${date}&ongoing_events=hide`);
      all.push(...parseLibraryDay(html, date));
      daysOk++;
    } catch (err) {
      console.error(`library ${date}:`, String(err).slice(0, 90));
      if (i === 0) break; // endpoint down/blocked — don't hammer 21 times
    }
  }
  // Collapse recurring programs (same title + branch — weekly storytimes etc.)
  // into one entry carrying the earliest upcoming date and a repeat count.
  const groups = new Map();
  for (const e of all) {
    const k = e.title.toLowerCase().replace(/\W+/g, " ").trim() + "|" + (e.venue || "");
    if (!groups.has(k)) { e.dates = [e.start]; groups.set(k, e); }
    else { const g = groups.get(k); g.dates.push(e.start); g.repeats = g.dates.length - 1; }
  }
  return { events: [...groups.values()].slice(0, LIB_MAX), daysOk };
}

/* ---------------- LA County Library: the Castaic and Stevenson Ranch branches ----------------
   The City runs its own three libraries (above); these two belong to the County.
   The County's events site fills its calendar from one JSON address that takes a
   first day, a number of days and the branches wanted, and answers with the
   library's own age labels. */
const LACO = "https://visit.lacountylibrary.org";
const LACO_BRANCHES = { 2711: "Castaic", 2773: "Stevenson Ranch" };   // the site's id for a branch -> its town
const LACO_DAYS = 30;     // one request covers the whole stretch
const LACO_MAX = 20;      // programs kept, after a repeating one is folded into a single entry

function countyAudience(ages, title) {
  const set = new Set();
  for (const a of ages) {
    const s = String(a).toLowerCase();
    if (/bab|toddler|preschool/.test(s)) set.add("toddlers");
    if (/child|kid|tween|famil/.test(s)) set.add("kids");
    if (/teen/.test(s)) set.add("teens");
    if (/adult|senior/.test(s)) set.add("adults");
  }
  return set.size ? [...set] : classify(title);   // "All Ages" carries no label of its own
}
function parseCountyLibrary(list, today) {
  const groups = new Map();
  for (const e of list) {
    const town = e && LACO_BRANCHES[e.location_id];   // checked here too: the site ignores a branch id it doesn't know
    const when = String((e && e.event_start) || "").match(/^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2})/);
    if (!town || !e.title || !when || when[1] < today) continue;
    // `changed` is the site's "Cancelled" banner.
    if (+e.changed || +e.private_event || /cancel/i.test(e.title)) continue;
    const kind = String(e.sub_title || "");
    if (/virtual|online/i.test(kind) && !/in[- ]?person/i.test(kind)) continue;
    const title = decode(e.title).replace(/\s+/g, " ");
    const venue = decode(e.location || `${town} Library`);
    const start = `${when[1]}T${when[2]}`;
    const k = title.toLowerCase().replace(/\W+/g, " ").trim() + "|" + venue;
    if (groups.has(k)) { groups.get(k).dates.push(start); continue; }
    const cost = parseFloat(e.registration_cost) || 0;
    const ages = Array.isArray(e.agesArray) ? e.agesArray : String(e.ages || "").split(",");
    groups.set(k, {
      title,
      url: /^https:\/\/visit\.lacountylibrary\.org\/event\/\d+$/.test(e.url || "") ? e.url : `${LACO}/event/${e.id}`,
      start,
      venue,
      city: town,
      free: !cost,
      price: cost ? "$" + (Number.isInteger(cost) ? cost : cost.toFixed(2)) : "Free",
      audience: countyAudience(ages, title),
      source: "LA County Library",
      dates: [start],
    });
  }
  return [...groups.values()].map((g) => {
    g.dates = [...new Set(g.dates)].sort();
    g.start = g.dates[0];
    if (g.dates.length > 1) g.repeats = g.dates.length - 1;
    return g;
  }).sort((a, b) => (a.start < b.start ? -1 : 1)).slice(0, LACO_MAX);
}
async function fetchCountyLibrary() {
  let events = [], ok = false;
  try {
    const today = laDate(0);
    const req = { private: false, date: today, days: LACO_DAYS, locations: Object.keys(LACO_BRANCHES), ages: [], types: [] };
    const res = await fetch(`${LACO}/eeventcaldata?event_type=0&req=${encodeURIComponent(JSON.stringify(req))}`, {
      headers: { "User-Agent": UA, Accept: "application/json" },
      signal: AbortSignal.timeout(25000),
    });
    if (!res.ok) throw new Error("HTTP " + res.status);
    const list = await res.json();
    if (!Array.isArray(list)) throw new Error("not a list of events");
    events = parseCountyLibrary(list, today);
    ok = true;
  } catch (err) {
    console.error("county library:", String(err).slice(0, 100));
  }
  return { events, ok };
}

/* ---------------- City of Santa Clarita calendar (Localist JSON) ---------------- */
// The calendar lists every occurrence as its own entry, soonest first, 100 to a
// page. Reading one page and keeping 30 entries kept about five days of daily
// classes and nothing later, so the pages are all read and a repeating event is
// folded into one entry that carries its dates.
async function fetchLocalist() {
  const groups = new Map();
  let ok = false;
  try {
    for (let page = 1; page <= LOCALIST_PAGES; page++) {
      const res = await fetch(`https://${LOCALIST_HOST}/api/2/events?days=${WINDOW_DAYS}&pp=100&page=${page}`, {
        headers: { "User-Agent": UA, Accept: "application/json" },
        signal: AbortSignal.timeout(25000),
      });
      if (!res.ok) throw new Error("HTTP " + res.status);
      const j = await res.json();
      for (const wrap of (j.events || [])) {
        const e = wrap && wrap.event;
        if (!e || !e.title || e.status === "cancelled") continue;
        const insts = (e.event_instances || [])
          .map((i) => i.event_instance && i.event_instance.start)
          .filter(Boolean).map((s) => s.slice(0, 16));
        if (!insts.length) continue;
        const title = e.title.trim(), venue = venueName(e.location_name);
        const k = title.toLowerCase().replace(/\W+/g, " ").trim() + "|" + (venue || "");
        if (groups.has(k)) { groups.get(k).dates.push(...insts); continue; }
        const filters = ((e.filters && e.filters.event_calendar) || []).map((f) => f.name).join(" ");
        const cost = tidyCost(e.ticket_cost);
        groups.set(k, {
          title,
          url: e.localist_url || `https://${LOCALIST_HOST}/event/${e.urlname}`,
          start: insts[0],
          dates: insts,
          repeats: 0,
          venue,
          city: "Santa Clarita",
          free: !!e.free,
          price: e.free ? "Free" : (cost || null),
          audience: classify([e.title, e.description_text, filters, e.location_name].join(" ")),
          source: "City of Santa Clarita",
        });
      }
      if (!j.page || !(page < j.page.total)) break;
    }
    // Only a complete read replaces the last good list.
    ok = true;
  } catch (err) {
    console.error("localist:", String(err).slice(0, 100));
  }
  const events = [...groups.values()].map((g) => {
    g.dates = [...new Set(g.dates)].sort();
    g.start = g.dates[0];
    g.repeats = g.dates.length - 1;
    return g;
  }).sort((a, b) => (a.start < b.start ? -1 : 1));
  return { events: events.slice(0, LOCALIST_MAX), ok };
}


/* ---------------- Santa Clarita Performing Arts Center (COC) ----------------
   The PAC publishes its season on one small server-rendered page with no feed,
   no API and no ld+json — the kind of venue the structured feeds never reach.
   Only ~6 shows a year, so this is cheap and stable to parse. */
const PAC_MON = { jan:0,feb:1,mar:2,apr:3,may:4,jun:5,jul:6,aug:7,sep:8,sept:8,oct:9,nov:10,dec:11 };

function pacText(s) {
  return s.replace(/<br\s*\/?>/gi, " — ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&#8217;|&rsquo;/g, "'")
    .replace(/&#[0-9]+;/g, " ")
    .replace(/\s+/g, " ").replace(/\s+—\s+$/, "").trim();
}
// Their titles are set in all caps for the poster design. Left as-is they shout
// next to every other event in the feed.
function pacTitleCase(t) {
  if (!/[a-z]/.test(t.replace(/\d+s\b/g, ""))) {
    t = t.toLowerCase().replace(/(^|[\s—:!'"(])([a-z])/g, (m, a, b) => a + b.toUpperCase());
  }
  return t.replace(/\s*—\s*/g, ": ").replace(/:\s*:/g, ":").trim();
}

// Organizers' slips that read badly next to every other event: a listing template's
// leftover "1. Event title" in front of the real name (seen on Eventbrite, Nov 2026),
// and titles typed in all caps. A few acronyms stay capitalized.
function tidyTitle(t) {
  t = String(t || "").replace(/^\s*\d+\.\s*event title\b[\s:–-]*/i, "").trim();
  if (/[a-z]/.test(t.replace(/\d+s\b/g, ""))) return t;
  return pacTitleCase(t).replace(/\b(Scv|Coc|Dj|Nye|Pta|Ymca|Usa)\b/g, (m) => m.toUpperCase());
}

async function fetchPac() {
  const events = [];
  let ok = false;
  try {
    const r = await fetch(`https://${PAC_HOST}/shows/`, { headers: { "User-Agent": UA } });
    if (!r.ok) throw new Error("HTTP " + r.status);
    const html = await r.text();
    ok = true;
    const today = new Date(laDate(0) + "T00:00:00");
    const maxT = today.getTime() + PAC_WINDOW_DAYS * 86400000;

    // Each show is a poster <a href="slug.php"> followed by its <h2> title and a
    // line like "Friday, Sept. 18, 2026 | 8 p.m. | Main Stage".
    const parts = html.split(/<a\s+href="(?!http)([a-z0-9-]+\.php)"/i);
    for (let i = 1; i < parts.length; i += 2) {
      const slug = parts[i], chunk = parts[i + 1] || "";
      const h2 = chunk.match(/<h2[^>]*>([\s\S]*?)<\/h2>/i);
      if (!h2) continue;
      const title = pacTitleCase(pacText(h2[1]));
      if (!title) continue;
      const after = pacText(chunk.slice(h2.index + h2[0].length, h2.index + h2[0].length + 1500));
      const dm = after.match(/([A-Za-z]{3,9})\.?\s+(\d{1,2}),\s*(\d{4})/);
      if (!dm) continue;
      const key = dm[1].toLowerCase();
      const mo = PAC_MON[key.slice(0, 4)] ?? PAC_MON[key.slice(0, 3)];
      if (mo == null) continue;
      // Matinees are written "12 & 4 p.m." — two separate showings sharing one
      // am/pm. Emit both; the events page collapses same-day showings of the
      // same title into a single "12 PM to 4 PM · 2 times" row.
      const day = `${dm[3]}-${String(mo + 1).padStart(2, "0")}-${String(dm[2]).padStart(2, "0")}`;
      const t = new Date(day + "T00:00:00").getTime();
      if (isNaN(t) || t < today.getTime() || t > maxT) continue;

      const tm = after.match(/(\d{1,2}(?::\d{2})?(?:\s*&\s*\d{1,2}(?::\d{2})?)*)\s*(a\.?m\.?|p\.?m\.?)/i);
      const times = [];
      if (tm) {
        const pm = /p/i.test(tm[2]);
        for (const clock of tm[1].split("&")) {
          const [hh, mm] = clock.trim().split(":");
          let h = +hh;
          if (pm && h < 12) h += 12;
          if (!pm && h === 12) h = 0;
          if (h >= 0 && h <= 23) times.push("T" + String(h).padStart(2, "0") + ":" + (mm || "00"));
        }
      }
      for (const time of times.length ? times : [""]) {
        events.push({
          title,
          url: `https://${PAC_HOST}/shows/${slug}`,
          start: day + time,
          venue: PAC_NAME,
          city: "Santa Clarita",
          free: false,
          price: null,                     // ticket prices live on each show page
          audience: classify(title + " concert show theater performing arts"),
          source: "SC Performing Arts Center",
        });
      }
    }
  } catch (err) {
    console.error("pac:", String(err).slice(0, 100));
  }
  return { events, ok };
}

/* ---------------- Local stages: Canyon Theatre Guild and ESCAPE Theatre ----------------
   Neither company's shows are on the City calendar. Both sell tickets through
   Arts People: its listing page names the productions on sale, and each show
   page names every performance left, with the year. So a production appears
   here when its tickets go on sale and leaves after its last night. */
const AP = "https://app.arts-people.com/index.php";
const STAGES = [
  { code: "ctg", source: "Canyon Theatre Guild", venue: "Canyon Theatre Guild", city: "Newhall" },
  { code: "escap", source: "ESCAPE Theatre", venue: null, city: "Santa Clarita" },   // it rents a hall; the page says which
];
const STAGE_SHOWS = 6;    // productions read per company (one or two are on sale at a time)

function parseStageShow(html, stage, id, today) {
  const block = (html.match(/id="show_text"[^>]*>([\s\S]*?)<\/span>\s*<\/DIV>/i) || [])[1] || "";
  const title = decode(((block.match(/<(strong|h1|h2)\b[^>]*>([\s\S]*?)<\/\1>/i) || [])[2] || "").replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ");
  // Each performance is a link that reads "Sat, Dec 19th, 2026 at 2:00 pm".
  const dates = [...html.matchAll(/>\s*(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun), ([A-Za-z]{3}) (\d{1,2})(?:st|nd|rd|th), (\d{4}) at (\d{1,2}):(\d{2}) (am|pm)\s*</gi)]
    .map((m) => {
      const mo = PAC_MON[m[1].toLowerCase()];
      if (mo == null) return null;
      const h = (+m[4] % 12) + (/pm/i.test(m[6]) ? 12 : 0);
      return `${m[3]}-${String(mo + 1).padStart(2, "0")}-${String(m[2]).padStart(2, "0")}T${String(h).padStart(2, "0")}:${m[5]}`;
    }).filter((d) => d && d.slice(0, 10) >= today);
  if (!title || !dates.length) return null;
  const text = decode(html.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ");
  // Ticket prices, not the few-dollar handling fee printed beside them.
  const dollars = (text.match(/\$\d+(?:\.\d\d)?/g) || []).map((d) => parseFloat(d.slice(1))).filter((n) => n >= 5);
  const lo = Math.min(...dollars), hi = Math.max(...dollars);
  const money = (n) => "$" + (Number.isInteger(n) ? n : n.toFixed(2));
  const ds = [...new Set(dates)].sort();
  return {
    title,
    url: `${AP}?show=${id}`,
    start: ds[0],
    ...(ds.length > 1 ? { dates: ds, repeats: ds.length - 1 } : {}),
    venue: /performing arts center/i.test(block) ? PAC_NAME : stage.venue,
    city: stage.city,
    free: false,
    price: dollars.length ? (hi > lo ? `${money(lo)}–${money(hi)}` : money(lo)) : null,
    audience: classify(title),
    source: stage.source,
  };
}
async function fetchStages() {
  const events = [], failed = [];
  const today = laDate(0);
  for (const stage of STAGES) {
    try {
      const listing = await get(`${AP}?ticketing=${stage.code}`);
      const ids = [...new Set([...listing.matchAll(/href="[^"]*[?&]show=(\d+)"/gi)].map((m) => m[1]))].slice(0, STAGE_SHOWS);
      const mine = [];
      for (const id of ids) {
        const show = parseStageShow(await get(`${AP}?show=${id}`), stage, id, today);
        if (show) mine.push(show);
      }
      events.push(...mine);   // only a company read to the end replaces its last good list
    } catch (err) {
      console.error(`${stage.source}:`, String(err).slice(0, 100));
      failed.push(stage.source);
    }
  }
  return { events, failed };
}

/* ---------------- Valencia Town Center (the mall) ----------------
   Store events and giveaways (Lush workshops, grand openings) plus the mall's
   own happenings (Mall-o-Ween trick-or-treating, Santa's arrival, pet
   adoptions). The page is server-rendered with its data embedded as
   __NEXT_DATA__, so one fetch gets every event with exact times. */
const VTC = "https://www.valenciatowncenter.com";
const VTC_MAX_RUN_DAYS = 21;   // a pumpkin patch open all month, or a coat drive, isn't a day to show up

// "2026-10-31T23:00:00.000000Z" -> "2026-10-31T16:00" in Los Angeles time
function laStamp(iso) {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: "America/Los_Angeles", year: "numeric", month: "2-digit",
    day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date(iso)).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
}

async function fetchTownCenter() {
  const events = [];
  let ok = false;
  try {
    const html = await get(VTC + "/events");
    const m = html.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/);
    const list = m && JSON.parse(m[1])?.props?.pageProps?.sectionsData?.events_list_container?.events;
    if (!Array.isArray(list)) throw new Error("event data not found on the page");
    ok = true;
    const today = laDate(0);
    for (const w of list) {
      const e = w && w.event;
      if (!e || !e.title || !e.url) continue;
      const title = decode(e.title).replace(/\s+/g, " ").trim();
      const text = decode(String(e.body || "").replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ");
      // A ribbon cutting is a ceremony for the business, not something to bring the kids to.
      if (/grand opening|ribbon[- ]cutting/i.test(title + " " + text) && !/\bfree\b|giveaway|gift/i.test(text)) continue;
      const o = e.occurrence || {};
      let start = null, dates = null;
      if (o.starts_at) start = laStamp(o.starts_at);
      else if (o.start_date && o.end_date) {
        const days = [];
        for (let d = new Date(o.start_date + "T12:00:00Z"); d <= new Date(o.end_date + "T12:00:00Z"); d = new Date(d.getTime() + 86400000)) days.push(d.toISOString().slice(0, 10));
        if (!days.length || days.length > VTC_MAX_RUN_DAYS) continue;
        dates = days.filter((d) => d >= today);
        if (!dates.length) continue;
        start = dates[0];
      }
      if (!start || start.slice(0, 10) < today) continue;
      // The price is a dollar amount that isn't a fee or donation (a pet adoption
      // day's "$20 licensing fee" is for adopters, not for walking in).
      const dollars = [...text.matchAll(/\$\s?\d[\d,.]*/g)]
        .find((d) => !/fee|deposit|donat/i.test(text.slice(Math.max(0, d.index - 30), d.index + d[0].length + 25)));
      const free = /\bfree\b/i.test(text) && !dollars && !/ticket/i.test(text);
      const store = w.store && w.store.name ? decode(w.store.name) : null;
      events.push({
        title,
        url: `${VTC}/${String(e.url).replace(/^\//, "")}`,
        start,
        ...(dates && dates.length > 1 ? { dates, repeats: dates.length - 1 } : {}),
        venue: store && store !== "Santa Claus" ? `${store}, Valencia Town Center` : "Valencia Town Center",
        city: "Valencia",
        free,
        price: free ? "Free" : (dollars ? dollars[0].replace(/\s/g, "") : null),
        audience: classify(title + " " + text),
        source: "Valencia Town Center",
      });
    }
  } catch (err) {
    console.error("town center:", String(err).slice(0, 100));
  }
  return { events, ok };
}

/* ---------------- Neighbor tips (event-tips.json, hand-maintained) ----------------
   Outside events that no feed carries, passed along by a neighbor: a store
   freebie from an email, a one-off at a local shop. Same checks as everything
   else: a real link, a Santa Clarita Valley place, and a date that hasn't passed. */
function readTips() {
  let list = [];
  try { list = JSON.parse(readFileSync(new URL("../event-tips.json", import.meta.url), "utf8")).events || []; }
  catch (err) { console.error("tips:", String(err).slice(0, 100)); return []; }
  const today = laDate(0);
  const DATE = /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2})?$/;
  return list.map((e) => {
    if (!e || !e.title || !/^https:\/\//.test(e.url || "") || !SCV.test(`${e.venue || ""} ${e.city || ""}`)) return null;
    // One date in `start`, or every date of a run in `dates`. The ones already past drop off.
    const ds = (Array.isArray(e.dates) && e.dates.length ? e.dates : [e.start])
      .filter((s) => DATE.test(s || "") && s.slice(0, 10) >= today).sort();
    if (!ds.length) return null;
    return {
      title: String(e.title).trim(), url: e.url, start: ds[0],
      ...(ds.length > 1 ? { dates: ds, repeats: ds.length - 1 } : {}),
      venue: e.venue || null, city: e.city || "Santa Clarita",
      free: !!e.free, price: e.free ? "Free" : (e.price || null),
      audience: Array.isArray(e.audience) && e.audience.length ? e.audience : classify(e.title),
      source: "Neighbor tip",
    };
  }).filter(Boolean);
}

/* ---------------- merge, dedupe, write ---------------- */
const [eb, lib, co, loc, pac, st, vtc] = await Promise.all([fetchEventbrite(), fetchLibrary(), fetchCountyLibrary(), fetchLocalist(), fetchPac(), fetchStages(), fetchTownCenter()]);
const tips = readTips();
console.log(`eventbrite: ${eb.events.length} (${eb.pagesOk} pages) | library: ${lib.events.length} (${lib.daysOk}/${LIB_DAYS} days) | county library: ${co.events.length} (${co.ok ? "ok" : "FAILED"}) | city: ${loc.events.length} (${loc.ok ? "ok" : "FAILED"}) | PAC: ${pac.events.length} (${pac.ok ? "ok" : "FAILED"}) | stages: ${st.events.length} (${st.failed.length ? "FAILED: " + st.failed.join(", ") : "ok"}) | town center: ${vtc.events.length} (${vtc.ok ? "ok" : "FAILED"}) | tips: ${tips.length}`);

let old = null;
try { old = JSON.parse(readFileSync(OUT, "utf8")); } catch {}

if (eb.pagesOk === 0 && lib.daysOk === 0 && !co.ok && !loc.ok && !pac.ok && st.failed.length === STAGES.length && !vtc.ok) {
  console.error("All sources failed; keeping last good file.");
  process.exit(0);
}

// Per-source fallback: if ONE source failed entirely (e.g. Eventbrite 405-blocks
// GitHub runner IPs while the library still answers), carry forward that
// source's still-upcoming events from the previous file instead of wiping them.
const cutoff = new Date(laDate(0) + "T00:00:00");  // LA midnight, not runner midnight
function carryForward(source) {
  if (!old || !Array.isArray(old.events)) return [];
  // An event with several dates stays while one of them is still ahead, and
  // starts from the next one.
  const ahead = (s) => new Date(s).getTime() >= cutoff.getTime();
  const kept = old.events.filter((e) => e.source === source).map((e) => {
    if (!(e.dates && e.dates.length)) return ahead(e.start) ? e : null;
    const ds = e.dates.filter(ahead).sort();
    if (!ds.length) return null;
    const out = { ...e, start: ds[0], dates: ds };
    if (ds.length > 1 || "repeats" in e) out.repeats = ds.length - 1;
    return out;
  }).filter(Boolean);
  console.error(`${source} fetch failed — carrying forward ${kept.length} previous events.`);
  return kept;
}
// venueName() again on carried-forward Eventbrite events, which predate it.
const ebEvents = (eb.pagesOk === 0 ? carryForward("Eventbrite") : eb.events).map((e) => ({ ...e, venue: venueName(e.venue) }));
const libEvents = lib.daysOk === 0 ? carryForward("SC Library") : lib.events;
const coEvents = !co.ok ? carryForward("LA County Library") : co.events;
const locEvents = !loc.ok ? carryForward("City of Santa Clarita") : loc.events;
const pacEvents = !pac.ok ? carryForward("SC Performing Arts Center") : pac.events;
const stEvents = [...st.events, ...st.failed.flatMap((source) => carryForward(source))];
// The mall's events often sit on the City calendar too, under a longer title
// ("Circus Vargas" / "Circus Vargas: Masquerade"), so the mall's copy is kept
// only when no other feed already has that event on one of its days.
const normTitle = (s) => String(s || "").toLowerCase().replace(/\b(the|a|an|at|of|in|and|valencia|town center)\b/g, " ").replace(/\W+/g, " ").trim();
const daysOf = (e) => (e.dates && e.dates.length ? e.dates : [e.start]).map((s) => String(s).slice(0, 10));
const others = [...ebEvents, ...libEvents, ...coEvents, ...locEvents, ...pacEvents, ...stEvents];
const vtcEvents = (!vtc.ok ? carryForward("Valencia Town Center") : vtc.events).filter((v) => {
  const vn = normTitle(v.title), vd = new Set(daysOf(v));
  return !others.some((o) => { const on = normTitle(o.title); return vn && on && (on.includes(vn) || vn.includes(on)) && daysOf(o).some((d) => vd.has(d)); });
});

const seen = new Set();
const events = [...ebEvents, ...libEvents, ...coEvents, ...locEvents, ...pacEvents, ...stEvents, ...vtcEvents, ...tips]
  .map((e) => ({ ...e, title: tidyTitle(e.title) }))
  .filter((e) => {
    const k = e.title.toLowerCase().replace(/\W+/g, " ").trim() + "|" + e.start;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  })
  .sort((a, b) => (a.start < b.start ? -1 : 1));

// Stamp when each event first appeared in the feed, so the site can badge
// "new since your last visit". Identity is title+venue (NOT start — recurring
// events roll their start forward and must not re-badge as new every week).
// Events already in the previous file inherit their old stamp, or that file's
// generatedAt if they predate this feature — only genuinely new arrivals get
// stamped with the current run time.
{
  const idOf = (e) => e.title.toLowerCase().replace(/\W+/g, " ").trim() + "|" + String(e.venue || "").toLowerCase();
  const prior = new Map();
  for (const e of (old && Array.isArray(old.events) ? old.events : [])) prior.set(idOf(e), e.added || (old && old.generatedAt) || null);
  const nowIso = new Date().toISOString();
  for (const e of events) {
    const was = prior.get(idOf(e));
    e.added = prior.has(idOf(e)) ? (was || nowIso) : nowIso;
  }
}

if (old && JSON.stringify(old.events) === JSON.stringify(events)) {
  console.log(`No content change (${events.length} events).`);
  process.exit(0);
}

writeFileSync(
  OUT,
  JSON.stringify(
    {
      generatedAt: new Date().toISOString(),
      note: "Attendable events in the Santa Clarita Valley, auto-built from Eventbrite, the Santa Clarita Public Library calendar, LA County Library's Castaic and Stevenson Ranch branches, the City of Santa Clarita calendar, the Performing Arts Center, the Canyon Theatre Guild and ESCAPE Theatre ticket pages and Valencia Town Center, plus neighbor tips (event-tips.json), by scripts/fetch-events.mjs. Listings belong to their organizers; details can change — always check the source link.",
      events,
    },
    null,
    2
  ) + "\n"
);
console.log(`Wrote ${events.length} events total.`);
