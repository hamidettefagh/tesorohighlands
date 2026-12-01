// Smoke-test the lot-blob crypto + loader JSON shape the API relies on.
//
//   set -a; source /path/to/tesoro-homes-data.keys; set +a
//   node scripts/homes-crypto.test.mjs
//
// Without HOMES_DATA_KEY, runs the fixture path only.

import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(import.meta.url);
const { loadHomesData, encryptHomes, decryptHomes, keyBytes } = require(path.join(ROOT, "api/_homes-crypto.js"));

let failed = 0;
function check(name, cond, detail) {
  if (cond) console.log("ok   " + name);
  else { failed++; console.log("FAIL " + name + (detail !== undefined ? "  -> " + JSON.stringify(detail) : "")); }
}

{
  const fixture = loadHomesData({ env: { TESORO_HOMES_FIXTURE: "1" } });
  check("fixture loads without a key", fixture.homes.length === 40, fixture.homes.length);
  const wired = JSON.stringify({ ok: true, homes: fixture });
  check("JSON.stringify keeps fixture.homes (API send path)", JSON.parse(wired).homes.homes.length === 40);
}

{
  let threw = false;
  try { loadHomesData({ env: { TESORO_HOMES_FIXTURE: "1", VERCEL: "1" } }); } catch (e) { threw = true; }
  check("fixture refused on Vercel", threw);
}

if (keyBytes(process.env)) {
  const data = loadHomesData({ env: process.env });
  check("encrypted blob decrypts", data.homes.length >= 300, data.homes.length);
  check("no AIN-looking fields in payload", !/\b3244\d{6}\b/.test(JSON.stringify(data)));
  const wire = JSON.stringify({ ok: true, homes: data });
  const parsed = JSON.parse(wire);
  check("JSON.stringify keeps decrypted homes for the API", parsed.homes.homes.length === data.homes.length);
  // Prefer key over fixture when both are set
  const prefer = loadHomesData({ env: { ...process.env, TESORO_HOMES_FIXTURE: "1" } });
  check("HOMES_DATA_KEY wins over TESORO_HOMES_FIXTURE", prefer.homes.length === data.homes.length);
  const again = decryptHomes(encryptHomes(data, process.env), process.env);
  check("encrypt/decrypt round-trip", again.homes.length === data.homes.length);
} else {
  console.log("skip encrypted-blob checks (no HOMES_DATA_KEY in env)");
}

console.log(failed ? "\n" + failed + " FAILED" : "\nall homes-crypto checks pass");
process.exit(failed ? 1 : 0);
