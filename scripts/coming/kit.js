// The model shop for the "What's coming" pictures on /living: every project is built as a
// small scale model (boxes, tile roofs, trees, cars), then photographed in soft daylight.
// One set of materials, one sun and one camera for all of them, so the pictures read as a
// family. scenes.js holds the projects; scripts/make-coming.mjs runs this in headless
// Chrome and writes the files. No dependencies: plain WebGL2.
//
// The light is real shadow, not painted: each picture is the average of a few hundred
// exposures, and each exposure lights the model from one point of the sun's disc and one
// point of the sky (or, indoors, from two of the lamps). That is where the soft shadows
// under eaves and trees come from.
//
// Units are metres. x runs right, y up, z toward the camera.

// ---------------------------------------------------------------- materials
export const lin = (h) => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255].map((v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); };
const KIND = { plain: 0, stucco: 1, tile: 2, asphalt: 3, paving: 4, turf: 5, glass: 6, glow: 7, decal: 8, brick: 9, hill: 10, leaf: 11, wood: 12, paint: 13, frond: 14, mirror: 15 };
// mat("#rrggbb", kind, p): p is the kind's own number (joint spacing, stripe width, glow strength).
export const mat = (color, kind = "plain", p = 0) => ({ c: lin(color), id: KIND[kind], p });

const mulberry = (a) => () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = (a) => Math.hypot(a[0], a[1], a[2]), norm = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
export const vec = { sub, add, mul, dot, cross, len, norm, mix };

const STRIDE = 13;   // position 3, normal 3, color 3, kind and its number 2, uv 2
class Buf {
  constructor() { this.a = new Float32Array(STRIDE * 3 * 8192); this.n = 0; }
  room() { if (this.n + STRIDE * 3 > this.a.length) { const b = new Float32Array(this.a.length * 2); b.set(this.a); this.a = b; } }
}

// ---------------------------------------------------------------- the model
export class Model {
  constructor(seed = 7) {
    this.ground = new Buf(); this.solid = new Buf(); this.buf = this.solid;
    this.m = [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0]; this.rnd = mulberry(seed); this.decals = [];
  }
  // Whatever fn builds counts as the ground: it takes shadows, and light bounces up from it.
  earth(fn) { const b = this.buf; this.buf = this.ground; fn(this); this.buf = b; return this; }
  // fn builds in its own frame: moved to x, y, z, turned by ry about the vertical (a front that
  // faces +z turns toward +x), leaned by rx, scaled by s.
  at(x, y, z, ry, fn, s = 1, rx = 0) {
    const M = this.m, c = Math.cos(ry), n = Math.sin(ry), cx = Math.cos(rx), sx = Math.sin(rx);
    const L = [[c, 0, -n], [n * sx, cx, c * sx], [n * cx, -sx, c * cx]].map((e) => mul(e, s));
    const turn = (p) => [M[0] * p[0] + M[3] * p[1] + M[6] * p[2], M[1] * p[0] + M[4] * p[1] + M[7] * p[2], M[2] * p[0] + M[5] * p[1] + M[8] * p[2]];
    const t = add(turn([x, y, z]), [M[9], M[10], M[11]]);
    this.m = [...turn(L[0]), ...turn(L[1]), ...turn(L[2]), ...t]; fn(this); this.m = M; return this;
  }
  range(a, b) { return a + (b - a) * this.rnd(); }
  pick(list) { return list[Math.floor(this.rnd() * list.length)]; }

  put(p, n, m, u, v, c = m.c) {
    const M = this.m, b = this.buf, a = b.a, i = b.n;
    a[i] = M[0] * p[0] + M[3] * p[1] + M[6] * p[2] + M[9]; a[i + 1] = M[1] * p[0] + M[4] * p[1] + M[7] * p[2] + M[10]; a[i + 2] = M[2] * p[0] + M[5] * p[1] + M[8] * p[2] + M[11];
    const x = M[0] * n[0] + M[3] * n[1] + M[6] * n[2], y = M[1] * n[0] + M[4] * n[1] + M[7] * n[2], z = M[2] * n[0] + M[5] * n[1] + M[8] * n[2], l = Math.hypot(x, y, z) || 1;
    a[i + 3] = x / l; a[i + 4] = y / l; a[i + 5] = z / l; a[i + 6] = c[0]; a[i + 7] = c[1]; a[i + 8] = c[2]; a[i + 9] = m.id; a[i + 10] = m.p; a[i + 11] = u || 0; a[i + 12] = v || 0;
    b.n = i + STRIDE;
  }
  tri(a, b, c, m, ua = [0, 0], ub = [0, 0], uc = [0, 0], na, nb, nc, col) {
    this.buf.room(); const n = na || norm(cross(sub(b, a), sub(c, a)));
    this.put(a, n, m, ua[0], ua[1], col); this.put(b, nb || n, m, ub[0], ub[1], col); this.put(c, nc || n, m, uc[0], uc[1], col);
  }
  // Corners in order, counter-clockwise from outside. uv is in metres from the first corner.
  quad(a, b, c, d, m, uv) {
    const w = len(sub(b, a)), h = len(sub(d, a)), t = uv || [[0, 0], [w, 0], [w, h], [0, h]];
    this.tri(a, b, c, m, t[0], t[1], t[2]); this.tri(a, c, d, m, t[0], t[2], t[3]);
  }
  box(x0, y0, z0, x1, y1, z1, m, top = m) {
    const q = (a, b, c, d, k, u) => this.quad(a, b, c, d, k, u);
    q([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], m, [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]);
    q([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], m, [[x1, y0], [x0, y0], [x0, y1], [x1, y1]]);
    q([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], m, [[z1, y0], [z0, y0], [z0, y1], [z1, y1]]);
    q([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], m, [[z0, y0], [z1, y0], [z1, y1], [z0, y1]]);
    q([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], top, [[x0, z1], [x1, z1], [x1, z0], [x0, z0]]);
    q([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], m, [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]);
  }
  // A flat sheet lying at height y; points are [x, z], any simple outline.
  sheet(pts, y, m) {
    let area = 0; pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length]; area += p[0] * q[1] - q[0] * p[1]; });
    const P = area > 0 ? pts.slice().reverse() : pts.slice(), id = P.map((_, i) => i), V = (i) => [P[i][0], y, P[i][1]], up = [0, 1, 0];
    const side = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    let guard = 0;
    while (id.length > 2 && guard++ < 5000) {
      for (let k = 0; k < id.length; k++) {
        const i = id[(k + id.length - 1) % id.length], j = id[k], l = id[(k + 1) % id.length];
        if (side(P[i], P[j], P[l]) >= 0) { if (Math.abs(side(P[i], P[j], P[l])) < 1e-9) { id.splice(k, 1); break; } continue; }
        if (id.some((q) => q !== i && q !== j && q !== l && side(P[i], P[j], P[q]) <= 0 && side(P[j], P[l], P[q]) <= 0 && side(P[l], P[i], P[q]) <= 0)) continue;
        this.tri(V(i), V(j), V(l), m, P[i], P[j], P[l], up, up, up); id.splice(k, 1); break;
      }
    }
  }
  // The same outline stood up from y0 to y1.
  slab(pts, y0, y1, m, top = m) {
    let area = 0; pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length]; area += p[0] * q[1] - q[0] * p[1]; });
    const P = area > 0 ? pts.slice().reverse() : pts; let run = 0;
    P.forEach((p, i) => { const q = P[(i + 1) % P.length], w = Math.hypot(q[0] - p[0], q[1] - p[1]); this.quad([p[0], y0, p[1]], [q[0], y0, q[1]], [q[0], y1, q[1]], [p[0], y1, p[1]], m, [[run, y0], [run + w, y0], [run + w, y1], [run, y1]]); run += w; });
    this.sheet(P, y1, top);
  }
  // A strip w wide along a line of [x, z] points: a path, a lane line, a curb.
  strip(pts, w, y, m, dash) {
    let run = 0;
    for (let i = 0; i + 1 < pts.length; i++) {
      const a = pts[i], b = pts[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]), prev = pts[i - 1] || a, next = pts[i + 2] || b;
      const side = (p, q) => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [-(q[1] - p[1]) / l * w / 2, (q[0] - p[0]) / l * w / 2]; };
      if (dash) { const n = Math.max(1, Math.floor(L / (dash[0] + dash[1]))); for (let k = 0; k < n; k++) { const s = (k * (dash[0] + dash[1])) / L, e = s + dash[0] / L, o = side(a, b), P = (t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], p = P(s), q = P(e); this.quad([p[0] + o[0], y, p[1] + o[1]], [q[0] + o[0], y, q[1] + o[1]], [q[0] - o[0], y, q[1] - o[1]], [p[0] - o[0], y, p[1] - o[1]], m); } continue; }
      const o1 = side(prev, b), o2 = side(a, next);
      this.quad([a[0] + o1[0], y, a[1] + o1[1]], [b[0] + o2[0], y, b[1] + o2[1]], [b[0] - o2[0], y, b[1] - o2[1]], [a[0] - o1[0], y, a[1] - o1[1]], m, [[run, w], [run + L, w], [run + L, 0], [run, 0]]); run += L;
    }
  }
  cyl(x, z, y0, y1, r0, r1, m, seg = 16, cap = true) {
    for (let i = 0; i < seg; i++) {
      const a = (i / seg) * 2 * Math.PI, b = ((i + 1) / seg) * 2 * Math.PI, A = [Math.cos(a), Math.sin(a)], B = [Math.cos(b), Math.sin(b)], k = (r0 - r1) / Math.max(1e-6, y1 - y0);
      const p = [x + A[0] * r0, y0, z + A[1] * r0], q = [x + B[0] * r0, y0, z + B[1] * r0], r = [x + B[0] * r1, y1, z + B[1] * r1], s = [x + A[0] * r1, y1, z + A[1] * r1], na = norm([A[0], k, A[1]]), nb = norm([B[0], k, B[1]]);
      this.tri(q, p, s, m, [b * r0, y0], [a * r0, y0], [a * r0, y1], nb, na, na); this.tri(q, s, r, m, [b * r0, y0], [a * r0, y1], [b * r0, y1], nb, na, nb);
      if (cap) { this.tri([x, y1, z], r, s, m, [x, z], [r[0], r[2]], [s[0], s[2]], [0, 1, 0], [0, 1, 0], [0, 1, 0]); this.tri([x, y0, z], p, q, m, [x, z], [p[0], p[2]], [q[0], q[2]], [0, -1, 0], [0, -1, 0], [0, -1, 0]); }
    }
  }
  ball(x, y, z, rx, ry, rz, m, seg = 14) {
    const P = (i, j) => { const t = (i / seg) * 2 * Math.PI, f = (j / (seg / 2)) * Math.PI - Math.PI / 2, n = [Math.cos(f) * Math.cos(t), Math.sin(f), Math.cos(f) * Math.sin(t)]; return [[x + n[0] * rx, y + n[1] * ry, z + n[2] * rz], norm([n[0] / rx, n[1] / ry, n[2] / rz])]; };
    for (let j = 0; j < seg / 2; j++) for (let i = 0; i < seg; i++) { const a = P(i, j), b = P(i + 1, j), c = P(i + 1, j + 1), d = P(i, j + 1); this.tri(b[0], a[0], d[0], m, 0, 0, 0, b[1], a[1], d[1]); this.tri(b[0], d[0], c[0], m, 0, 0, 0, b[1], d[1], c[1]); }
  }
  rod(a, b, r, m, seg = 7, r1 = r) {
    const d = norm(sub(b, a)), s = norm(cross(d, Math.abs(d[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0])), t = cross(d, s);
    for (let i = 0; i < seg; i++) { const e = (k) => { const w = (k / seg) * 2 * Math.PI; return add(mul(s, Math.cos(w)), mul(t, Math.sin(w))); }, A = e(i), B = e(i + 1); const p = add(a, mul(A, r)), q = add(a, mul(B, r)), u = add(b, mul(B, r1)), v = add(b, mul(A, r1)); this.tri(p, q, u, m, 0, 0, 0, A, B, B); this.tri(p, u, v, m, 0, 0, 0, A, B, A); }
  }
  // A ring standing in the xy plane (a wheel) or, lay = true, lying flat (a ceiling light).
  ring(x, y, z, r, t, m, seg = 28, lay = false) {
    const c = (i) => { const a = (i / seg) * 2 * Math.PI; return lay ? [x + Math.cos(a) * r, y, z + Math.sin(a) * r] : [x + Math.cos(a) * r, y + Math.sin(a) * r, z]; };
    for (let i = 0; i < seg; i++) this.rod(c(i), c(i + 1), t, m, 6);
  }

  // A wall facing +z with one row of openings cut through it, each { x: centre, w, y: sill,
  // h: height of the straight part, rise: height of the arch }. t is how thick the wall is.
  wall(x0, x1, y0, y1, z, t, m, holes = [], back) {
    let at = x0; const F = (xa, ya, xb, yb, yc, yd) => this.quad([xa, ya, z], [xb, yb, z], [xb, yc, z], [xa, yd, z], m, [[xa, ya], [xb, yb], [xb, yc], [xa, yd]]);
    for (const o of holes.slice().sort((a, b) => a.x - b.x)) {
      const l = o.x - o.w / 2, r = o.x + o.w / 2, s = o.y, k = o.y + o.h, rise = o.rise || 0, n = rise ? 14 : 1;
      if (l > at) F(at, y0, l, y0, y1, y1);
      if (s > y0) F(l, y0, r, y0, s, s);
      const top = (x) => k + rise * Math.sqrt(Math.max(0, 1 - ((x - o.x) / (o.w / 2)) ** 2));
      for (let i = 0; i < n; i++) { const a = l + (o.w * i) / n, b = l + (o.w * (i + 1)) / n, ta = top(a), tb = top(b); F(a, ta, b, tb, y1, y1); this.quad([a, ta, z - t], [b, tb, z - t], [b, tb, z], [a, ta, z], m); }
      this.quad([l, s, z - t], [l, s, z], [l, k, z], [l, k, z - t], m); this.quad([r, s, z], [r, s, z - t], [r, k, z - t], [r, k, z], m); this.quad([l, s, z], [r, s, z], [r, s, z - t], [l, s, z - t], m);
      if (o.glass || back) { const g = o.glass || back, d = z - t * 0.8; this.quad([l, s, d], [r, s, d], [r, k + rise, d], [l, k + rise, d], g, [[l, s], [r, s], [r, k + rise], [l, k + rise]]); }
      if (o.bars) { const d = z - t * 0.8 + 0.05, b = o.bars; for (let i = 1; i < b.n; i++) { const x = l + (o.w * i) / b.n; this.box(x - b.t / 2, s, d - 0.03, x + b.t / 2, top(x), d + 0.05, b.m); } for (const yy of b.rows || []) this.box(l, s + yy - b.t / 2, d - 0.03, r, s + yy + b.t / 2, d + 0.05, b.m); }
      at = r;
    }
    if (at < x1) F(at, y0, x1, y0, y1, y1);
  }
  // Tile roofs. y is the eave, h the rise, o the overhang, e the eave's thickness.
  hip(x0, z0, x1, z1, y, h, m, { o = 0.8, e = 0.28, under = m } = {}) {
    const a = x0 - o, b = x1 + o, c = z0 - o, d = z1 + o, w = b - a, p = d - c, r = Math.min(w, p) / 2, Y = y + e, T = Y + h; this.box(a, y, c, b, Y, d, under);
    const R = w >= p ? [[a + r, T, (c + d) / 2], [b - r, T, (c + d) / 2]] : [[(a + b) / 2, T, c + r], [(a + b) / 2, T, d - r]], s = Math.hypot(r, h);
    const face = (P, Q, U, V) => { const L = len(sub(Q, P)), off = (X) => dot(sub(X, P), norm(sub(Q, P))); if (len(sub(U, V)) < 1e-6) this.tri(P, Q, U, m, [0, 0], [L, 0], [off(U), s]); else this.quad(P, Q, U, V, m, [[0, 0], [L, 0], [off(U), s], [off(V), s]]); };
    const E = w >= p ? [R[0], R[1]] : [R[1], R[1]];
    if (w >= p) { face([a, Y, d], [b, Y, d], R[1], R[0]); face([b, Y, c], [a, Y, c], R[0], R[1]); face([b, Y, d], [b, Y, c], R[1], R[1]); face([a, Y, c], [a, Y, d], R[0], R[0]); }
    else { face([a, Y, d], [b, Y, d], E[0], E[0]); face([b, Y, c], [a, Y, c], R[0], R[0]); face([b, Y, d], [b, Y, c], R[0], R[1]); face([a, Y, c], [a, Y, d], R[1], R[0]); }
  }
  gable(x0, z0, x1, z1, y, h, m, { along = "x", o = 0.6, e = 0.24, under = m, end = under } = {}) {
    if (along === "z") return this.at(0, 0, 0, Math.PI / 2, () => this.gable(-z1, x0, -z0, x1, y, h, m, { o, e, under, end }));
    const a = x0 - o, b = x1 + o, c = z0 - o, d = z1 + o, k = (c + d) / 2, s = Math.hypot((d - c) / 2, h), U = [0, e, 0];
    const F = [a, y, d], G = [b, y, d], T = [a, y + h, k], S = [b, y + h, k], B = [a, y, c], C = [b, y, c], L = b - a, uv = [[0, 0], [L, 0], [L, s], [0, s]];
    this.quad(add(F, U), add(G, U), add(S, U), add(T, U), m, uv); this.quad(add(C, U), add(B, U), add(T, U), add(S, U), m, uv);
    this.quad(G, F, T, S, under); this.quad(B, C, S, T, under); this.quad(F, G, add(G, U), add(F, U), under); this.quad(C, B, add(B, U), add(C, U), under);
    for (const [p, q, r] of [[F, T, B], [C, S, G]]) { this.quad(q, p, add(p, U), add(q, U), under); this.quad(r, q, add(q, U), add(r, U), under); }
    const yo = y + (h * o) / ((d - c) / 2); this.tri([x0, yo, z0], [x0, yo, z1], [x0, y + h, k], end, [z0, yo], [z1, yo], [k, y + h]); this.tri([x1, yo, z1], [x1, yo, z0], [x1, y + h, k], end, [z1, yo], [z0, yo], [k, y + h]);
  }
  // A lean-to of tile along a wall: from the wall at y1 down to y0, d out from z.
  awning(x0, x1, y0, y1, z, d, m, under) {
    const s = Math.hypot(d, y1 - y0); this.quad([x0, y0, z + d], [x1, y0, z + d], [x1, y1, z], [x0, y1, z], m, [[x0, 0], [x1, 0], [x1, s], [x0, s]]);
    this.box(x0, y0 - 0.22, z, x1, y0, z + d, under);
    this.tri([x0, y0, z], [x0, y0, z + d], [x0, y1, z], under); this.tri([x1, y0, z + d], [x1, y0, z], [x1, y1, z], under);
  }

  // Ground that rises and falls: f(x, z) gives its height.
  land(f, x0, x1, z0, z1, nx, nz, m) {
    const h = 0.5, N = (x, z) => norm([f(x - h, z) - f(x + h, z), 2 * h, f(x, z - h) - f(x, z + h)]), X = (i) => x0 + ((x1 - x0) * i) / nx, Z = (j) => z0 + ((z1 - z0) * j) / nz;
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const a = [X(i), 0, Z(j + 1)], b = [X(i + 1), 0, Z(j + 1)], c = [X(i + 1), 0, Z(j)], d = [X(i), 0, Z(j)]; for (const p of [a, b, c, d]) p[1] = f(p[0], p[2]);
      const na = N(a[0], a[2]), nb = N(b[0], b[2]), nc = N(c[0], c[2]), nd = N(d[0], d[2]), u = (p) => [p[0], p[2]];
      this.tri(a, b, c, m, u(a), u(b), u(c), na, nb, nc); this.tri(a, c, d, m, u(a), u(c), u(d), na, nc, nd);
    }
  }

  // ---- growing things
  leaves(x, y, z, rx, ry, rz, n, size, cols, core = true) {
    const m = { c: cols[0], id: KIND.leaf, p: 0 }, R = this.rnd;
    if (core) this.ball(x, y, z, rx * 0.7, ry * 0.7, rz * 0.7, { c: mul(cols[0], 0.45), id: KIND.leaf, p: 0 }, 10);
    for (let i = 0; i < n; i++) {
      const t = R() * 2 * Math.PI, c = R() * 2 - 1, s = Math.sqrt(1 - c * c), d = [s * Math.cos(t), c, s * Math.sin(t)], r = 0.62 + 0.42 * Math.cbrt(R());
      const p = [x + d[0] * r * rx, y + d[1] * r * ry, z + d[2] * r * rz], q = [R() - 0.5, R() - 0.5, R() - 0.5], nn = norm(add(d, mul(q, 1.3))), a = norm(cross(nn, [q[1], q[2], q[0] + 0.01])), b = cross(nn, a), k = size * (0.6 + R() * 0.8);
      const col = mul(mix(cols[0], cols[1], R()), 0.78 + 0.3 * (d[1] * 0.5 + 0.5));
      this.tri(add(p, mul(a, -k)), add(p, add(mul(a, k * 0.5), mul(b, -k * 0.8))), add(p, add(mul(a, k * 0.5), mul(b, k * 0.8))), m, 0, 0, 0, nn, nn, nn, col);
    }
  }
  tree(x, z, h, { y = 0, w = 0.36, cols = GREEN.oak, trunk = 0.3, n = 2600, size } = {}) {
    const r = h * w, base = h * trunk, bark = mat("#6b5140"); this.rod([x, y, z], [x, y + base + r * 0.6, z], h * 0.022, bark, 7, h * 0.014);
    for (let i = 0; i < 4; i++) { const a = i * 1.7 + this.rnd(); this.rod([x, y + base * 0.9, z], [x + Math.cos(a) * r * 0.5, y + base + r * 0.7, z + Math.sin(a) * r * 0.5], h * 0.012, bark, 5, h * 0.006); }
    const s = size || h * 0.023, top = h - base, k = 6;
    this.leaves(x, y + base + top * 0.52, z, r * 0.8, top * 0.46, r * 0.8, n * 0.4, s, cols);
    for (let i = 0; i < k; i++) { const a = (i / k) * 2 * Math.PI + this.rnd() * 0.7, e = this.range(0.3, 0.62), q = this.range(0.46, 0.6); this.leaves(x + Math.cos(a) * r * 0.55, y + base + top * e, z + Math.sin(a) * r * 0.55, r * q, top * 0.27, r * q, (n * 0.6) / k, s, cols); }
  }
  cypress(x, z, h, { y = 0, w = 0.12, cols = GREEN.cypress, n = 700 } = {}) { this.rod([x, y, z], [x, y + h * 0.2, z], h * 0.02, mat("#6b5140")); this.leaves(x, y + h * 0.53, z, h * w, h * 0.47, h * w, n, h * 0.028, cols); }
  pine(x, z, h, { y = 0, cols = GREEN.pine, n = 1500 } = {}) {
    this.rod([x, y, z], [x, y + h * 0.92, z], h * 0.022, mat("#6a4d39"), 7, h * 0.006); const k = 9;
    for (let i = 0; i < k; i++) { const t = i / (k - 1), r = h * (0.25 - 0.2 * t) * this.range(0.9, 1.12), a = this.rnd() * 6; this.leaves(x + Math.cos(a) * r * 0.18, y + h * (0.22 + 0.72 * t), z + Math.sin(a) * r * 0.18, r, h * 0.075, r, n / k, h * 0.02, cols); }
  }
  bush(x, z, r, cols = GREEN.shrub, { y = 0, h = 0.8, n = 130, size } = {}) { this.leaves(x, y + r * h * 0.7, z, r, r * h, r, n, size || r * 0.2, cols); }
  // A low plant in flower: green below, blossom on top.
  bloom(x, z, r, cols, { y = 0, h = 0.8, n = 110, green = GREEN.sage } = {}) { this.leaves(x, y + r * h * 0.5, z, r, r * h * 0.6, r, n * 0.5, r * 0.18, green); this.leaves(x, y + r * h * 0.95, z, r * 0.92, r * h * 0.5, r * 0.92, n, r * 0.11, cols, false); }
  // Upright blades: ornamental grass, agave, reeds.
  blades(x, z, r, h, cols, { y = 0, n = 26, w = 0.05, lean = 0.5 } = {}) {
    const m = { c: cols[0], id: KIND.leaf, p: 0 };
    for (let i = 0; i < n; i++) { const a = this.rnd() * 2 * Math.PI, l = lean * this.range(0.3, 1.1), k = h * this.range(0.7, 1.1), b = [x + Math.cos(a) * r * 0.3, y, z + Math.sin(a) * r * 0.3], t = [x + Math.cos(a) * (r * 0.3 + k * l), y + k * (1 - l * 0.35), z + Math.sin(a) * (r * 0.3 + k * l)], s = [-Math.sin(a) * w, 0, Math.cos(a) * w], nn = norm([Math.cos(a) * 0.4, 0.8, Math.sin(a) * 0.4]); this.tri(sub(b, s), add(b, s), t, m, 0, 0, 0, nn, nn, nn, mix(cols[0], cols[1], this.rnd())); }
  }
  palm(x, z, h, { y = 0, n = 34, r = 2.9, cols = GREEN.palm } = {}) {
    const k = 10, sway = this.range(-0.03, 0.03) * h, P = (t) => [x + sway * t * t, y + h * t, z + sway * 0.6 * t * t]; for (let i = 0; i < k; i++) this.rod(P(i / k), P((i + 1) / k), 0.29 - 0.1 * (i / k), mat(i % 2 ? "#8a7258" : "#7d664e"), 9, 0.28 - 0.1 * ((i + 1) / k));
    const c = P(1), f = { c: cols[0], id: KIND.frond, p: 0 }; this.leaves(c[0], c[1] - 0.25, c[2], 0.5, 0.55, 0.5, 90, 0.2, [lin("#a8803c"), lin("#7d8a45")]);
    for (let i = 0; i < n; i++) {
      const a = i * 2.39996 + this.rnd() * 0.3, e = 1.35 - 1.75 * ((i + 0.5) / n), L = r * this.range(0.88, 1.1), S = 7, w = 0.42, col = mix(cols[0], cols[1], this.rnd()), pt = (t) => [c[0] + Math.cos(a) * Math.cos(e) * L * t, c[1] + Math.sin(e) * L * t - 1.15 * t * t * (0.5 + 0.5 * Math.cos(e)), c[2] + Math.sin(a) * Math.cos(e) * L * t], sd = [-Math.sin(a), 0, Math.cos(a)];
      for (let j = 0; j < S; j++) { const u = j / S, v = (j + 1) / S, p = pt(u), q = pt(v), wu = w * Math.sin(Math.PI * Math.min(1, u * 0.86 + 0.14)), wv = w * Math.sin(Math.PI * Math.min(0.985, v * 0.86 + 0.14)); for (const s of [1, -1]) { const o = (X, k2) => [X[0] + sd[0] * s * k2, X[1] - k2 * 0.42, X[2] + sd[2] * s * k2], A = o(p, wu), B = o(q, wv), nn = norm([sd[0] * s * 0.4, 0.9, sd[2] * s * 0.4]); this.tri(p, q, B, f, [u, 0], [v, 0], [v, 1], nn, nn, nn, col); this.tri(p, B, A, f, [u, 0], [v, 1], [u, 1], nn, nn, nn, col); } }
    }
  }

  // ---- people and wheels
  // The body is its side outline, [x, y, half width] from the back bumper over the roof to
  // the front one, swept across; the belt line (the foot of the windows) runs between the
  // points marked back and cowl.
  car(x, z, a, color, { y = 0, kind = "car" } = {}) {
    const P = mat(color, "paint", 1), G = mat("#141b22", "glass", 0.7), K = mat("#1a1b1d"), hub = mat("#b4b8bc", "paint", 1), red = mat("#a5201c", "paint", 1), white = mat("#f4f6f4", "paint", 1);
    const h = kind === "van" ? 2.85 : kind === "suv" ? 2.35 : 2.3, W = kind === "van" ? 1.0 : 0.92;
    const O = kind === "van" ? { p: [[-h, 0.34, 1], [-h, 1.2, 1], [-h + 0.04, 1.3, 1], [-h + 0.16, 2.3, 0.93], [-0.4, 2.42, 0.92], [h - 1.75, 2.28, 0.9], [h - 0.82, 1.28, 0.98], [h - 0.1, 0.98, 0.94], [h, 0.7, 0.92], [h - 0.04, 0.32, 0.9]], back: 2, cowl: 6 }
      : kind === "suv" ? { p: [[-h + 0.06, 0.36, 0.95], [-h, 0.66, 0.97], [-h + 0.1, 1.06, 0.96], [-h + 0.5, 1.6, 0.78], [-0.3, 1.7, 0.77], [0.42, 1.6, 0.76], [1.16, 1.08, 0.94], [h - 0.26, 0.93, 0.92], [h, 0.68, 0.86], [h - 0.06, 0.32, 0.88]], back: 2, cowl: 6 }
      : { p: [[-h + 0.08, 0.32, 0.94], [-h, 0.6, 0.95], [-h + 0.12, 0.93, 0.92], [-h + 0.72, 1.0, 0.92], [-h + 1.42, 1.38, 0.72], [0.02, 1.45, 0.71], [0.46, 1.37, 0.72], [1.2, 0.97, 0.92], [h - 0.3, 0.78, 0.9], [h, 0.56, 0.84], [h - 0.06, 0.28, 0.87]], back: 3, cowl: 7 };
    const p = O.p.map((q) => [q[0], q[1], q[2] * W]), n = p.length, out = 0.004;
    this.at(x, y, z, a, () => this.at(0, 0, 0, -Math.PI / 2, () => {   // built along x, nose at +x; a = 0 faces +z
      for (let i = 0; i < n; i++) { const q = p[i], r = p[(i + 1) % n], glass = i === O.back || i === O.cowl - 1; this.quad([q[0], q[1], q[2]], [q[0], q[1], -q[2]], [r[0], r[1], -r[2]], [r[0], r[1], r[2]], glass && !(kind === "van" && i === O.back) ? G : P); }
      for (const s of [1, -1]) {
        const S = (q, o = 0) => [q[0], q[1], (q[2] + o) * s], face = (q, r, u, k) => (s > 0 ? this.tri(q, r, u, k) : this.tri(q, u, r, k)), low = [...p.slice(0, O.back + 1), ...p.slice(O.cowl)], mid = [0, 0.62, W];
        low.forEach((q, i) => face(S(low[(i + 1) % low.length]), S(q), S(mid), P));
        const up = p.slice(O.back, O.cowl + 1), c = [up.reduce((v, q) => v + q[0], 0) / up.length, up.reduce((v, q) => v + q[1], 0) / up.length, up.reduce((v, q) => v + q[2], 0) / up.length];
        up.forEach((q, i) => face(S(up[(i + 1) % up.length]), S(q), S(c), P));
        const pane = up.map((q) => [c[0] + (q[0] - c[0]) * 0.88, c[1] + (q[1] - c[1]) * 0.8, c[2] + (q[2] - c[2]) * 0.8]), cut = kind === "van" ? pane.map((q) => [Math.max(q[0], 0.35), q[1], q[2]]) : pane;
        const pc = [cut.reduce((v, q) => v + q[0], 0) / cut.length, c[1], c[2]]; cut.forEach((q, i) => face(S(cut[(i + 1) % cut.length], 0.012), S(q, 0.012), S(pc, 0.012), G));
        if (kind !== "van") { const b = O.p[O.back][1] + 0.02, t = p[O.back + 2][1] - 0.05; for (const px of kind === "suv" ? [-1.28, -0.12] : [-0.26]) { const l = [px - 0.045, b, W * 0.94 + out], r = [px + 0.045, b, W * 0.94 + out], u = [px + 0.03, t, W * 0.76 + 0.02], v = [px - 0.03, t, W * 0.76 + 0.02]; s > 0 ? this.quad(l, r, u, v, P) : this.quad([r[0], r[1], -r[2]], [l[0], l[1], -l[2]], [v[0], v[1], -v[2]], [u[0], u[1], -u[2]], P); } }
        for (const wx of [-h * 0.61, h * 0.62]) { const R = kind === "car" ? 0.33 : 0.37; this.rod([wx, R + 0.03, s * (W - 0.3)], [wx, R + 0.03, s * (W + out)], R + 0.07, K, 18); this.ball(wx, R + 0.03, s * (W + out), R + 0.07, R + 0.07, 0.004, K, 18); this.rod([wx, R, s * (W - 0.2)], [wx, R, s * (W + 0.03)], R, mat("#0f1011"), 18); this.ball(wx, R, s * (W + 0.03), R * 0.66, R * 0.66, 0.03, hub, 12); }
        const lens = (q, r, t0, t1, z0, z1, k) => { const l = Math.hypot(r[0] - q[0], r[1] - q[1]), P = (t, e) => [q[0] + (r[0] - q[0]) * t - ((r[1] - q[1]) / l) * 0.012, q[1] + (r[1] - q[1]) * t + ((r[0] - q[0]) / l) * 0.012, s * W * e]; this.quad(P(t0, z0), P(t0, z1), P(t1, z1), P(t1, z0), k); };
        lens(p[n - 3], p[n - 2], 0.1, 0.62, 0.42, 0.8, white); if (kind === "van") lens(p[0], p[1], 0.66, 0.96, 0.6, 0.94, red); else lens(p[1], p[2], 0.12, 0.72, 0.46, 0.86, red);
      }
      this.box(h - 0.1, 0.36, -W * 0.5, h - 0.015, 0.5, W * 0.5, K);
    }));
  }
  person(x, z, a, { y = 0, top = "#3f6f9e", legs = "#38404b", h = 1.7, stride = 0.34, hair = "#3a2a20", skin = "#c99a78", lean = 0 } = {}) {
    const T = mat(top), B = mat(legs), S = mat(skin), k = h / 1.7;
    this.at(x, y, z, a, () => {
      for (const s of [1, -1]) { this.rod([s * 0.09, 0.86, 0], [s * 0.1, 0.06, s * stride], 0.075, B, 7, 0.055); this.box(s * 0.1 - 0.045, 0, s * stride - 0.06, s * 0.1 + 0.045, 0.07, s * stride + 0.13, mat("#5b524a")); this.rod([s * 0.2, 1.36, lean * 0.5], [s * 0.26, 0.92, -s * stride * 0.7 + lean], 0.05, T, 6, 0.04); this.ball(s * 0.26, 0.88, -s * stride * 0.7 + lean, 0.05, 0.05, 0.05, S, 8); }
      this.ball(0, 1.13, lean * 0.3, 0.19, 0.34, 0.13, T, 14); this.rod([0, 1.4, lean * 0.5], [0, 1.52, lean * 0.6], 0.055, S); this.ball(0, 1.6, lean * 0.7, 0.105, 0.125, 0.115, S, 12); this.ball(0, 1.635, lean * 0.7 - 0.02, 0.115, 0.11, 0.12, mat(hair), 12);
    }, k);
  }
  bike(x, z, a, { y = 0, color = "#c23b2e", top = "#f2c14e" } = {}) {
    this.at(x, y, z, a, () => this.at(0, 0, 0, Math.PI / 2, () => {
      const K = mat("#1d1f22"), F = mat(color, "paint", 1), R = 0.34; for (const s of [-0.52, 0.52]) { this.ring(s, R, 0, R, 0.026, K, 24); this.ring(s, R, 0, 0.03, 0.03, F, 6); for (let i = 0; i < 8; i++) { const t = (i / 8) * 2 * Math.PI; this.rod([s, R, 0], [s + Math.cos(t) * R, R + Math.sin(t) * R, 0], 0.005, mat("#9a9da1"), 4); } }
      const st = [-0.2, 0.88, 0], bb = [-0.08, 0.32, 0], hd = [0.36, 0.86, 0], rr = [-0.52, R, 0], fr = [0.52, R, 0]; for (const [p, q] of [[st, bb], [bb, hd], [st, hd], [rr, bb], [rr, st], [hd, fr]]) this.rod(p, q, 0.022, F, 6);
      this.box(-0.34, 0.9, -0.07, -0.08, 0.95, 0.07, K); this.rod([0.36, 0.98, -0.24], [0.36, 0.98, 0.24], 0.018, K); this.rod(hd, [0.36, 0.98, 0], 0.02, F);
      const T = mat(top), L = mat("#2f3a4a"), S = mat("#c99a78"); for (const s of [1, -1]) { const hip = [-0.2, 0.98, s * 0.09], knee = s > 0 ? [0.12, 0.72, 0.1] : [0.1, 0.92, -0.1], foot = s > 0 ? [-0.04, 0.22, 0.1] : [0.0, 0.46, -0.1]; this.rod(hip, knee, 0.075, L, 7, 0.06); this.rod(knee, foot, 0.055, L, 7, 0.045); this.box(foot[0] - 0.06, foot[1] - 0.06, foot[2] - 0.045, foot[0] + 0.18, foot[1] + 0.02, foot[2] + 0.045, mat("#eceae4")); this.rod([0.08, 1.38, s * 0.17], [0.36, 1.02, s * 0.2], 0.045, T, 6, 0.038); }
      this.rod([-0.2, 1.0, 0], [0.08, 1.42, 0], 0.15, T, 10, 0.17); this.ball(0.09, 1.42, 0, 0.17, 0.12, 0.19, T, 10); this.ball(0.2, 1.62, 0, 0.115, 0.13, 0.1, S, 12); this.ball(0.185, 1.69, 0, 0.16, 0.1, 0.125, mat("#e9ecef"), 12);
    }));
  }

  // Words and pictograms: painted on a canvas, then stuck on as decals. Returns the material
  // and its corner coordinates for quad().
  paint(w, h, fn) { this.decals.push({ w, h, fn }); return this.decals.length - 1; }
  // A flat sign facing +z, its lower left corner at x, y.
  sign(x, y, z, w, h, decal, glow = 0) { this.decals[decal].uses = true; this.quad([x, y, z], [x + w, y, z], [x + w, y + h, z], [x, y + h, z], { c: [1, 1, 1], id: KIND.decal, p: glow, decal }, [[decal, 0], [decal + 0.999, 0], [decal + 0.999, 1], [decal, 1]]); }
  // The same, lying on the ground and turned by a: arrows and diamonds on a road.
  mark(x, z, a, w, h, decal, y = 0.03) { this.at(x, y, z, a, () => this.quad([-w / 2, 0, h / 2], [w / 2, 0, h / 2], [w / 2, 0, -h / 2], [-w / 2, 0, -h / 2], { c: [1, 1, 1], id: KIND.decal, p: 0 }, [[decal, 0], [decal + 0.999, 0], [decal + 0.999, 1], [decal, 1]])); }
}

export const GREEN = {
  oak: [lin("#4d6538"), lin("#7f9354")], street: [lin("#54733c"), lin("#8ea65c")], cypress: [lin("#2f4d30"), lin("#4f7043")], pine: [lin("#35543a"), lin("#5f7f50")],
  shrub: [lin("#50683e"), lin("#82975f")], sage: [lin("#7d8c6a"), lin("#a3ad86")], palm: [lin("#5b7a3a"), lin("#8fa653")], olive: [lin("#74825c"), lin("#a7b08a")], grass: [lin("#a99a5c"), lin("#d8c98c")], scrub: [lin("#66703f"), lin("#8e8f58")],
};

// ---------------------------------------------------------------- the camera
const VS = `#version 300 es
precision highp float;
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec3 aC; layout(location=3) in vec2 aM; layout(location=4) in vec2 aU;
uniform mat4 uCam; uniform float uFlip;
out vec3 vP, vN, vC; out vec2 vU; flat out vec2 vM;
void main(){ vP=aP; vN=aN; vC=aC; vM=aM; vU=aU; vec3 p=aP; if(uFlip>0.5) p.y=-p.y; gl_Position=uCam*vec4(p,1.); }`;
const NOISE = `
float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float s=0., a=.5; for(int i=0;i<5;i++){ s+=a*noise(p); p=p*2.03+vec2(17.1,9.2); a*=.5; } return s; }`;
const SKY = `
uniform vec2 uPuff;
uniform vec3 uZenith, uHorizon, uSunC, uSunD; uniform float uCloud, uGlow, uShow;
vec3 sky(vec3 d, float clouds){
  float t=clamp(d.y,0.,1.); vec3 c=mix(uHorizon,uZenith,pow(t,.4));
  float s=max(dot(d,uSunD),0.); c+=uSunC*(pow(s,8.)*.05+pow(s,64.)*.10)*uGlow;
  if(clouds>0.&&d.y>.005){ vec2 p=d.xz/(d.y+.14)*1.1+uPuff; float f=fbm(p+.6*vec2(fbm(p*1.7),fbm(p*1.7+5.2))); float k=smoothstep(.47,.7,f)*smoothstep(.01,.09,d.y)*clouds;
    c=mix(c,mix(vec3(.74,.79,.87),vec3(1.16,1.12,1.07),smoothstep(.5,.72,f)),k*.9); }
  return c*uShow; }`;
const FS = `#version 300 es
precision highp float; precision highp sampler2DShadow; precision highp sampler2DArray;
in vec3 vP, vN, vC; in vec2 vU; flat in vec2 vM; out vec4 o;
uniform vec3 uEye; uniform float uFlip, uSeed, uFog, uShine; uniform vec3 uAmb;
struct Lamp { vec4 at; vec3 c; vec4 aim; }; uniform Lamp uL[2]; uniform mat4 uLM[2]; uniform sampler2DShadow uLT0, uLT1; uniform vec2 uTex; uniform sampler2DArray uDec;
${NOISE}${SKY}
float seen(sampler2DShadow t, mat4 m, vec3 p, vec3 n, float persp){
  vec4 q=m*vec4(p+n*uTex.x,1.); if(persp>.5&&q.w<=0.) return 0.; vec3 c=q.xyz/q.w*.5+.5;
  if(any(lessThan(c,vec3(0.)))||any(greaterThan(c,vec3(1.)))) return persp>.5?0.:1.;
  return texture(t,vec3(c.xy,c.z-(persp>.5?2e-6:uTex.y))); }
void main(){
  if(uFlip>.5&&vP.y<.004) discard;
  int id=int(vM.x+.5); float k=vM.y; vec3 a=vC, n=normalize(vN), e=vec3(0.), v=normalize(uEye-(uFlip>.5?vec3(vP.x,-vP.y,vP.z):vP)); if(uFlip>.5) v.y=-v.y; float shine=0., thin=0.;
  if(id!=11&&id!=14&&dot(n,v)<0.) n=-n;
  if(id==0) a*=.95+.1*noise(vP.xz*2.+vP.y*3.);
  else if(id==1){ a*=.94+.12*fbm(vU*1.4+vP.xz*.3); a*=mix(.9,1.,smoothstep(0.,1.6,vP.y)); }
  else if(id==2){ float u=vU.x/.34, r=vU.y/.44, f=fract(r); vec2 c=vec2(floor(u),floor(r)); a*=mix(.62,1.1,.5+.5*cos(6.2832*u))*mix(.68,1.,smoothstep(0.,.2,f)); a=mix(a,a*vec3(1.12,.86,.7),hash(c)*.6); a*=.84+.32*hash(c+7.3); }
  else if(id==3){ a*=.86+.2*noise(vP.xz*9.)+.14*fbm(vP.xz*.22); }
  else if(id==4){ vec2 g=abs(fract(vU/k)-.5); a*=mix(.8,1.,smoothstep(.0,.022/k+.004,.5-max(g.x,g.y))); a*=.93+.1*hash(floor(vU/k))+.06*noise(vP.xz*3.); }
  else if(id==5){ a*=.8+.42*fbm(vP.xz*1.1); if(k>0.) a*=mix(.9,1.12,step(.5,fract(vU.x/k))); a*=.93+.14*noise(vP.xz*14.); }
  else if(id==6){ vec3 r=reflect(-v,n); float f=.06+.94*pow(1.-max(dot(n,v),0.),5.); r.y=abs(r.y)+.02; e=sky(normalize(r),.8)*mix(.16,1.,f)*k*1.15; a*=.5; shine=1.; }
  else if(id==7){ e=a*k; a*=.2; }
  else if(id==8){ vec4 t=texture(uDec,vec3(fract(vU.x),1.-vU.y,floor(vU.x)),-.6); if(t.a<.5) discard; a=pow(t.rgb,vec3(2.2)); e=a*k; }
  else if(id==9){ vec2 p=vU/vec2(.42,.2); p.x+=.5*mod(floor(p.y),2.); vec2 g=fract(p); a*=(.8+.36*hash(floor(p)))*mix(.72,1.,step(.05,g.x)*step(.09,g.y)); }
  else if(id==10){ float f=fbm(vP.xz*.045), g=fbm(vP.xz*.35+9.); a=mix(a,a*vec3(.72,.86,.55),smoothstep(.42,.66,f)); a=mix(a,a*vec3(.78,.7,.62),smoothstep(.12,.5,1.-n.y)); a*=.76+.46*g; float b=noise(vP.xz*.23)*.5+noise(vP.xz*.8+4.)*.5; a=mix(a,vec3(.085,.105,.045),smoothstep(.56,.68,b)*k); }
  else if(id==11){ thin=.38; }
  else if(id==12){ float p=floor(vU.x/k); a*=.8+.34*hash(vec2(p,floor(vU.y/2.4+hash(vec2(p,3.))*4.))); a*=.93+.12*noise(vec2(vU.x*22.,vU.y*1.6)); a*=mix(.7,1.,step(.05,fract(vU.x/k))); }
  else if(id==13){ vec3 r=reflect(-v,n); float f=.045+.8*pow(1.-max(dot(n,v),0.),5.); e=(r.y>0.?sky(r,.7):uAmb*.5)*f*k*uShine; }
  else if(id==14){ float s=fract(vU.x*17.); if(s>.72-.3*vU.y) discard; thin=.45; }
  else if(id==15){ float f=mix(k,1.,pow(1.-max(dot(n,v),0.),4.)); if(hash(gl_FragCoord.xy*.37+uSeed)<f&&uFlip<.5) discard; a*=.8+.3*hash(vec2(floor(vU.x/.055),floor(vU.y/1.9+hash(vec2(floor(vU.x/.055),1.))*3.))); }
  vec3 s=uAmb*a;
  for(int i=0;i<2;i++){ vec3 l; float w=1.; if(uL[i].at.w>.5){ vec3 d=uL[i].at.xyz-vP; float q=dot(d,d); l=d/sqrt(q); w=1./(q+.35)*max(0.,mix(1.,dot(-l,uL[i].aim.xyz),uL[i].aim.w)); } else l=uL[i].at.xyz;
    float c=dot(n,l), b=max(c,0.)+thin*max(-c,0.)*.8; if(thin>0.) b=b*.8+.12; if(b*w<=0.) continue; s+=a*uL[i].c*b*w*(i==0?seen(uLT0,uLM[0],vP,n*sign(c+1e-5),uL[0].at.w):seen(uLT1,uLM[1],vP,n*sign(c+1e-5),uL[1].at.w)); }
  if(shine>0.) s*=.5;
  s+=e; float d=distance(uEye,vP); vec3 far=mix(uHorizon,uZenith,.12)*uShow; s=mix(far,s,exp(-pow(d*uFog,1.35)));
  o=vec4(s,1.); }`;
const SKYFS = `#version 300 es
precision highp float; in vec2 q; out vec4 o; uniform mat4 uInv; uniform vec3 uEye; ${NOISE}${SKY}
void main(){ vec4 p=uInv*vec4(q,1.,1.); o=vec4(sky(normalize(p.xyz/p.w-uEye),uCloud),1.); }`;
const FULL = `#version 300 es
precision highp float; out vec2 q; void main(){ q=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.); gl_Position=vec4(q,.99999,1.); }`;
const DEVELOP = `#version 300 es
precision highp float; in vec2 q; out vec4 o; uniform sampler2D uT; uniform float uExp, uSat, uCon; uniform vec3 uTint;
float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
void main(){ vec4 t=texelFetch(uT,ivec2(gl_FragCoord.xy),0); vec3 c=t.rgb/t.a*uExp*uTint;
  c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14); float l=dot(c,vec3(.2126,.7152,.0722)); c=mix(vec3(l),c,uSat); c=clamp(c,0.,1.);
  c=mix(12.92*c,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c)); c=mix(c,c*c*(3.-2.*c),uCon); o=vec4(c+(hash(gl_FragCoord.xy)-.5)/255.,1.); }`;

const M4 = {
  mul(a, b) { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; },
  look(e, t, up = [0, 1, 0]) { const f = norm(sub(t, e)), s = norm(cross(f, Math.abs(f[1]) > 0.999 ? [0, 0, 1] : up)), u = cross(s, f); return new Float32Array([s[0], u[0], -f[0], 0, s[1], u[1], -f[1], 0, s[2], u[2], -f[2], 0, -dot(s, e), -dot(u, e), dot(f, e), 1]); },
  lens(l, r, b, t, n, f) { return new Float32Array([(2 * n) / (r - l), 0, 0, 0, 0, (2 * n) / (t - b), 0, 0, (r + l) / (r - l), (t + b) / (t - b), -(f + n) / (f - n), -1, 0, 0, (-2 * f * n) / (f - n), 0]); },
  flat(r, n, f) { return new Float32Array([1 / r, 0, 0, 0, 0, 1 / r, 0, 0, 0, 0, -2 / (f - n), 0, 0, 0, -(f + n) / (f - n), 1]); },
  inv(m) { const b = [], a = m; b[0] = a[0] * a[5] - a[1] * a[4]; b[1] = a[0] * a[6] - a[2] * a[4]; b[2] = a[0] * a[7] - a[3] * a[4]; b[3] = a[1] * a[6] - a[2] * a[5]; b[4] = a[1] * a[7] - a[3] * a[5]; b[5] = a[2] * a[7] - a[3] * a[6]; b[6] = a[8] * a[13] - a[9] * a[12]; b[7] = a[8] * a[14] - a[10] * a[12]; b[8] = a[8] * a[15] - a[11] * a[12]; b[9] = a[9] * a[14] - a[10] * a[13]; b[10] = a[9] * a[15] - a[11] * a[13]; b[11] = a[10] * a[15] - a[11] * a[14];
    const d = 1 / (b[0] * b[11] - b[1] * b[10] + b[2] * b[9] + b[3] * b[8] - b[4] * b[7] + b[5] * b[6]); return new Float32Array([a[5] * b[11] - a[6] * b[10] + a[7] * b[9], a[2] * b[10] - a[1] * b[11] - a[3] * b[9], a[13] * b[5] - a[14] * b[4] + a[15] * b[3], a[10] * b[4] - a[9] * b[5] - a[11] * b[3], a[6] * b[8] - a[4] * b[11] - a[7] * b[7], a[0] * b[11] - a[2] * b[8] + a[3] * b[7], a[14] * b[2] - a[12] * b[5] - a[15] * b[1], a[8] * b[5] - a[10] * b[2] + a[11] * b[1], a[4] * b[10] - a[5] * b[8] + a[7] * b[6], a[1] * b[8] - a[0] * b[10] - a[3] * b[6], a[12] * b[4] - a[13] * b[2] + a[15] * b[0], a[9] * b[2] - a[8] * b[4] - a[11] * b[0], a[5] * b[7] - a[4] * b[9] - a[6] * b[6], a[0] * b[9] - a[1] * b[7] + a[2] * b[6], a[13] * b[1] - a[12] * b[3] - a[14] * b[0], a[8] * b[3] - a[9] * b[1] + a[10] * b[0]].map((v) => v * d)); },
};

// Photographs a model. `shot` is the scene's own settings:
//   eye, to, fov      where the camera stands, what it looks at, how wide it sees (degrees, vertical)
//   sun               [compass, height] of the sun in degrees; compass 0 is behind the camera, 90 to its right
//   around, reach     the centre and radius of the part that casts shadows
//   lamps             indoors: [{ at, c, r, aim, wide }] instead of sun and sky
//   and, when a scene needs it: sky, horizon, sunC, cloud, fog, expose, blur, bounce
export async function photograph(canvas, model, shot, { passes = 320, map = 2048 } = {}) {
  const gl = canvas.getContext("webgl2", { antialias: false, preserveDrawingBuffer: true, alpha: false }); if (!gl) throw new Error("No WebGL2 here");
  if (!gl.getExtension("EXT_color_buffer_float") || !gl.getExtension("EXT_float_blend")) throw new Error("No float drawing here");
  const W = canvas.width, H = canvas.height, prog = (v, f) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); } gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); const u = {}; return { p, u: (n) => (n in u ? u[n] : (u[n] = gl.getUniformLocation(p, n))) }; };
  const S = { sky: "#4b86cc", horizon: "#c6dcec", sunC: [3.5, 2.95, 2.25], cloud: 0.9, puff: [3.7, 1.3], show: 1.75, fog: 0, expose: 0.4, blur: 0, bounce: [0.3, 0.26, 0.2], amb: [0.035, 0.036, 0.04], shine: 1, near: 0.5, far: 3000, disc: 1.1, skyPower: 1.25, sat: 0.95, con: 0.18, tint: [1, 1, 1], glow: 1, ...shot };
  const main = prog(VS, FS), skyP = prog(FULL, SKYFS), dev = prog(FULL, DEVELOP), depth = prog(`#version 300 es\nlayout(location=0) in vec3 aP; layout(location=3) in vec2 aM; layout(location=4) in vec2 aU; uniform mat4 uCam; flat out vec2 vM; out vec2 vU; void main(){ vM=aM; vU=aU; gl_Position=uCam*vec4(aP,1.); }`, `#version 300 es\nprecision highp float; precision highp sampler2DArray; flat in vec2 vM; in vec2 vU; uniform sampler2DArray uDec; void main(){ int id=int(vM.x+.5); if(id==14&&fract(vU.x*17.)>.72-.3*vU.y) discard; if(id==7) discard; if(id==8&&texture(uDec,vec3(fract(vU.x),1.-vU.y,floor(vU.x))).a<.5) discard; }`);

  // the model, ground first
  const g = model.ground, s = model.solid, data = new Float32Array(g.n + s.n); data.set(g.a.subarray(0, g.n)); data.set(s.a.subarray(0, s.n), g.n);
  const vao = gl.createVertexArray(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
  [[3, 0], [3, 3], [3, 6], [2, 9], [2, 11]].forEach(([n, at], i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, STRIDE * 4, at * 4); });
  const nG = g.n / STRIDE, nS = s.n / STRIDE;

  // words and pictograms
  const D = 1024, dec = gl.createTexture(); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D_ARRAY, dec); const layers = Math.max(1, model.decals.length);
  gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 9, gl.RGBA8, D, D, layers);
  model.decals.forEach((d, i) => { const c = document.createElement("canvas"); c.width = c.height = D; const x = c.getContext("2d"); x.scale(D / d.w, D / d.h); d.fn(x, d.w, d.h); gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, D, D, 1, gl.RGBA, gl.UNSIGNED_BYTE, c); });
  const fine = gl.getExtension("EXT_texture_filter_anisotropic"); if (fine) gl.texParameterf(gl.TEXTURE_2D_ARRAY, fine.TEXTURE_MAX_ANISOTROPY_EXT, 16);
  gl.generateMipmap(gl.TEXTURE_2D_ARRAY); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

  const target = (fmt, w, h, isDepth) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, fmt, w, h); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, isDepth ? gl.LINEAR : gl.NEAREST], [gl.TEXTURE_MAG_FILTER, isDepth ? gl.LINEAR : gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); if (isDepth) { gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL); } return t; };
  gl.activeTexture(gl.TEXTURE0); const shade = [0, 1].map(() => { const t = target(gl.DEPTH_COMPONENT24, map, map, true), f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, t, 0); gl.drawBuffers([gl.NONE]); return { t, f }; });
  const one = target(gl.RGBA32F, W, H), sum = target(gl.RGBA32F, W, H), fbOne = gl.createFramebuffer(), fbSum = gl.createFramebuffer(), zb = gl.createRenderbuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbOne); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, one, 0); gl.bindRenderbuffer(gl.RENDERBUFFER, zb); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT32F, W, H); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, zb);
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbSum); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, sum, 0); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
  const addP = prog(FULL, `#version 300 es\nprecision highp float; out vec4 o; uniform sampler2D uT; void main(){ o=vec4(min(texelFetch(uT,ivec2(gl_FragCoord.xy),0).rgb,vec3(14.)),1.); }`);

  const rad = Math.PI / 180, R = mulberry(11), zen = lin(S.sky), hor = lin(S.horizon), sunA = S.sun ? S.sun[0] * rad : 0, sunH = S.sun ? S.sun[1] * rad : 1, view = norm(sub(S.to, S.eye)), yaw = Math.atan2(view[0], view[2]) + Math.PI;
  const sunD = [Math.sin(yaw + sunA) * Math.cos(sunH), Math.sin(sunH), Math.cos(yaw + sunA) * Math.cos(sunH)], frac = (v) => v - Math.floor(v);
  const total = S.lamps ? S.lamps.reduce((a, l) => a + (l.weight = Math.max(...l.c)), 0) : 0;
  const lampAt = (u) => { let a = u * total; for (const l of S.lamps) { a -= l.weight; if (a <= 0) return l; } return S.lamps[S.lamps.length - 1]; };
  const setSky = (P) => { gl.uniform3fv(P.u("uZenith"), zen); gl.uniform3fv(P.u("uHorizon"), hor); gl.uniform3fv(P.u("uSunC"), S.sunC); gl.uniform3fv(P.u("uSunD"), sunD); gl.uniform1f(P.u("uCloud"), S.cloud); gl.uniform1f(P.u("uShow"), S.show); gl.uniform2fv(P.u("uPuff"), S.puff); gl.uniform1f(P.u("uGlow"), S.lamps && !S.sun ? 0 : S.glow); };

  gl.enable(gl.DEPTH_TEST);
  for (let i = 0; i < passes; i++) {
    // where the light comes from this time
    const lights = []; const j = [frac(0.5 + i * 0.754877666), frac(0.5 + i * 0.569840291), frac(0.5 + i * 0.618033989), frac(0.5 + i * 0.4142135)];
    const far = (d, c, up) => { const o = add(S.around, mul(d, S.reach * 1.5)), roll = R() * 6.283, u = Math.abs(d[1]) > 0.95 ? [1, 0, 0] : [0, 1, 0], a = norm(cross(d, u)), b = cross(d, a), V = M4.look(o, S.around, add(mul(a, Math.cos(roll)), mul(b, Math.sin(roll)))); return { at: [...d, 0], c, aim: [0, 0, 0, 0], M: M4.mul(M4.flat(S.reach, 0.1, S.reach * 3), V), up }; };
    const near = (l) => { const t = R() * 6.283, r = (l.r || 0.05) * Math.sqrt(R()), p = [l.at[0] + Math.cos(t) * r, l.at[1], l.at[2] + Math.sin(t) * r], aim = norm(l.aim || [0, -1, 0]), k = Math.tan(((l.wide || 150) / 2) * rad) * 0.05; return { at: [...p, 1], c: mul(l.c, (total / l.weight) * (S.lampPower || 1)), aim: [...aim, l.even ? 0 : 1], M: M4.mul(M4.lens(-k, k, -k, k, 0.05, S.reach * 3), M4.look(p, add(p, aim))), up: true }; };
    if (S.sun) { const t = R() * 6.283, r = S.disc * rad * Math.sqrt(R()), a = norm(cross(sunD, [0, 1, 0])), b = cross(sunD, a); lights.push(far(norm(add(sunD, add(mul(a, Math.cos(t) * r), mul(b, Math.sin(t) * r)))), S.sunC, true)); } else if (S.lamps) lights.push(near(lampAt(j[2])));
    if (S.lamps && (!S.sun || i % 2)) lights.push(near(lampAt(S.sun ? j[2] : frac(j[2] + 0.5))));
    else { const y = j[0] * 2 - 1, t = j[1] * 6.283, q = Math.sqrt(1 - y * y), d = [q * Math.cos(t), y, q * Math.sin(t)]; const c = y > 0 ? mix(hor, zen, Math.pow(y, 0.4)) : S.bounce; lights.push(far(d, mul(c, (S.lamps ? 8 : 4) * (y > 0 ? S.skyPower : 1)), y > 0)); }
    if (S.lamps && S.sun && i % 2) lights[1].c = mul(lights[1].c, 2);
    // shadows
    gl.useProgram(depth.p); gl.viewport(0, 0, map, map); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 3); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D_ARRAY, dec); gl.uniform1i(depth.u("uDec"), 2);
    lights.forEach((l, k) => { gl.bindFramebuffer(gl.FRAMEBUFFER, shade[k].f); gl.clear(gl.DEPTH_BUFFER_BIT); gl.uniformMatrix4fv(depth.u("uCam"), false, l.M); if (l.up) gl.drawArrays(gl.TRIANGLES, 0, nG + nS); else gl.drawArrays(gl.TRIANGLES, nG, nS); });
    gl.disable(gl.POLYGON_OFFSET_FILL);
    // the exposure: the camera shifts a hair each time, which smooths every edge
    const tent = (u) => (u < 0.5 ? Math.sqrt(2 * u) - 1 : 1 - Math.sqrt(2 - 2 * u)) * 0.85, dx = tent(R()), dy = tent(R()), T = Math.tan((S.fov / 2) * rad) * S.near, A = T * (W / H), dist = S.focus || len(sub(S.to, S.eye)), la = R() * 6.283, lr = S.blur * Math.sqrt(R()), f = norm(sub(S.to, S.eye)), sd = norm(cross(f, [0, 1, 0])), up = cross(sd, f), lx = Math.cos(la) * lr, ly = Math.sin(la) * lr;
    const eye = add(S.eye, add(mul(sd, lx), mul(up, ly))), sx = (dx / W) * 2 * A - (lx * S.near) / dist, sy = (dy / H) * 2 * T - (ly * S.near) / dist, C = M4.mul(M4.lens(-A + sx, A + sx, -T + sy, T + sy, S.near, S.far), M4.look(eye, add(eye, f)));
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbOne); gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.useProgram(main.p); const u = main.u; setSky(main); gl.uniform3fv(u("uEye"), eye); gl.uniform3fv(u("uAmb"), S.amb); gl.uniform1f(u("uFog"), S.fog); gl.uniform1f(u("uSeed"), R() * 97); gl.uniform1f(u("uShine"), S.shine); gl.uniform2f(u("uTex"), S.lamps && !S.sun ? 0.03 : (S.reach * 2 * 1.3) / map, S.lamps && !S.sun ? 0 : 0.0006);
    gl.uniformMatrix4fv(u("uCam"), false, C); lights.forEach((l, k) => { gl.uniform4fv(u(`uL[${k}].at`), l.at); gl.uniform3fv(u(`uL[${k}].c`), l.c); gl.uniform4fv(u(`uL[${k}].aim`), l.aim); gl.uniformMatrix4fv(u(`uLM[${k}]`), false, l.M); gl.activeTexture(gl.TEXTURE0 + k); gl.bindTexture(gl.TEXTURE_2D, shade[k].t); }); gl.uniform1i(u("uLT0"), 0); gl.uniform1i(u("uLT1"), 1); gl.uniform1i(u("uDec"), 2);
    if (S.mirror) { gl.uniform1f(u("uFlip"), 1); gl.drawArrays(gl.TRIANGLES, 0, nG + nS); } gl.uniform1f(u("uFlip"), 0); gl.drawArrays(gl.TRIANGLES, 0, nG + nS);
    gl.depthFunc(gl.LEQUAL); gl.useProgram(skyP.p); setSky(skyP); gl.uniform3fv(skyP.u("uEye"), eye); gl.uniformMatrix4fv(skyP.u("uInv"), false, M4.inv(C)); if (!S.dark) gl.drawArrays(gl.TRIANGLES, 0, 3); gl.depthFunc(gl.LESS);
    // onto the pile
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbSum); gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.useProgram(addP.p); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, one); gl.uniform1i(addP.u("uT"), 0); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST);
    if (i % 16 === 15) { gl.finish(); await new Promise((r) => setTimeout(r)); }
  }
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); gl.disable(gl.DEPTH_TEST); gl.useProgram(dev.p); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, sum); gl.uniform1i(dev.u("uT"), 0); gl.uniform1f(dev.u("uExp"), S.expose); gl.uniform1f(dev.u("uSat"), S.sat); gl.uniform1f(dev.u("uCon"), S.con); gl.uniform3fv(dev.u("uTint"), S.tint); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.finish();
  const err = gl.getError(); if (err) throw new Error("WebGL error " + err);
  const info = gl.getExtension("WEBGL_debug_renderer_info"); return { triangles: Math.round((nG + nS) / 3), gpu: info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : "" };
}
