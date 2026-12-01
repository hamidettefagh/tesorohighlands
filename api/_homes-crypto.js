// Encrypt / decrypt the behind-the-gate lot dataset so plaintext outlines are not
// sitting in the public git tree. AES-256-GCM; key is HOMES_DATA_KEY (64 hex chars).
//
// File format (api/_treat-homes.enc), UTF-8 JSON:
//   { "v": 1, "iv": "<base64>", "tag": "<base64>", "data": "<base64 ciphertext>" }
// Ciphertext decrypts to the same JSON object previously exported as module.exports
// from _treat-homes.js ({ made, base, streets, homes, roads }).

const crypto = require("crypto");
const fs = require("fs");
const path = require("path");

const ENC_PATH = path.join(__dirname, "_treat-homes.enc");
const KEY_RE = /^[0-9a-fA-F]{64}$/;

function keyBytes(env) {
  // When callers pass an explicit env object (tests), do not fall back to process.env
  // — that would ignore TESORO_HOMES_FIXTURE-only scenarios while a real key is exported.
  const hex = env
    ? String(env.HOMES_DATA_KEY || "")
    : String(process.env.HOMES_DATA_KEY || "");
  if (!KEY_RE.test(hex)) return null;
  return Buffer.from(hex, "hex");
}

function encryptHomes(obj, env) {
  const key = keyBytes(env);
  if (!key) throw new Error("HOMES_DATA_KEY must be 64 hex chars (32 bytes)");
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const plain = Buffer.from(JSON.stringify(obj), "utf8");
  const data = Buffer.concat([cipher.update(plain), cipher.final()]);
  const tag = cipher.getAuthTag();
  return {
    v: 1,
    iv: iv.toString("base64"),
    tag: tag.toString("base64"),
    data: data.toString("base64"),
  };
}

function decryptHomes(blob, env) {
  const key = keyBytes(env);
  if (!key) throw new Error("HOMES_DATA_KEY missing or not 64 hex chars");
  if (!blob || blob.v !== 1 || !blob.iv || !blob.tag || !blob.data) {
    throw new Error("homes enc: bad envelope");
  }
  const decipher = crypto.createDecipheriv("aes-256-gcm", key, Buffer.from(blob.iv, "base64"));
  decipher.setAuthTag(Buffer.from(blob.tag, "base64"));
  const plain = Buffer.concat([
    decipher.update(Buffer.from(blob.data, "base64")),
    decipher.final(),
  ]);
  return JSON.parse(plain.toString("utf8"));
}

function writeEncFile(obj, dest, env) {
  const out = dest || ENC_PATH;
  fs.writeFileSync(out, JSON.stringify(encryptHomes(obj, env)) + "\n");
  return out;
}

function loadHomesData(opts) {
  const env = (opts && opts.env) || process.env;
  if (opts && opts.data) return opts.data;
  // Prefer a real key whenever present so a stray TESORO_HOMES_FIXTURE=1 in
  // prod cannot silently swap in the 40-lot test subdivision.
  const hasKey = !!keyBytes(env);
  const wantFixture = env.TESORO_HOMES_FIXTURE === "1" || env.TESORO_HOMES_FIXTURE === "true";
  // Never use the fixture on Vercel, even if someone sets the flag.
  if (wantFixture && env.VERCEL) {
    throw new Error("TESORO_HOMES_FIXTURE is not allowed on Vercel");
  }
  if (wantFixture && !hasKey) {
    return require("../scripts/fixtures/homes-mini.js");
  }
  const encPath = (opts && opts.encPath) || ENC_PATH;
  if (!fs.existsSync(encPath)) {
    throw new Error("missing " + path.basename(encPath) + " (run scripts/treat-homes.mjs)");
  }
  const blob = JSON.parse(fs.readFileSync(encPath, "utf8"));
  const data = decryptHomes(blob, env);
  if (!data || !Array.isArray(data.homes) || !data.homes.length) {
    throw new Error("homes enc: empty dataset");
  }
  return data;
}

module.exports = { encryptHomes, decryptHomes, writeEncFile, loadHomesData, ENC_PATH, keyBytes };
