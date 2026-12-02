// What the site says in brackets after "Evacuation warning ~5 mi S of us": briefNote().
// There are two copies, in nav.js (the strip on every page, and Home) and in fire.html (the
// evacuation card). This runs both against the same notes, so they cannot drift apart.
//
//   node scripts/evac-note.test.mjs
//
// The notes below are the real ones from the state feed on the night of December 1, 2026,
// when seventeen storm warnings for old burn areas were active within 25 miles, and the
// strip called the nearest one "(Pointe Fire)", as if a fire were burning in the rain.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8").replace(/\r\n/g, "\n");

// Pull the function (and the pattern it uses) out of each file and run it.
function load(file, re, what) {
  const m = read(file).match(re);
  if (!m) throw new Error(what + " not found in " + file);
  return new Function(m[0].replace(/^\s*(var|const) /, "var ") + "\nreturn briefNote;")();
}
const COPIES = [
  ["nav.js", load("nav.js", /var MUD_NOTE = [^\n]+\n\s*function briefNote\(s\) \{[\s\S]*?\n  \}/, "briefNote")],
  ["fire.html", load("fire.html", /const MUD_NOTE = [^\n]+\nfunction briefNote\(s\)\{[\s\S]*?\n\}/, "briefNote")]
];

const CASES = [
  // storm warnings for burn areas: say what they are for
  ["LACo Sheriff: 11/30/2026 3PM - Evacuation Warning for the Pointe Fire burn scar area starting Monday 11/30 at 6PM due to possible mud or debris flows. GET READY for possible evacuations near Bowman High and surrounding areas. Gather loved ones, pets and supplies. Those who need more time evacuating should consider leaving now. ALERTLA.ORG.",
    "mud and debris flows, Pointe Fire burn area"],
  ["LA Co Sheriff: 11/30/26 10:30AM Evacuation Warning for CANYON FIRE burn scar area starting Monday November 30th 6PM to due to possible mud or debris flows. GET READY for possible evacuations if you are near Hasley Canyon, Castaic and Val Verde.",
    "mud and debris flows, Canyon Fire burn area"],
  ["LA Co Sheriff: 11/30/2026 10:30AM - Evacuation Warning for Agua Dulce Fire burn scar area starting Monday 11/30 at 6PM due to possible mud or debris flows.",
    "mud and debris flows, Agua Dulce Fire burn area"],
  ["LA City: Due to the strengthening storm, specific high-risk homes in the Palisades burn area are now under EVACUATION ORDER for potential debris flows, and will be visited by LAPD.",
    "mud and debris flows"],
  ["Evacuation warning due to post-fire debris flow risk.", "mud and debris flows"],
  // a fire: unchanged from before
  ["LEAVE NOW. Your safety is in danger. Evacuation Order for the Hughes Fire. Go south on The Old Road.", "Hughes Fire"],
  ["Evacuation Order due to the Canyon Fire. Roads closed while crews clear debris from the lanes.", "Canyon Fire"],
  ["Hughes Fire", "Hughes Fire"],
  ["Police activity", "Police activity"],
  ["A long public alert that names no fire at all and so has nothing short worth repeating in our own sentence.", ""],
  ["", ""],
  [null, ""]
];

let failed = 0;
for (const [file, fn] of COPIES) {
  for (const [note, want] of CASES) {
    const got = fn(note);
    if (got !== want) { failed++; console.log("FAIL " + file + ": " + JSON.stringify(String(note).slice(0, 60)) + " -> " + JSON.stringify(got) + ", want " + JSON.stringify(want)); }
  }
  console.log("ok   " + file + ": " + CASES.length + " notes");
}
// The two copies must give the same answer for any note, not just these.
for (const [note] of CASES) {
  if (COPIES[0][1](note) !== COPIES[1][1](note)) { failed++; console.log("FAIL the two copies disagree on " + JSON.stringify(String(note).slice(0, 60))); }
}
console.log(failed ? "\n" + failed + " FAILED" : "\nall evacuation-note checks pass");
process.exit(failed ? 1 : 0);
