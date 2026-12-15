// Path-data simplifier for bundled exercise art. Flattens traced SVG outlines to polylines, simplifies them
// (Douglas-Peucker), drops specks, and emits compact relative integer path data in a scaled coordinate space.
const ARGS = { M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 2, A: 7, Z: 0 };

export function parsePath(d) {
  const segs = [];
  const NUM = /[-+]?(?:\d*\.\d+|\d+\.?)(?:[eE][-+]?\d+)?/y;
  let i = 0, cmd = null;
  const skip = () => { while (i < d.length && /[\s,]/.test(d[i])) i++; };
  while (true) {
    skip();
    if (i >= d.length) break;
    if (/[a-zA-Z]/.test(d[i])) {
      cmd = d[i++];
      if (/z/i.test(cmd)) { segs.push({ cmd: 'Z', args: [] }); continue; }
    } else if (!cmd || /z/i.test(cmd)) throw new Error('bad path near ' + d.slice(i, i + 12));
    const n = ARGS[cmd.toUpperCase()];
    const args = [];
    for (let k = 0; k < n; k++) {
      skip();
      if (cmd.toUpperCase() === 'A' && (k === 3 || k === 4)) { // arc flags are single characters and may touch the next number
        if (d[i] !== '0' && d[i] !== '1') throw new Error('bad arc flag near ' + d.slice(i, i + 12));
        args.push(+d[i++]);
        continue;
      }
      NUM.lastIndex = i;
      const m = NUM.exec(d);
      if (!m) throw new Error('bad path near ' + d.slice(i, i + 12));
      args.push(+m[0]);
      i = NUM.lastIndex;
    }
    segs.push({ cmd, args });
    if (cmd === 'M') cmd = 'L';
    else if (cmd === 'm') cmd = 'l';
  }
  return segs;
}

/** Absolute segments (M L H→L V→L C S→C Q T→Q A Z). */
export function toAbsolute(segs) {
  const out = [];
  let x = 0, y = 0, sx = 0, sy = 0, lc = null, lq = null;
  for (const { cmd, args: a } of segs) {
    const rel = cmd === cmd.toLowerCase() && cmd !== 'Z';
    const U = cmd.toUpperCase();
    const ox = rel ? x : 0, oy = rel ? y : 0;
    if (U === 'A') { x = a[5] + ox; y = a[6] + oy; out.push(['A', a[0], a[1], a[2], a[3], a[4], x, y]); lc = lq = null; continue; }
    if (U === 'Z') { out.push(['Z']); x = sx; y = sy; lc = lq = null; continue; }
    if (U === 'M') { x = a[0] + ox; y = a[1] + oy; sx = x; sy = y; out.push(['M', x, y]); lc = lq = null; }
    else if (U === 'L') { x = a[0] + ox; y = a[1] + oy; out.push(['L', x, y]); lc = lq = null; }
    else if (U === 'H') { x = a[0] + ox; out.push(['L', x, y]); lc = lq = null; }
    else if (U === 'V') { y = a[0] + oy; out.push(['L', x, y]); lc = lq = null; }
    else if (U === 'C') { const p = [a[0] + ox, a[1] + oy, a[2] + ox, a[3] + oy, a[4] + ox, a[5] + oy]; out.push(['C', ...p]); lc = [p[2], p[3]]; lq = null; x = p[4]; y = p[5]; }
    else if (U === 'S') { const c1 = lc ? [2 * x - lc[0], 2 * y - lc[1]] : [x, y]; const p = [...c1, a[0] + ox, a[1] + oy, a[2] + ox, a[3] + oy]; out.push(['C', ...p]); lc = [p[2], p[3]]; lq = null; x = p[4]; y = p[5]; }
    else if (U === 'Q') { const p = [a[0] + ox, a[1] + oy, a[2] + ox, a[3] + oy]; out.push(['Q', ...p]); lq = [p[0], p[1]]; lc = null; x = p[2]; y = p[3]; }
    else if (U === 'T') { const c = lq ? [2 * x - lq[0], 2 * y - lq[1]] : [x, y]; const p = [...c, a[0] + ox, a[1] + oy]; out.push(['Q', ...p]); lq = c; lc = null; x = p[2]; y = p[3]; }
  }
  return out;
}

function flatten(abs, scale) {
  const subs = [];
  let cur = null, x = 0, y = 0;
  const steps = (pts) => { let l = 0; for (let i = 2; i < pts.length; i += 2) l += Math.hypot(pts[i] - pts[i - 2], pts[i + 1] - pts[i - 1]); return Math.max(2, Math.ceil((l * scale) / 2)); };
  for (const seg of abs) {
    const c = seg[0];
    if (c === 'M') { cur = [[seg[1] * scale, seg[2] * scale]]; subs.push(cur); x = seg[1]; y = seg[2]; }
    else if (c === 'Z') { if (cur) { x = cur[0][0] / scale; y = cur[0][1] / scale; } }
    else if (c === 'L') { cur.push([seg[1] * scale, seg[2] * scale]); x = seg[1]; y = seg[2]; }
    else if (c === 'C' || c === 'Q') {
      const pts = [x, y, ...seg.slice(1)];
      const n = steps(pts);
      for (let k = 1; k <= n; k++) {
        const t = k / n, u = 1 - t;
        let px, py;
        if (c === 'C') {
          px = u * u * u * x + 3 * u * u * t * seg[1] + 3 * u * t * t * seg[3] + t * t * t * seg[5];
          py = u * u * u * y + 3 * u * u * t * seg[2] + 3 * u * t * t * seg[4] + t * t * t * seg[6];
        } else {
          px = u * u * x + 2 * u * t * seg[1] + t * t * seg[3];
          py = u * u * y + 2 * u * t * seg[2] + t * t * seg[4];
        }
        cur.push([px * scale, py * scale]);
      }
      x = seg[seg.length - 2]; y = seg[seg.length - 1];
    } else if (c === 'A') {
      // Arcs are rare in the sources: approximate by their chord (checked by the build's visual review).
      cur.push([seg[6] * scale, seg[7] * scale]); x = seg[6]; y = seg[7];
    }
  }
  return subs;
}

const area = (poly) => { let a = 0; for (let i = 0; i < poly.length; i++) { const [x1, y1] = poly[i], [x2, y2] = poly[(i + 1) % poly.length]; a += x1 * y2 - x2 * y1; } return Math.abs(a) / 2; };

function dp(pts, tol) {
  if (pts.length < 3) return pts;
  const keep = new Uint8Array(pts.length);
  keep[0] = keep[pts.length - 1] = 1;
  const stack = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop();
    const [ax, ay] = pts[a], [bx, by] = pts[b];
    const dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy);
    let best = -1, bi = -1;
    for (let i = a + 1; i < b; i++) {
      const d = len === 0 ? Math.hypot(pts[i][0] - ax, pts[i][1] - ay) : Math.abs(dy * pts[i][0] - dx * pts[i][1] + bx * ay - by * ax) / len;
      if (d > best) { best = d; bi = i; }
    }
    if (best > tol) { keep[bi] = 1; stack.push([a, bi], [bi, b]); }
  }
  return pts.filter((_, i) => keep[i]);
}

/** Simplify to a compact relative polyline path. `scale` maps source units to output units; `tol` and `minArea` are in output units. */
export function simplifyPath(d, { scale = 0.5, tol = 0.6, minArea = 3 } = {}) {
  const subs = flatten(toAbsolute(parsePath(d)), scale);
  let out = '';
  for (const sub of subs) {
    if (sub.length < 3 || area(sub) < minArea) continue;
    // Closed ring: split at the two most distant points so DP keeps both ends.
    let far = 0, fd = -1;
    for (let i = 1; i < sub.length; i++) { const dd = Math.hypot(sub[i][0] - sub[0][0], sub[i][1] - sub[0][1]); if (dd > fd) { fd = dd; far = i; } }
    const a = dp(sub.slice(0, far + 1), tol), b = dp([...sub.slice(far), sub[0]], tol);
    const ring = [...a, ...b.slice(1, -1)].map(([x, y]) => [Math.round(x), Math.round(y)]);
    const dedup = ring.filter((q, i) => i === 0 || q[0] !== ring[i - 1][0] || q[1] !== ring[i - 1][1]);
    if (dedup.length < 3) continue;
    let [px, py] = dedup[0];
    out += 'M' + px + ' ' + py;
    let seg = '';
    for (let i = 1; i < dedup.length; i++) {
      for (const t of [dedup[i][0] - px, dedup[i][1] - py]) seg += (t < 0 || seg === '' ? '' : ' ') + t;
      px = dedup[i][0]; py = dedup[i][1];
    }
    out += 'l' + seg + 'z';
  }
  return out;
}

/** Average line thickness of simplified path data from simplifyPath (even-odd ink area / perimeter, times two), in its own units. */
export function inkThickness(d) {
  const rings = [];
  let perimeter = 0;
  for (const m of d.matchAll(/M(-?\d+) (-?\d+)l([^z]*)z/g)) {
    let x = +m[1], y = +m[2];
    const pts = [[x, y]];
    const n = m[3].match(/-?\d+/g).map(Number);
    for (let i = 0; i + 1 < n.length; i += 2) { x += n[i]; y += n[i + 1]; pts.push([x, y]); }
    rings.push(pts);
    for (let i = 0; i < pts.length; i++) { const [a, b] = pts[i], [c, e] = pts[(i + 1) % pts.length]; perimeter += Math.hypot(c - a, e - b); }
  }
  let minY = Infinity, maxY = -Infinity;
  for (const r of rings) for (const [, y] of r) { minY = Math.min(minY, y); maxY = Math.max(maxY, y); }
  let area = 0;
  for (let row = Math.floor(minY); row < Math.ceil(maxY); row++) {
    const yc = row + 0.5, xs = [];
    for (const r of rings) for (let i = 0; i < r.length; i++) {
      const [x1, y1] = r[i], [x2, y2] = r[(i + 1) % r.length];
      if (y1 <= yc !== y2 <= yc) xs.push(x1 + ((yc - y1) / (y2 - y1)) * (x2 - x1));
    }
    xs.sort((a, b) => a - b);
    for (let i = 0; i + 1 < xs.length; i += 2) area += xs[i + 1] - xs[i];
  }
  return perimeter ? (2 * area) / perimeter : 0;
}
