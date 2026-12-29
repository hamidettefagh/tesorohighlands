// Writes the calendar files behind "Add to calendar" on the Events page.
//
// Every neighborhood event in community-events.json gets one small .ics file in /cal for
// each of its dates still ahead: the file a phone's or a computer's own calendar opens
// (Apple, Outlook and most others). Google Calendar needs no file; the page builds that
// link itself, from the same entry and by the same rules (calLinks in events.html).
//
//   node scripts/make-calendar.mjs
//
// Run it after adding or changing an entry and commit /cal. A file is left alone when
// nothing in it changed, so a second run writes nothing. When an event does change, its
// file keeps its UID and takes the next SEQUENCE number, which is how a calendar knows
// to correct the event it already has instead of adding a second one. Files for dates
// that have passed are removed. scripts/community-events.test.mjs fails when an entry
// and its files disagree.
//
// The rules, the same ones the page follows:
//   - `date` (or each of `dates`) is the start, in our own time, whatever zone the
//     reader's phone is in. A date with no time, or T00:00, is an all-day event.
//   - `end` is the closing time on that day ("21:30"); at or before the start, it means
//     the next day. With no `end` the event is put down as two hours.
//   - `"repeat": "weekly"` gets no file and no button.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const DIR = "cal";
export const TZ = "America/Los_Angeles";
export const LENGTH_MIN = 120;
export const PAGE = "https://tesorohighlands.com/events#community";

const pad = (n) => String(n).padStart(2, "0");
const DATE = /^(\d{4})-(\d\d)-(\d\d)(?:T(\d\d):(\d\d))?$/;

export const slug = (title) =>
  String(title).toLowerCase().replace(/[’']/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "event";

// The moment a clock on our hill shows this day and time. The offset from UTC changes
// with daylight saving, so ask the calendar itself and correct until it agrees.
const wall = new Intl.DateTimeFormat("en-US", {
  timeZone: TZ, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit",
});
export function wallToUtc(ms) {
  let t = ms;
  for (let i = 0; i < 3; i++) {
    const p = Object.fromEntries(wall.formatToParts(new Date(t)).map((x) => [x.type, x.value]));
    const shown = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second);
    if (shown === ms) break;
    t += ms - shown;
  }
  return new Date(t);
}
const utcDay = (d) => d.getUTCFullYear() + pad(d.getUTCMonth() + 1) + pad(d.getUTCDate());
const utcStamp = (d) => utcDay(d) + "T" + pad(d.getUTCHours()) + pad(d.getUTCMinutes()) + pad(d.getUTCSeconds()) + "Z";

// One date of one entry: where its file lives and when it starts and ends. Date.UTC is
// used as a plain clock calculator here; only wallToUtc knows about time zones.
export function occurrence(e, date) {
  const m = DATE.exec(date || "");
  if (!m || !e || !e.title || e.repeat === "weekly") return null;
  const day = m[1] + "-" + m[2] + "-" + m[3];
  const o = { day, file: "/" + DIR + "/" + slug(e.title) + "-" + day + ".ics", uid: slug(e.title) + "-" + m[1] + m[2] + m[3] + "@tesorohighlands.com" };
  if (m[4] === undefined || (m[4] === "00" && m[5] === "00")) {
    o.allDay = true;
    o.from = m[1] + m[2] + m[3];
    o.to = utcDay(new Date(Date.UTC(+m[1], m[2] - 1, +m[3] + 1)));
    return o;
  }
  const start = Date.UTC(+m[1], m[2] - 1, +m[3], +m[4], +m[5]);
  let end = /^\d\d:\d\d$/.test(e.end || "") ? Date.UTC(+m[1], m[2] - 1, +m[3], +e.end.slice(0, 2), +e.end.slice(3)) : start + LENGTH_MIN * 60000;
  if (end <= start) end += 86400000;
  o.allDay = false;
  o.from = utcStamp(wallToUtc(start));
  o.to = utcStamp(wallToUtc(end));
  return o;
}

// Every date of an entry that gets a file: its `dates` when it has them, else its `date`.
export function occurrences(e) {
  const named = (Array.isArray(e && e.dates) ? e.dates : []).filter((s) => DATE.test(s));
  return (named.length ? named : [e && e.date]).map((d) => occurrence(e, d)).filter(Boolean);
}

// RFC 5545: text is escaped, and a line is at most 75 bytes, carried over with a space.
const text = (s) => String(s).replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
export function fold(line) {
  const out = [];
  let cur = "", bytes = 0;
  for (const ch of line) { // by character, so none is cut in two
    const n = Buffer.byteLength(ch);
    if (bytes + n > 75) { out.push(cur); cur = " "; bytes = 1; }
    cur += ch; bytes += n;
  }
  out.push(cur);
  return out.join("\r\n");
}

export function ics(e, o, { stamp, sequence }) {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//tesorohighlands.com//Neighborhood events//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    "UID:" + o.uid,
    "DTSTAMP:" + stamp,
    "SEQUENCE:" + sequence,
    o.allDay ? "DTSTART;VALUE=DATE:" + o.from : "DTSTART:" + o.from,
    o.allDay ? "DTEND;VALUE=DATE:" + o.to : "DTEND:" + o.to,
    "SUMMARY:" + text(e.title),
    e.place ? "LOCATION:" + text(e.place) : "",
    "DESCRIPTION:" + text((e.note ? e.note + "\n\n" : "") + PAGE),
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  return lines.filter(Boolean).map(fold).join("\r\n") + "\r\n";
}

// A file with its two bookkeeping lines blanked: what "nothing changed" is judged on.
export const core = (s) => String(s).replace(/^DTSTAMP:.*$/m, "DTSTAMP:").replace(/^SEQUENCE:.*$/m, "SEQUENCE:");

// Every file that should be in /cal on this day, as { file, entry, occurrence }.
export function wanted(list, today) {
  const iso = today.getFullYear() + "-" + pad(today.getMonth() + 1) + "-" + pad(today.getDate());
  const out = [];
  for (const e of Array.isArray(list) ? list : []) for (const o of occurrences(e)) if (o.day >= iso) out.push({ file: o.file, entry: e, occurrence: o });
  const seen = new Set();
  for (const w of out) {
    if (seen.has(w.file)) throw new Error("Two events would share " + w.file + ". Give one of them another title.");
    seen.add(w.file);
  }
  return out;
}

function main() {
  const list = JSON.parse(fs.readFileSync(path.join(ROOT, "community-events.json"), "utf8"));
  const dir = path.join(ROOT, DIR);
  fs.mkdirSync(dir, { recursive: true });
  const want = wanted(list, new Date());
  const now = utcStamp(new Date());
  let wrote = 0, kept = 0, removed = 0;
  for (const w of want) {
    const at = path.join(ROOT, w.file);
    const old = fs.existsSync(at) ? fs.readFileSync(at, "utf8") : null;
    if (old !== null && core(old) === core(ics(w.entry, w.occurrence, { stamp: "", sequence: "" }))) { kept++; continue; }
    const before = old === null ? -1 : +((/^SEQUENCE:(\d+)/m.exec(old) || [])[1] || 0);
    fs.writeFileSync(at, ics(w.entry, w.occurrence, { stamp: now, sequence: before + 1 }));
    console.log((old === null ? "new      " : "changed  ") + w.file);
    wrote++;
  }
  const keep = new Set(want.map((w) => path.basename(w.file)));
  for (const f of fs.readdirSync(dir)) {
    if (!f.endsWith(".ics") || keep.has(f)) continue;
    fs.unlinkSync(path.join(dir, f));
    console.log("removed  /" + DIR + "/" + f);
    removed++;
  }
  console.log(wrote + " written, " + kept + " unchanged, " + removed + " removed");
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
