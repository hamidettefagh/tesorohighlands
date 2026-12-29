// Tests for community-events.json, the hand-kept list of neighborhood events, and for
// the code that turns a repeating event into "the next one".
//
// The file is edited by hand, so a mistyped date would go straight to the Events page.
// These checks read the real file, run the real functions out of events.html and
// index.html against fixed days, and make sure the pictures the entries point at are
// there and are the size the entries say.
//
//   node scripts/community-events.test.mjs

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { readSchedule, pageHtml, W, H, stamp as scheduleStamp } from "./make-wine-down.mjs";
import { readFlyer, pageHtml as flyerHtml, ART, stamp as flyerStamp } from "./make-flyer.mjs";
import { readDrawn } from "./flyer-kit.mjs";
import { occurrence, occurrences, wanted, ics, core, fold, wallToUtc, LENGTH_MIN, PAGE } from "./make-calendar.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");

let failed = 0;
function check(name, cond, detail) {
  if (cond) console.log("ok   " + name);
  else { failed++; console.log("FAIL " + name + (detail !== undefined ? "  -> " + JSON.stringify(detail) : "")); }
}

const list = JSON.parse(read("community-events.json"));
const DAY = /^\d{4}-\d\d-\d\d$/, TIMED = /^\d{4}-\d\d-\d\dT\d\d:\d\d$/;
// A real day and, when there is one, a real time: 2027-02-30 and 25:00 are not.
function real(s) {
  const [d, t] = String(s).split("T"), [y, m, day] = d.split("-").map(Number);
  const dt = new Date(y, m - 1, day);
  if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== day) return false;
  if (t === undefined) return true;
  const [hh, mm] = t.split(":").map(Number);
  return hh >= 0 && hh <= 23 && mm >= 0 && mm <= 59;
}
const ymd = (s) => { const [y, m, d] = String(s).slice(0, 10).split("-").map(Number); return new Date(y, m - 1, d); };

// ---------------------------------------------------------------- 1. every entry
console.log("\n1. every entry");
check("the file is a list with something in it", Array.isArray(list) && list.length > 0);
{
  const bad = list.filter((e) => !e || typeof e.title !== "string" || !e.title.trim()).length;
  check("every entry has a title", bad === 0, bad);
  const badDate = list.filter((e) => !(DAY.test(e.date) || TIMED.test(e.date)) || !real(e.date)).map((e) => e.title + ": " + e.date);
  check("every entry's date is a real day, written YYYY-MM-DD or YYYY-MM-DDTHH:MM", badDate.length === 0, badDate);
  const titles = list.map((e) => e.title);
  check("no title is listed twice", new Set(titles).size === titles.length, titles.filter((t, i) => titles.indexOf(t) !== i));
  const badUrl = list.filter((e) => e.url && !/^https:\/\//.test(e.url) && !/^\/[a-z]/i.test(e.url)).map((e) => e.title);
  check("a link is a full https address or a page on this site", badUrl.length === 0, badUrl);
}

// ---------------------------------------------------------------- 2. events that repeat
console.log("\n2. events that repeat");
{
  const weekly = list.filter((e) => "repeat" in e), dated = list.filter((e) => "dates" in e);
  check('"repeat" is only ever "weekly"', weekly.every((e) => e.repeat === "weekly"), weekly.map((e) => e.repeat));
  check("no entry is both weekly and a list of dates", weekly.every((e) => !("dates" in e)));
  for (const e of dated) {
    const d = e.dates;
    check(e.title + ": dates is a list with at least two in it", Array.isArray(d) && d.length >= 2, d);
    if (!Array.isArray(d)) continue;
    const bad = d.filter((s) => !TIMED.test(s) || !real(s));
    check(e.title + ": each one is a real day with a start time", bad.length === 0, bad);
    check(e.title + ": they are in order, none twice", d.every((s, i) => i === 0 || d[i - 1] < s), d);
    check(e.title + ": no two on the same day", new Set(d.map((s) => s.slice(0, 10))).size === d.length);
    check(e.title + ": date is the first of them", e.date === d[0], [e.date, d[0]]);
    // When the entry says which day of the month it is, every date has to be that day.
    const m = /^(first|second|third|fourth) (sunday|monday|tuesday|wednesday|thursday|friday|saturday) of every month$/i.exec(e.time || "");
    if (m) {
      const nth = ["first", "second", "third", "fourth"].indexOf(m[1].toLowerCase()) + 1;
      const dow = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"].indexOf(m[2].toLowerCase());
      const off = d.filter((s) => { const x = ymd(s); return x.getDay() !== dow || Math.ceil(x.getDate() / 7) !== nth; });
      check(e.title + ": every date is the " + m[1].toLowerCase() + " " + m[2] + " of its month, as its time line says", off.length === 0, off);
      const months = d.map((s) => s.slice(0, 7));
      check(e.title + ": one date a month, no month skipped", months.every((mo, i) => {
        if (i === 0) return true;
        const [py, pm] = months[i - 1].split("-").map(Number), [y, mm] = mo.split("-").map(Number);
        return (y - py) * 12 + (mm - pm) === 1;
      }), months);
    }
  }
}

// ---------------------------------------------------------------- 3. pictures
console.log("\n3. pictures");
// Width and height straight from the file's own header: PNG, JPEG, and the three kinds of WebP.
function imageSize(buf) {
  if (buf.length > 24 && buf.toString("latin1", 1, 4) === "PNG") return { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20) };
  if (buf.length > 30 && buf.toString("latin1", 0, 4) === "RIFF" && buf.toString("latin1", 8, 12) === "WEBP") {
    const kind = buf.toString("latin1", 12, 16);
    if (kind === "VP8 ") return { w: buf.readUInt16LE(26) & 0x3fff, h: buf.readUInt16LE(28) & 0x3fff };
    if (kind === "VP8L") { const b = buf.readUInt32LE(21); return { w: (b & 0x3fff) + 1, h: ((b >> 14) & 0x3fff) + 1 }; }
    if (kind === "VP8X") return { w: buf.readUIntLE(24, 3) + 1, h: buf.readUIntLE(27, 3) + 1 };
  }
  if (buf[0] === 0xff && buf[1] === 0xd8) {
    for (let i = 2; i + 9 < buf.length;) {
      if (buf[i] !== 0xff) { i++; continue; }
      const mk = buf[i + 1];
      if (mk >= 0xc0 && mk <= 0xcf && mk !== 0xc4 && mk !== 0xc8 && mk !== 0xcc) return { w: buf.readUInt16BE(i + 7), h: buf.readUInt16BE(i + 5) };
      i += 2 + buf.readUInt16BE(i + 2);
    }
  }
  return null;
}
{
  // The same rule events.html applies before it will show a picture.
  const FLYER = /^\/[\w\-.\/]+\.(webp|png|jpe?g)$/i;
  for (const e of list.filter((x) => x.flyer)) {
    const file = path.join(ROOT, e.flyer);
    const there = FLYER.test(e.flyer) && fs.existsSync(file);
    check(e.title + ": its picture is a file on this site", there, e.flyer);
    if (!there) continue;
    const size = imageSize(fs.readFileSync(file));
    check(e.title + ": the picture is the size the entry says", !!size && size.w === e.flyerW && size.h === e.flyerH, { file: size, entry: [e.flyerW, e.flyerH] });
    check(e.title + ": the picture has words for a screen reader", typeof e.flyerAlt === "string" && e.flyerAlt.length > 20);
  }
  const used = new Set(list.map((e) => e.flyer).filter(Boolean));
  const stray = fs.readdirSync(path.join(ROOT, "img")).filter((f) => /^wine-down/i.test(f) && !used.has("/img/" + f));
  check("no Wine Down picture is left in /img that no entry uses", stray.length === 0, stray);
}

// ---------------------------------------------------------------- 4. Wine Down Wednesday
console.log("\n4. Wine Down Wednesday");
{
  const e = list.find((x) => /^wine down/i.test(x.title));
  check("it is in the file, once, with a list of dates", !!e && Array.isArray(e.dates) && list.filter((x) => /^wine down/i.test(x.title)).length === 1);
  const s = readSchedule(list);
  check("the picture's schedule has every date in the entry", s.rows.length === e.dates.length && s.rows.every((r, i) => r.iso === e.dates[i].slice(0, 10)));
  check("it is one year's schedule, and the picture's file name carries that year", e.flyer === "/img/wine-down-wednesday-" + s.year + ".webp", [e.flyer, s.year]);
  check("the picture is the size the script draws", e.flyerW === W && e.flyerH === H, [e.flyerW, e.flyerH]);
  check("the picture was drawn from the dates as they are now (if not: node scripts/make-wine-down.mjs)", readDrawn()[e.flyer] === scheduleStamp(s), [readDrawn()[e.flyer], scheduleStamp(s)]);
  const html = pageHtml(s);
  const words = html.replace(/<style[\s\S]*?<\/style>|<svg[\s\S]*?<\/svg>|<title>[\s\S]*?<\/title>/g, " ").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
  check("the picture names every date with its start time", s.rows.every((r) => html.includes("<b>" + r.month + " " + r.day + "</b><i></i><span>" + r.time + "</span>")));
  check("the usual start time is the one most dates share", s.rows.filter((r) => !r.off).every((r) => r.time === s.usual) && s.rows.filter((r) => !r.off).length > s.rows.length / 2, s.usual);
  const off = s.rows.filter((r) => r.off);
  check("a date that starts at another time is marked and gets its own line", off.every((r) => html.includes(r.month + " starts at " + r.time)) && (html.match(/class="row off"/g) || []).length === off.length, off.map((r) => r.iso));
  check("the picture says where it is", words.includes("at " + e.place), words.slice(0, 80));
  check("the picture loads nothing from the web", !/https?:\/\//.test(html.replace(/xmlns="http:\/\/www\.w3\.org\/2000\/svg"/g, "")));
  // The entry's own words have to carry what the picture says, for anyone who cannot see it.
  check("the note gives the usual start time in words", e.note.includes(s.usual), e.note);
  check("the note gives each other start time in words", off.every((r) => e.note.includes(r.month) && e.note.includes(r.time)), e.note);
  check("a schedule with dates in two years is refused, not drawn wrong", (() => { try { readSchedule([{ title: "Wine Down", dates: ["2027-12-15T17:00", "2028-01-19T17:00"] }]); return false; } catch { return true; } })());
  check("a date with no start time is refused", (() => { try { readSchedule([{ title: "Wine Down", dates: ["2027-01-20", "2027-02-17T17:00"] }]); return false; } catch { return true; } })());
}

// ---------------------------------------------------------------- 5. a one-time event's picture
console.log("\n5. pictures drawn for a one-time event");
// scripts/make-flyer.mjs draws these from the entry. The checks read the page it
// photographs, so they cover the words without needing Chrome.
{
  const said = (html) => html.replace(/<style[\s\S]*?<\/style>|<script[\s\S]*?<\/script>|<svg[\s\S]*?<\/svg>|<title>[\s\S]*?<\/title>/g, " ").replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&").replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/\s+/g, " ").trim();
  for (const e of list.filter((x) => x.picture)) {
    let f = null, why = "";
    try { f = readFlyer(e); } catch (err) { why = err.message; }
    check(e.title + ": its picture can be drawn from the entry", !!f, why);
    if (!f) continue;
    check(e.title + ": the picture is the size the script draws", e.flyerW === W && e.flyerH === H, [e.flyerW, e.flyerH]);
    check(e.title + ": the picture was drawn from the entry as it is now (if not: node scripts/make-flyer.mjs)", readDrawn()[e.flyer] === flyerStamp(f), [readDrawn()[e.flyer], flyerStamp(f)]);
    const html = flyerHtml(f), words = said(html);
    const d = ymd(e.date), day = d.toLocaleDateString("en-US", { weekday: "long" }) + ", " + d.toLocaleDateString("en-US", { month: "long" }) + " " + d.getDate();
    check(e.title + ": the picture gives the day of the week its date falls on", f.day === day && words.includes(day), [f.day, day]);
    check(e.title + ": the picture gives the entry's time and place", words.includes(e.time) && (!e.place || words.includes("at " + e.place)), words.slice(0, 140));
    check(e.title + ": the picture's name is the entry's title", f.title.join(" ") === e.title && f.title.every((s) => words.includes(s)), f.title);
    // Everything the picture says has to be in the entry's own words too, for anyone who cannot see it.
    const lost = f.lines.concat(f.foot ? [f.foot] : []).filter((s) => !words.includes(s) || !String(e.note || "").includes(s.replace(/[.!]$/, "")));
    check(e.title + ": every line is on the picture, and in the note for anyone who cannot see it", lost.length === 0, lost);
    check(e.title + ": the picture loads nothing from the web", !/https?:\/\//.test(html.replace(/xmlns="http:\/\/www\.w3\.org\/2000\/svg"/g, "")));
  }
  // What the script refuses, rather than draw something wrong.
  const base = { title: "Block Party", date: "2027-05-01T16:00", time: "4:00 PM", place: "Gardens Park", flyer: "/img/block-party-2027.webp", picture: { art: Object.keys(ART)[0], lines: ["Bring a chair"] } };
  const refused = (change) => { try { readFlyer({ ...base, ...change }); return false; } catch { return true; } };
  check("a plain entry that asks for a picture is accepted", !refused({}));
  check("a drawing that does not exist is refused", refused({ picture: { ...base.picture, art: "no-such-drawing" } }));
  check("a name that is not the entry's title is refused", refused({ picture: { ...base.picture, title: ["Block", "Bash"] } }));
  check("a name on three lines is refused", refused({ title: "A B C", picture: { ...base.picture, title: ["A", "B", "C"] } }));
  check("more lines than the panel holds is refused", refused({ picture: { ...base.picture, lines: ["1", "2", "3", "4", "5"] } }));
  check("no lines at all is refused", refused({ picture: { ...base.picture, lines: [] } }));
  check("a date that is not a real day is refused", refused({ date: "2027-02-30T16:00" }));
  check("an entry with no time is refused", refused({ time: "" }));
  check("a picture file that is not a .webp in /img is refused", refused({ flyer: "/img/block-party.png" }));
}

// ---------------------------------------------------------------- 6. the pages' own code
console.log("\n6. what the pages do with a list of dates");
// events.html keeps this logic inline. Lift the two functions out by name and run them
// with the day set, so the check is of the code visitors get.
function lift(html, name, indent) {
  const start = html.indexOf(" ".repeat(indent) + "function " + name + "(");
  const end = html.indexOf("\n" + " ".repeat(indent) + "}", start);
  if (start < 0 || end < 0) throw new Error("could not find function " + name);
  return html.slice(start, end + indent + 2);
}
{
  const ev = read("events.html").replace(/\r\n/g, "\n");
  const make = new Function("today", lift(ev, "parseStart", 4) + "\n" + lift(ev, "nextDate", 6) + "\nreturn nextDate;");
  const on = (day) => { const t = ymd(day); t.setHours(0, 0, 0, 0); return make(t); };
  const wine = list.find((x) => /^wine down/i.test(x.title)), d = wine.dates, last = d[d.length - 1];
  const dayAfter = (s) => { const x = ymd(s); x.setDate(x.getDate() + 1); return x.getFullYear() + "-" + String(x.getMonth() + 1).padStart(2, "0") + "-" + String(x.getDate()).padStart(2, "0"); };

  let r = on("2026-12-25")(wine);
  check("before the first date: listed at the first, the rest folded under it, still featured", r.date === d[0] && r.later.length === d.length - 1 && r.featured === true, [r.date, r.later.length, r.featured]);
  r = on(d[0].slice(0, 10))(wine);
  check("on the first date: still that date, still featured", r.date === d[0] && r.featured === true, [r.date, r.featured]);
  r = on(dayAfter(d[0]))(wine);
  check("the day after: the second date, and no longer featured", r.date === d[1] && r.featured === false && r.later.length === d.length - 2, [r.date, r.featured, r.later.length]);
  const july = d.find((s) => s.slice(5, 7) === "07");
  r = on(july.slice(0, 10))(wine);
  check("on a date with its own start time: that time is the one listed", r.date === july && july.endsWith("T18:30"), r.date);
  r = on(last.slice(0, 10))(wine);
  check("on the last date: listed, with nothing left to fold out", r.date === last && r.later.length === 0, [r.date, r.later]);
  r = on(dayAfter(last))(wine);
  check("after the last date: handed back in the past, so the page drops it", ymd(r.date) < ymd(dayAfter(last)), r.date);
  check("the entry itself is never changed", wine.date === d[0] && !("later" in wine));
  r = on("2027-03-01")({ title: "x", date: "2027-01-01T10:00", dates: ["nonsense", "2027-05-05T10:00", "2027-01-01T10:00", 7] });
  check("dates out of order, or not dates at all, do not break it", r.date === "2027-05-05T10:00" && r.later.length === 0, r);
  r = on("2027-03-01")({ title: "x", date: "2027-01-01T10:00", dates: [] });
  check("an empty list is treated as no list", r.date === "2027-01-01T10:00" && !("later" in r), r);

  // A weekly event keeps working as before.
  const weekly = { title: "w", repeat: "weekly", featured: true, date: "2026-12-23T17:00" };
  r = on("2026-12-23")(weekly);
  check("weekly, on its first date: unchanged and featured", r.date === weekly.date && r.featured === true);
  r = on("2026-12-25")(weekly);
  check("weekly, two days on: next week's date, same time, not featured", r.date === "2026-12-30T17:00" && r.featured === false, r);
  r = on("2026-12-25")({ title: "once", date: "2026-12-28T17:15", featured: true });
  check("a one-time event passes through untouched", r.date === "2026-12-28T17:15" && r.featured === true && !("later" in r));

  check("the fold-out counts the dates, and names the year once", /later\.length \+ \(later\.length === 1 \? " more date" : " more dates"\) \+ \(oneYear \? " in " \+ esc\(yr\) : ""\)/.test(ev));
  check("the fold-out starts closed", ev.includes('<details class="cmore cdates"><summary>') && !/<details class="cmore cdates" open/.test(ev));

  const home = read("index.html").replace(/\r\n/g, "\n");
  const repeatDates = new Function(lift(home, "repeatDates", 6) + "\nreturn repeatDates;")();
  check("Home offers a listed event's own dates", JSON.stringify(repeatDates(wine)) === JSON.stringify(d));
  check("Home offers a one-time event nothing extra", repeatDates({ title: "once", date: "2026-12-28T17:15" }) === null);
  check("Home still offers a weekly event two dates", (repeatDates(weekly) || []).length === 2);
  check("Home rolls every event to the next of its dates", home.includes("dates: repeatDates(e)") && home.includes("(e.dates && e.dates.length ? e.dates : [e.start]).filter(upMs).sort()"));
}

// ---------------------------------------------------------------- 7. the Events share picture
console.log("\n7. the Events share picture");
// scripts/make-og.mjs has to be run again whenever a featured event with a picture is
// added or changed. If it was not, og-events.json still names the old line-up.
{
  const og = JSON.parse(read("og-events.json"));
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const iso = today.getFullYear() + "-" + String(today.getMonth() + 1).padStart(2, "0") + "-" + String(today.getDate()).padStart(2, "0");
  const featured = list.filter((e) => e.featured === true && e.title && e.date && ymd(e.date) >= today && /^\/img\/[\w\-.]+\.(webp|png|jpe?g)$/i.test(e.flyer || "") && fs.existsSync(path.join(ROOT, e.flyer)))
    .sort((a, b) => ymd(a.date) - ymd(b.date));
  const live = (og.variants || []).filter((v) => v.until >= iso);
  check("it has a card for each featured event with a picture that is still ahead", live.length === featured.length, { cards: live.map((v) => v.until), events: featured.map((e) => e.title) });
  check("each card runs until its event's date and names it first", live.every((v, i) => featured[i] && v.until === featured[i].date.slice(0, 10) && v.events[0] === featured[i].title), live);
  check("every card it names is a file here", (og.variants || []).every((v) => /^og-events-\d+\.jpg$/.test(v.file) && fs.existsSync(path.join(ROOT, v.file))) && fs.existsSync(path.join(ROOT, og.fallback)));
}

// ---------------------------------------------------------------- 8. Add to calendar
console.log("\n8. Add to calendar");
// The button has two halves that must agree: the Google Calendar link the page builds
// (calLinks in events.html) and the files scripts/make-calendar.mjs writes to /cal. Both
// are held to the entry here, and to each other. If a file check fails after an entry
// was changed, run `node scripts/make-calendar.mjs` and commit /cal.
{
  const ev = read("events.html").replace(/\r\n/g, "\n");
  const calLinks = new Function(lift(ev, "calLinks", 6) + "\nreturn calLinks;")();
  const q = (url) => new URL(url).searchParams;
  // "20261231T180000", a time on our own clocks, as the moment it is: "20270101T020000Z".
  const moment = (s) => { const m = /^(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)(\d\d)$/.exec(s); return wallToUtc(Date.UTC(+m[1], m[2] - 1, +m[3], +m[4], +m[5], +m[6])).toISOString().replace(/[-:]|\.000/g, ""); };
  const same = (e, d) => {
    const c = calLinks({ ...e, date: d }), o = occurrence(e, d);
    if (!c || !o) return !c && !o;
    const [from, to] = q(c.google).get("dates").split("/");
    return c.file === o.file && (o.allDay ? from === o.from && to === o.to && !q(c.google).has("ctz") : moment(from) === o.from && moment(to) === o.to && q(c.google).get("ctz") === "America/Los_Angeles");
  };

  const party = { title: "New Year’s Eve Celebration", date: "2026-12-31T18:00", end: "21:30", place: "The Retreat", note: "Ring in 2027." };
  let c = calLinks(party), o = occurrence(party, party.date);
  check("a winter evening is eight hours behind UTC", o.from === "20270101T020000Z" && o.to === "20270101T053000Z", o);
  check("the page's link gives the same evening on our own clocks", q(c.google).get("dates") === "20261231T180000/20261231T213000" && q(c.google).get("ctz") === "America/Los_Angeles", c.google);
  check("the page and the script name the same file", c.file === "/cal/new-years-eve-celebration-2026-12-31.ics" && o.file === c.file, [c.file, o.file]);
  check("the link carries the name, the place, the note and the way back", q(c.google).get("text") === party.title && q(c.google).get("location") === "The Retreat" && q(c.google).get("details") === "Ring in 2027.\n\n" + PAGE, c.google);

  const july = { title: "Wine Down Wednesday", date: "2027-07-21T18:30" };
  o = occurrence(july, july.date);
  check("a summer evening is seven hours behind, and with no end it runs two hours", LENGTH_MIN === 120 && o.from === "20270722T013000Z" && o.to === "20270722T033000Z" && q(calLinks(july).google).get("dates") === "20270721T183000/20270721T203000", o);
  check("the clocks change on the right days", occurrence(july, "2027-03-13T10:00").from === "20270313T180000Z" && occurrence(july, "2027-03-14T10:00").from === "20270314T170000Z" &&
    occurrence(july, "2027-11-06T10:00").from === "20271106T170000Z" && occurrence(july, "2027-11-07T10:00").from === "20271107T180000Z");
  const late = { title: "Late Show", date: "2027-06-12T21:00", end: "00:30" };
  check("an end at or before the start is the next day", occurrence(late, late.date).to === "20270613T073000Z" && q(calLinks(late).google).get("dates") === "20270612T210000/20270613T003000");
  const allDay = { title: "Trick-or-Treat Night", date: "2026-10-31", place: "Behind the gate" };
  o = occurrence(allDay, allDay.date);
  check("a date with no time is an all-day event, ending the next morning", o.allDay && o.from === "20261031" && o.to === "20261101" && q(calLinks(allDay).google).get("dates") === "20261031/20261101" && !q(calLinks(allDay).google).has("ctz"), o);
  check("so is a T00:00 start, as on the page", occurrence(allDay, "2026-12-31T00:00").allDay && occurrence(allDay, "2026-12-31T00:00").to === "20270101" && same(allDay, "2026-12-31T00:00"));
  check("a weekly repeat gets no button and no file", calLinks({ title: "Pickleball", date: "2027-01-05T09:00", repeat: "weekly" }) === null && occurrences({ title: "Pickleball", date: "2027-01-05T09:00", repeat: "weekly" }).length === 0);
  check("nor does an entry with no title or a date that is not one", calLinks({ date: "2027-01-05" }) === null && calLinks({ title: "x", date: "soon" }) === null && occurrence({ title: "x" }, "soon") === null);
  check("a title with no letters still gets a file name", calLinks({ title: "🎉", date: "2027-01-05" }).file === "/cal/event-2027-01-05.ics" && same({ title: "🎉" }, "2027-01-05"));

  // Every date of every entry in the real file, past ones too.
  const pairs = list.flatMap((e) => (Array.isArray(e.dates) && e.dates.length ? e.dates : [e.date]).map((d) => [e, d]));
  const apart = pairs.filter(([e, d]) => !same(e, d)).map(([e, d]) => e.title + " " + d);
  check("for all " + pairs.length + " dates in the file the page and the script agree", pairs.length > 0 && apart.length === 0, apart);

  // `end` is typed by hand next to `time`, which says the same thing in words.
  const ended = list.filter((e) => "end" in e);
  const said = (e) => { const [h, m] = e.end.split(":").map(Number); return new RegExp("\\b" + ((h % 12) || 12) + (m ? ":" + String(m).padStart(2, "0") : "(:00)?") + "\\s?" + (h >= 12 ? "PM" : "AM") + "\\b", "i").test(e.time || ""); };
  check("every end is a real time on an entry that has a start time", ended.every((e) => /^\d\d:\d\d$/.test(e.end) && real("2027-01-01T" + e.end) && TIMED.test(e.date)), ended.map((e) => [e.title, e.end]));
  check("and its time line names the same end", ended.every(said), ended.filter((e) => !said(e)).map((e) => [e.title, e.end, e.time]));

  // The file itself: what a calendar is sent.
  const tricky = { title: "Chili; Cook-off, Round 2 \\ Finals", date: "2027-02-06T12:00", end: "15:00", place: "Gardens Park, by the tables", note: "Bring a pot — “mild” counts. ".repeat(6) + "\nSecond line." };
  const file = ics(tricky, occurrence(tricky, tricky.date), { stamp: "20270101T000000Z", sequence: 0 });
  const rows = file.split("\r\n");
  check("a file ends every line the way calendars expect, and none runs past 75 bytes", !/[^\r]\n/.test(file) && file.endsWith("END:VCALENDAR\r\n") && rows.every((l) => Buffer.byteLength(l) <= 75), rows.filter((l) => Buffer.byteLength(l) > 75));
  const whole = file.replace(/\r\n /g, "").split("\r\n"), field = (k) => (whole.find((l) => l.startsWith(k + ":")) || "").slice(k.length + 1);
  const plain = (s) => s.replace(/\\([\\;,n])/g, (_, x) => (x === "n" ? "\n" : x));
  check("commas, semicolons, backslashes and line breaks come back out as typed", plain(field("SUMMARY")) === tricky.title && plain(field("LOCATION")) === tricky.place && plain(field("DESCRIPTION")) === tricky.note + "\n\n" + PAGE, [field("SUMMARY"), field("LOCATION")]);
  check("a long line is carried over without cutting a letter in two", fold("é".repeat(60)).split("\r\n").every((l) => Buffer.byteLength(l) <= 75 && !l.includes("\uFFFD")) && fold("é".repeat(60)).replace(/\r\n /g, "") === "é".repeat(60));
  check("it holds one event, with its own id and both ends", whole.filter((l) => l === "BEGIN:VEVENT").length === 1 && field("UID") === "chili-cook-off-round-2-finals-20270206@tesorohighlands.com" && field("DTSTART") === "20270206T200000Z" && field("DTEND") === "20270206T230000Z" && field("DTSTAMP") === "20270101T000000Z" && field("SEQUENCE") === "0");
  check("only its two bookkeeping lines are left out when files are compared", core(file) === core(ics(tricky, occurrence(tricky, tricky.date), { stamp: "20280101T000000Z", sequence: 7 })) && core(file) !== core(ics({ ...tricky, end: "15:30" }, occurrence({ ...tricky, end: "15:30" }, tricky.date), { stamp: "20270101T000000Z", sequence: 0 })));
  let clash = "";
  try { wanted([tricky, { ...tricky, note: "again" }], new Date(2027, 0, 1)); } catch (err) { clash = err.message; }
  check("two events that would share a file are refused", /share \/cal\/chili-cook-off-round-2-finals-2027-02-06\.ics/.test(clash), clash);
  check("a date that has passed needs no file", wanted([tricky], new Date(2027, 1, 7)).length === 0 && wanted([tricky], new Date(2027, 1, 6)).length === 1);

  // The files in /cal, against the entries as they are today.
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const want = wanted(list, today);
  const off = want.filter((w) => { const at = path.join(ROOT, w.file); return !fs.existsSync(at) || core(fs.readFileSync(at, "utf8")) !== core(ics(w.entry, w.occurrence, { stamp: "", sequence: "" })); }).map((w) => w.file);
  check("each of the " + want.length + " dates still ahead has its file, and the file says what the entry says", off.length === 0, off);
  check("every file was stamped when it was written", want.every((w) => { const at = path.join(ROOT, w.file); return fs.existsSync(at) && /\r\nDTSTAMP:\d{8}T\d{6}Z\r\nSEQUENCE:\d+\r\n/.test(fs.readFileSync(at, "utf8")); }));

  // The rest of the wiring: the row draws the button, git leaves the files' line ends
  // alone, and the site sends them as calendar files.
  check("the row draws the button under its time and place, and names its event for a screen reader", ev.includes('"</div>" + calHtml(e) + "</div>" + feat + "</div>";') && ev.includes(`<details class="addcal"><summary aria-label="Add to calendar: ' + esc(e.title) + '">`));
  check("the button starts closed", !/<details class="addcal" open/.test(ev));
  check("git keeps the files' line ends as written", /^\/cal\/\*\.ics -text$/m.test(read(".gitattributes").replace(/\r\n/g, "\n")));
  const sent = (JSON.parse(read("vercel.json")).headers || []).find((h) => h.source === "/cal/(.*)");
  check("the site sends them as calendar files, and keeps them out of search", !!sent && sent.headers.some((h) => h.key === "Content-Type" && h.value === "text/calendar; charset=utf-8") && sent.headers.some((h) => h.key === "X-Robots-Tag" && h.value === "noindex"));
}

console.log(failed ? "\n" + failed + " FAILED" : "\nall community-events checks pass");
process.exit(failed ? 1 : 0);
