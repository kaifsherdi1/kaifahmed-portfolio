// Small sampling toolkit used by build-formations.mjs. Deterministic: same input, same dots.
let seed = 20261215
export const rnd = () => {
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
export const shuffle = (a) => {
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] }
  return a
}

/** Weighted Voronoi stippling: n points spread evenly, denser where density is higher. */
export function stipple(density, w, h, n, iterations = 24) {
  const cum = new Float64Array(w * h)
  let total = 0
  for (let i = 0; i < cum.length; i++) { total += density[i]; cum[i] = total }
  const px = new Float64Array(n), py = new Float64Array(n)
  for (let k = 0; k < n; k++) {
    const t = ((k + rnd()) / n) * total
    let lo = 0, hi = cum.length - 1
    while (lo < hi) { const m = (lo + hi) >> 1; if (cum[m] < t) lo = m + 1; else hi = m }
    px[k] = (lo % w) + rnd(); py[k] = Math.floor(lo / w) + rnd()
  }
  const cell = Math.max(1.5, Math.sqrt((w * h) / n))
  const gw = Math.ceil(w / cell), gh = Math.ceil(h / cell)
  for (let it = 0; it < iterations; it++) {
    const head = new Int32Array(gw * gh).fill(-1), next = new Int32Array(n)
    for (let k = 0; k < n; k++) {
      const c = Math.min(gh - 1, Math.floor(py[k] / cell)) * gw + Math.min(gw - 1, Math.floor(px[k] / cell))
      next[k] = head[c]; head[c] = k
    }
    const sx = new Float64Array(n), sy = new Float64Array(n), sw = new Float64Array(n)
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const d = density[y * w + x]
      if (d <= 0) continue
      const X = x + 0.5, Y = y + 0.5, cx = Math.floor(X / cell), cy = Math.floor(Y / cell)
      let best = -1, bd = Infinity
      for (let r = 0; r < 40; r++) {
        if (best >= 0 && (r - 1) * cell > Math.sqrt(bd)) break
        for (let j = cy - r; j <= cy + r; j++) {
          if (j < 0 || j >= gh) continue
          const edge = j === cy - r || j === cy + r
          for (let i = cx - r; i <= cx + r; i += edge ? 1 : Math.max(1, 2 * r)) {
            if (i < 0 || i >= gw) continue
            for (let k = head[j * gw + i]; k >= 0; k = next[k]) {
              const q = (px[k] - X) ** 2 + (py[k] - Y) ** 2
              if (q < bd) { bd = q; best = k }
            }
          }
        }
      }
      if (best >= 0) { sx[best] += X * d; sy[best] += Y * d; sw[best] += d }
    }
    for (let k = 0; k < n; k++) if (sw[k] > 0) { px[k] = sx[k] / sw[k]; py[k] = sy[k] / sw[k] }
  }
  return Array.from({ length: n }, (_, k) => [px[k], py[k]])
}

/** Pick n evenly spaced points out of a large random set of 3D candidates. */
export function even(candidates, n) {
  shuffle(candidates)
  const picked = [], used = new Uint8Array(candidates.length)
  let r = 0.06
  const grid = new Map()
  const build = () => { grid.clear(); for (const p of picked) add(p) }
  const key = (x, y, z) => `${Math.floor(x / r)},${Math.floor(y / r)},${Math.floor(z / r)}`
  const add = (p) => { const k = key(...p); const g = grid.get(k); if (g) g.push(p); else grid.set(k, [p]) }
  while (picked.length < n && r > 1e-4) {
    build()
    for (let i = 0; i < candidates.length && picked.length < n; i++) {
      if (used[i]) continue
      const [x, y, z] = candidates[i]
      let ok = true
      for (let a = -1; a <= 1 && ok; a++) for (let b = -1; b <= 1 && ok; b++) for (let c = -1; c <= 1 && ok; c++)
        for (const q of grid.get(key(x + a * r, y + b * r, z + c * r)) ?? [])
          if ((q[0] - x) ** 2 + (q[1] - y) ** 2 + (q[2] - z) ** 2 < r * r) { ok = false; break }
      if (ok) { used[i] = 1; picked.push(candidates[i]); add(candidates[i]) }
    }
    r *= 0.9
  }
  return picked
}

/** Tiny raster to draw flat shapes on, then stipple. */
export class Raster {
  constructor(w, h) { this.w = w; this.h = h; this.d = new Float32Array(w * h) }
  fill(test, v = 1, box = [0, 0, this.w, this.h]) {
    const [x0, y0, x1, y1] = box.map(Math.round)
    for (let y = Math.max(0, y0); y < Math.min(this.h, y1); y++) for (let x = Math.max(0, x0); x < Math.min(this.w, x1); x++)
      if (test(x + 0.5, y + 0.5)) this.d[y * this.w + x] = v
    return this
  }
  roundRect(x, y, w, h, r, v = 1, stroke = 0) {
    const sd = (X, Y) => {
      const qx = Math.abs(X - x - w / 2) - w / 2 + r, qy = Math.abs(Y - y - h / 2) - h / 2 + r
      return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r
    }
    return this.fill((X, Y) => { const s = sd(X, Y); return stroke ? s <= 0 && s > -stroke : s <= 0 }, v, [x - 1, y - 1, x + w + 1, y + h + 1])
  }
  polygon(rings) {
    for (let y = 0; y < this.h; y++) {
      const xs = []
      for (const r of rings) for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
        const [x1, y1] = r[i], [x2, y2] = r[j], Y = y + 0.5
        if (y1 > Y !== y2 > Y) xs.push(x1 + ((Y - y1) / (y2 - y1)) * (x2 - x1))
      }
      xs.sort((a, b) => a - b)
      for (let k = 0; k + 1 < xs.length; k += 2)
        for (let x = Math.max(0, Math.round(xs[k])); x < Math.min(this.w, Math.round(xs[k + 1])); x++) this.d[y * this.w + x] = 1
    }
    return this
  }
}
