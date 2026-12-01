// Loads the behind-the-gate lot dataset for /treats and /lights.
// Plaintext outlines live in the AES-GCM blob api/_treat-homes.enc (committed).
// Decrypt with Vercel/local env HOMES_DATA_KEY — never commit that key.
//
// Tests set TESORO_HOMES_FIXTURE=1 (see scripts/fixtures/homes-mini.js).
// Regenerate: HOMES_DATA_KEY=… HOME_ID_SALT=… node scripts/treat-homes.mjs
//
// Exports a plain object (not a Proxy) so JSON.stringify in api/_kv.js send()
// includes homes/streets/roads when the API returns them after the code check.

const { loadHomesData } = require("./_homes-crypto.js");

module.exports = loadHomesData();
