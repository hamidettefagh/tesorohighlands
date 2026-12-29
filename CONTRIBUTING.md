# Contributing

Thanks for being here. This site is built by neighbors, and help is genuinely welcome.

One thing to know up front, because it shapes everything below: **people rely on this
site during wildfires.** A bug on the fire page isn't a cosmetic problem, it's someone
getting the wrong answer to "do we need to leave?" That's why a few rules below are
firmer than you'd expect for a small community site.

## How to contribute

**You don't need any special access.** Fork the repo, make your change, open a pull
request. That's it.

1. Fork this repo (button in the top right on GitHub)
2. Make your change
3. Open a pull request describing what you changed and why
4. It gets reviewed and merged

Merging deploys to the live site within about a minute, so review is deliberate.

## Running it locally

No build step, no npm install, no framework. You need Node installed, then:

```
node server.js
```

Open http://localhost:3100. That's the whole setup.

**What won't work locally:** anything under `api/` (those are Vercel serverless
functions, so `/api/calfire` returns 404 locally). The page handles that gracefully,
but it means CAL FIRE acreage and containment won't appear until deployed. If you're
changing anything that depends on that data, verify it on the live site after merge.

**The weather feeds are dummies locally, and you can pick the weather.** Add
`?demo=storm` to a page's address (or `after`, `dry`, `wind`, `down`) and Weather and
Home draw that day: a storm in progress, the day after, a dry week in the rainy season,
a dry Santa Ana wind, or the rain feed failing. The scenarios are in `scripts/weather-demo-payloads.js`. Check
any change to those pages in each of them. A card that is one height in the rain and
another in the sun makes the page jump as it loads, on exactly the day people open it.

There are no tests. Verification is: load the page, open the browser console, confirm
no errors, and check the thing you changed actually behaves.

## Good first contributions

- Fixing wrong or outdated local info on **Living Here** (phone numbers, hours, links)
- Adding a local business or resource neighbors have recommended
- Typos, clearer wording, broken links anywhere
- Adding events to `community-events.json` (neighborhood events, not the auto-fed ones)
- Adding a store freebie or other outside event to `event-tips.json` (see the README for the fields)
- Accessibility improvements

## Please check with the owner first

These are load-bearing, and a well-meaning change can break them in ways that aren't
visible until a real emergency:

- `scripts/alert-watch.mjs` — decides what triggers a neighborhood alert
- The evacuation, fire-distance, or air-quality logic in `fire.html` / `nav.js`
- Anything in `.github/workflows/`
- `api/` — the serverless functions

## The rules that aren't obvious

These exist because each one was a real bug at some point.

**Anything a resident would notice goes in `updates.json`.**
That file is the "New on this site" list on the home page, and it's hand-maintained —
nothing writes it for you. If a change adds a feature, improves one, or corrects
information that was wrong, add a dated line for it in the same commit, newest first.
The home page shows the first three lines of the file, so keep it newest-first (Home
goes by position, not by date) and give every entry a real `YYYY-MM-DD`. One short
sentence per line, about twenty words: Home showed six long lines until 2026-11-22 and
they were the biggest block on the page.
Write it for a neighbor, not for a developer: what changed for them and where to find
it. Corrections count, and saying so out loud is the point — it's how people learn the
site is worth trusting. Internal refactors, dependency bumps and feed refreshes don't
belong there.

**Page styles must not reuse the shared class names.** `th.css` and `nav.js` style the
menu, status strip and footer on every page, so a page-level rule with the same class
name reaches them too. On 2026-11-22 the Living Here trash-holiday table's `.hol`
(`width:100%`) stretched the Holidays tab, which also used `hol`, and squeezed the rest
of the phone menu until "Weather" was cut off. Shared names now start with `th` or `tab`
(`.thnav`, `.thstrip`, `.tabhol`); keep page-only names clear of them.

**Reading text has three sizes, set once in `th.css`.** A sentence someone reads is
`var(--fs-read,15px)`, the note under it `var(--fs-note,13.5px)`, and the name on a row
`var(--fs-name,16px)`. Use them for new text instead of a number of your own (the size
after the comma covers a visitor whose browser still holds the old stylesheet). Labels,
chips, data tiles and the menu keep their own sizes. Bigger text wraps sooner, so after
changing a size, measure again every block whose loading height is held (Home's tiles
and "Coming up", the Fire page's quiet-day heights, Weather's cards, the Events feed).

**A new page is invisible to search engines until you tell them.**
`/holidays` had been live for four days when Search Console still said "URL is unknown
to Google": the sitemap is only re-read every few days. When you add a page that people
should be able to find: add it to `sitemap.xml`; once it is live run
`node scripts/indexnow.mjs /your-page` (Bing, DuckDuckGo and others); and ask the owner
to request indexing in Google Search Console (paste the URL into "Inspect any URL", then
"Request indexing"). Give the page a `<title>` that says what it is and where, in the
words people search with ("Tesoro Highlands", plus Valencia or Santa Clarita where it
fits): the title is the line people see in search results. Pages for residents only
(`/lights`, `/treats`, `/business`) stay `noindex` and out of the sitemap.

**Measure a page before you call it done.**
`node scripts/ux-probe.mjs http://localhost:3100/<page>` opens the page at phone width in
the light and dark themes and fails on what looking at a screenshot misses: text below
AA contrast, readable text under the 12.5px floor, controls under 40px, a missing focus
ring, sideways scroll, and how far the page jumps while it loads. It needs only Chrome.
It looks at what is on screen that day, so a page also has states it never sees (a fire
nearby, a weather alert, the weekend picks, an open map popup): when you change sizes,
read the page's styles for those too. It leaves alone what is not reading text: emoji
(their colours are their own), symbols with no letter or digit in them, and text that is
not drawn.
On 2026-11-19 it found a jump on every page (the nav and status strip arrived after the
first paint and pushed everything down ~150px) and four text sizes under the floor on
`/holidays`, after three rounds of screenshot review had passed them. `th.css` now holds
the nav's place before `nav.js` runs; if you change the nav's height, change those
placeholder heights with it and re-run the probe.

**Whatever arrives after the page has drawn needs its place held.**
The probe measures the jump the way a phone on a slow connection gets it: it holds back
scripts and data, so the page paints first and everything else lands late. (On localhost,
without that, data often beats the first paint and the same page reads 0 on one run and
0.3 on the next.) Three pages hold space for what comes later, and each says how in a
comment in its own styles:
- `/lights` has its "Opening the map…" box in the HTML from the start, at the size of
  the map and the blocks around it.
- `/events` keeps its jump chips and sections unseen, but taking up their space, until
  its lists have loaded and it knows whether a featured neighborhood event goes on top
  (`.evhold`). It then appears once, complete.
- `/fire` sizes its "Checking…" skeleton like an ordinary quiet day. Sizes only: a held
  block still says "Checking…" and never a result, and the rules switch themselves off at
  the first `render()`, so a failed feed still reads "unknown" exactly as before.

Those held sizes are measured numbers. If you change what one of those blocks usually
says or the size of its text, or add something near the top of a page that loads late,
run the probe at both widths (`node scripts/ux-probe.mjs <url>` and
`node scripts/ux-probe.mjs <url> 1100`).

**A failed feed is "unknown", never "all clear."**
If a data source doesn't load, the page must say so. It must never render silence as
good news. Look at how `live.ok` is used in `fire.html` — every feed tracks whether it
actually loaded, and the hero refuses to show a green all-clear unless every check
succeeded. Preserve that.

**One correction, two averaging windows — never two corrections.**
`/weather` reads `primary.aqiEpa` (60-minute average); Fire, Home "Air today," and
the nav strip read `primary.aqi` (10-minute). Both run the **same** EPA Oct 2021
five-segment correction, so the only thing that can differ is responsiveness:
10-min reacts faster as smoke arrives, 60-min is steadier under a graph.

Those windows are a deliberate choice and fine to keep. Two different *formulas*
were not: they briefly put AQI 99 "Moderate" on Fire and 137 "Unhealthy for
sensitive groups" on Weather for the same sensor at the same minute, growing to an
88-point spread in heavy smoke. If you touch `api/_epa.js`, both pages move
together — that is the point. Don't reintroduce a second formula.

**EPA correction unit test:** `node scripts/epa-correct.test.mjs` (no npm test runner).

**Business list test:** `node scripts/business.test.mjs` runs the submission and approval
flow: nothing is public until approved, private details never reach the public list,
home addresses are refused, and the limits hold.

**Power test:** `node scripts/power.test.mjs` covers the live power endpoint and the
neighbor check-ins: how they're counted, when they say "back for most of us", and the
limits.

**Alert bot shutoff test:** `node scripts/alert-watch.test.mjs` covers SCE's shutoff steps,
which shutoff counts as ours (by place, not name), and that a shutoff nearby is never
reported as ours.

**Evacuation zone test:** `node scripts/evac-zone.test.mjs` replays the Hughes Fire (Jan 2025)
with the official zone boundaries through all three copies of the "is this our zone?" check,
and fails if their copies of the street points or the home point drift apart.

**Treat map test:** `node scripts/treats.test.mjs` covers the Halloween map's code check,
who can change which pin, the limits, and the season edges. The holiday lights map shares
that handler (`api/_pins.js`); `node scripts/lights.test.mjs` covers what differs: its
choices, its Nov 1 to New Year's Day season, and that the two maps never see each other's pins.

**Fire status ladder test:** `node scripts/fire-status.test.mjs`. It reads `overall()` straight
out of `fire.html`, so it fails if the headline ladder drifts — including the two rules that are
easy to break: a shelter-in-place must never read "leave now", and an evacuation warning for our
zone must keep the headline even when the air or a nearby fire is worse.

**Evacuation and fire logic exists in three places and must stay in lockstep.**
`nav.js` (the site-wide status strip), `fire.html` (the dashboard), and
`scripts/alert-watch.mjs` (the alert bot) each compute this independently. If you
change how a fire is selected, how far counts as "near us," or how an evacuation zone
is matched, change all three. They disagreeing is a bug that has bitten this project
more than once. One shared number: `WELL_CONTAINED` (75), the containment at which a
fire stops raising alerts but stays in the list. The fire-status test checks all three
copies carry the same value.

**"Our zone" means our streets, not one point.** The site's home point (34.478, -118.531)
sits about 1.8 miles east of the houses behind the gate, in a different evacuation zone. A
zone counts as ours when it covers that point *or* any of the 26 street points in
`api/_power.js` (`STREETS`). `fire.html` and `nav.js` carry copies of those points
(browsers can't `require` it); the evacuation zone test checks they match. Never go back to
a single point: in the Hughes Fire that would have shown "warning" while our streets were
under an evacuation order.

**Escape everything from an external feed before it touches `innerHTML`.**
Fire names, alert headlines, event titles, and Cal OES notes all come from feeds we
don't control. Use the existing `esc()` / `escT()` helpers. Links get gated too — only
`http(s)` URLs are allowed through to an `href`.

**Never echo Cal OES `NOTES` verbatim.**
That field sometimes contains an entire county alert ("LEAVE NOW. Your safety is in
danger..."). Run it through `briefNote()`, which keeps short notes and reduces long
ones to just the fire name.

**Distances and alarm thresholds are tuned, not arbitrary.**
The mileage cutoffs and acreage tiers were calibrated deliberately so the site informs
without crying wolf. Distances are straight-line and are labeled as such, because
straight-line reads shorter than driving miles. If a threshold seems wrong, that's a
conversation, not a quick edit.

**Alert wording is deterministic templates, never AI-generated.**
The Friday events roundup uses AI. Safety alerts never do.

**Don't hand-edit bot-written files.**
`events.json`, `ai-events.json`, `purpleair-history.json`, `alert.json`, and `roundup.json` are
generated by scheduled jobs. Your edits will be overwritten. `community-events.json`
and `event-tips.json` are the ones that *are* maintained by hand.

**Bump the nav cache version when you change `nav.js`.**
It's loaded as `/nav.js?v=N` on every HTML page that includes `/nav.js`. If you change its behavior, increment
`N` everywhere and bump `CACHE_KEY` inside the file to match, otherwise browsers keep
running the old copy for up to five minutes and cached status text lingers.

**Don't add CDN dependencies.**
Leaflet is vendored locally on purpose. During an emergency the network is the least
reliable thing in the picture, so the site shouldn't depend on someone else's server.

**Business listings come from their owners, through the form, and the site owner approves each one.**
Listings live in the site's database, not in the repo, so a pull request can't add one.
Don't loosen the API's checks that keep home addresses out, or let anything a visitor
submits show before it has been approved.

**The treat map's neighbor code never goes in the repo, the site, or a commit message.**
It lives in Vercel env (`TREAT_CODE`) and the WhatsApp groups. The map shows a pin per
house and nothing about who lives there; keep it that way.

**Never slice a string containing emoji by character count.**
Compound emoji (like 🧑‍🌾) span multiple units, and cutting one in half produces
invalid text that crashes URL encoding. Use `[...str]` to work in code points.

## Editorial guidelines

- **Nothing invented.** Every fact links to or comes from an official source.
- **The site is unofficial.** It's not the HOA and not an emergency service. Copy
  should never imply otherwise.
- **Small print lives on `/about`.** A page's footer is one line: who runs the site, and
  a link to About. Add a caution to a page only where it changes what someone should do
  there, like the Fire page's line about calling 911.
- **No board meeting schedules or internal HOA matters.** Neighbors asked for this
  specifically. Beyond the association's contacts and short summaries of notices it
  sends every resident (an amenity opening, a new management company), the HOA page
  covers public California law only. A summary says it is ours, and leaves out the
  manager's name and anything about locks, doors, key fobs or alarms.
- **Someone else's page in a frame loads only on a visitor's tap.** The site sets no
  cookies and shows no ads, and a framed page brings its own. So a frame is created by
  the tap that asks for it (never by a script opening a fold), is removed when its fold
  closes, and is named under "Your privacy" on `/about`. The live call list on the Fire
  page is the one example.
- **No raw WhatsApp group invite links.** Groups are listed with "ask an admin to add
  you" so bots and non-residents can't wander in.
- **No personal information about neighbors**, including the site's maintainer. The
  site describes itself as "a neighbor project."
- **Plain language.** The audience includes people in their 70s reading on a phone
  during a smoke event. Avoid jargon; spell things out.

## Reporting something wrong

If you spot bad information on the site, that's the most valuable thing you can report.
Open an issue, or mention it in the community group chat if that's easier.
