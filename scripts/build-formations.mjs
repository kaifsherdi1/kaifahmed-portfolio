// Dot positions for the eight stops -> public/dots/<name>.bin + src/generated/shapes.json
// Every shape uses the same number of dots: one per application. The last `progressed` dots are the gold ones, so they are drawn on top.
// Run one shape only:  node scripts/build-formations.mjs portrait
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { PNG } from 'pngjs'
import { Raster, even, rnd, shuffle, stipple } from './geometry.mjs'

const totals = JSON.parse(readFileSync('src/generated/totals.json', 'utf8'))
const roles = JSON.parse(readFileSync('src/generated/roles.json', 'utf8'))
const borders = JSON.parse(readFileSync('assets/countries.json', 'utf8'))
const N = totals.applications, G = totals.progressed
const TAU = Math.PI * 2
const RANGE = 3, SIZE_RANGE = 0.4

const rotX = ([x, y, z], a) => [x, y * Math.cos(a) - z * Math.sin(a), y * Math.sin(a) + z * Math.cos(a)]
const dot = (p, size, gold = false) => ({ p, size, gold })
const repeat = (n, f) => Array.from({ length: n }, (_, i) => f(i))

/* ---------- 0. portrait ---------- */
function portrait() {
  const png = PNG.sync.read(readFileSync('assets/portrait.png')) // R = tone, A = cutout
  const { width: w, height: h, data } = png
  const tone = new Float32Array(w * h), fade = new Float32Array(w * h), dens = new Float32Array(w * h)
  for (let i = 0; i < w * h; i++) {
    const a = data[i * 4 + 3] / 255, l = data[i * 4] / 255
    tone[i] = l; fade[i] = a
    dens[i] = a < 0.04 ? 0 : a * (0.085 + 0.9 * l)
  }
  const k = 2 / h
  const dots = stipple(dens, w, h, N, 30).map(([x, y]) => {
    const i = Math.min(h - 1, Math.floor(y)) * w + Math.min(w - 1, Math.floor(x))
    const X = (x - w / 2) * k, Y = (h / 2 - y) * k
    // flat, because the dots turn into the photo, which stands exactly here (see Stage.photo)
    return dot([X, Y, (rnd() - 0.5) * 0.03], (0.0058 + 0.0056 * tone[i]) * (0.35 + 0.65 * fade[i]))
  })
  return { dots, sway: 0.1 }
}

/* ---------- 1. light bulb ---------- */
function bulb() {
  const pts = { glass: [], base: [], wire: [] }
  const R = 0.64, cy = 0.36, neckR = 0.27, neckY = -0.46
  // radius of the glass at height y
  const t0 = cy - R * 0.62
  const glassR = (y) => {
    if (y >= t0) return Math.sqrt(Math.max(0, R * R - (y - cy) ** 2))
    const a = Math.sqrt(R * R - (t0 - cy) ** 2), u = (y - neckY) / (t0 - neckY)
    return neckR + (a - neckR) * (u * u * (3 - 2 * u) * 0.55 + u * u * 0.45)
  }
  while (pts.glass.length < 52000) {
    const y = neckY + rnd() * (cy + R - neckY), r = glassR(y), slope = (glassR(y + 1e-3) - glassR(y - 1e-3)) / 2e-3
    if (rnd() * R * 2.2 > r * Math.hypot(1, Math.min(8, Math.abs(slope)))) continue
    const a = rnd() * TAU
    pts.glass.push([Math.cos(a) * r, y, Math.sin(a) * r])
  }
  for (let i = 0; i < 26000; i++) {
    const u = rnd(), y = neckY - 0.02 - u * 0.4, a = rnd() * TAU
    const r = 0.25 + 0.022 * Math.sin((y * 15.5 + a / TAU) * TAU) - (u > 0.9 ? (u - 0.9) * 0.9 : 0)
    pts.base.push([Math.cos(a) * r, y, Math.sin(a) * r])
  }
  for (let i = 0; i < 5000; i++) {
    const r = 0.13 * Math.sqrt(rnd()), a = rnd() * TAU
    pts.base.push([Math.cos(a) * r, -0.95 + 0.06 * (r / 0.13), Math.sin(a) * r])
  }
  // two support wires and a coiled filament
  for (let i = 0; i < 26000; i++) {
    const u = rnd(), side = rnd() < 0.5 ? -1 : 1, a = rnd() * TAU
    if (i % 5 < 2) {
      const x = side * (0.07 + 0.17 * u * u), y = neckY + u * 0.82
      pts.wire.push([x + Math.cos(a) * 0.008, y, Math.sin(a) * 0.008])
    } else {
      const x = (u - 0.5) * 0.48, c = u * TAU * 11
      pts.wire.push([x, 0.36 + 0.05 * Math.sin(u * Math.PI) + Math.cos(c) * 0.052 + Math.cos(a) * 0.006, Math.sin(c) * 0.052 + Math.sin(a) * 0.006])
    }
  }
  const nw = Math.round(N * 0.17), nb = Math.round(N * 0.27)
  return { sway: 0.5, dots: shuffle([
    ...even(pts.glass, N - nw - nb).map((p) => dot(p, 0.0075)),
    ...even(pts.base, nb).map((p) => dot(p, 0.011)),
    ...even(pts.wire, nw).map((p) => dot(p, 0.0105)),
  ]) }
}

/* ---------- 2. two browser windows with code; the code turns into real websites (src/scene/sites.ts) ---------- */
const WINDOW = { w: 1000, h: 572, page: [14, 96, 972, 463], bar: [186, 24, 628, 42] } // in window pixels
function browser() {
  const { w, h, bar } = WINDOW, k = 1.6 / w
  // [indent, token widths…]
  const codes = [
    [[0, 90, 150, 40], [1, 70, 210], [1, 120, 60, 180, 50], [2, 160, 90], [2, 60, 240, 120], [3, 200, 70], [2, 50], [1, 110, 170], [0, 60]],
    [[0, 130, 60], [1, 90, 170, 70], [2, 210, 110], [2, 80, 60, 190], [3, 150, 90], [2, 120], [1, 60, 220, 80], [1, 100, 60], [0, 40]],
  ]
  // the first window stands in front, lower left; the second behind it, upper right
  const windows = [{ p: [-0.2, -0.35, 0.16] }, { p: [0.2, 0.35, -0.16] }]
  const dots = windows.flatMap(({ p }, i) => {
    const ink = new Raster(w, h)
    ink.roundRect(0, 0, w - 1, h - 1, 26, 1, 11)
    ink.fill((x, y) => y > 84 && y < 93, 1, [8, 80, w - 8, 96])
    for (const cx of [46, 86, 126]) ink.fill((x, y) => Math.hypot(x - cx, y - 45) < 12, 1, [cx - 14, 30, cx + 14, 60])
    ink.roundRect(bar[0], bar[1], bar[2], bar[3], 21, 0.4)
    codes[i].forEach(([ind, ...tok], row) => {
      const y = 126 + row * 46
      ink.roundRect(34, y + 2, 22, 18, 9, 0.3)
      let x = 96 + ind * 56
      tok.forEach((t, j) => { ink.roundRect(x, y, t, 22, 11, [0.8, 0.5, 0.35][j % 3]); x += t + 20 })
    })
    const n = i ? N - Math.round(N / 2) : Math.round(N / 2)
    return stipple(ink.d, w, h, n, 16).map(([x, y]) => dot([(x - w / 2) * k + p[0], (h / 2 - y) * k + p[1], p[2]], 0.0072))
  })
  const rect = ([x, y, rw, rh]) => [(x + rw / 2 - w / 2) * k, (h / 2 - y - rh / 2) * k, rw * k, rh * k] // centre and size, measured from the middle of the window
  return { sway: 0.16, dots: shuffle(dots), windows: windows.map(({ p }) => ({ p, size: [w * k, h * k], page: rect(WINDOW.page), bar: rect(bar) })) }
}

/* ---------- 3. applications sorted into two blocks ---------- */
function blocks() {
  const rows = 118, s = 2 / rows, gap = 9
  const cells = (n, x0) => repeat(n, (i) => [(x0 + Math.floor(i / rows)) * s, (i % rows) * s - 1, 0])
  const rest = N - G, colsRest = Math.ceil(rest / rows), colsGold = Math.ceil(G / rows)
  const half = ((colsRest + gap + colsGold) * s) / 2
  const shift = (z) => ([x, y]) => [x - half, y, z]
  const gold = cells(G, colsRest + gap).map(shift(0.16)), chalk = cells(rest, 0).map(shift(-0.04))
  const mid = (a, b) => ((a + b) / 2) * s - half
  return { sway: 0.26, dots: [...shuffle(chalk).map((p) => dot(p, 0.0105)), ...shuffle(gold).map((p) => dot(p, 0.0118, true))],
    labels: [
      { text: `${rest.toLocaleString('en-US')} not progressed`, p: [mid(0, colsRest), 1.0, -0.04] },
      { text: `${G.toLocaleString('en-US')} progressed`, p: [mid(colsRest + gap, colsRest + gap + colsGold), 1.0, 0.16], gold: true },
    ] }
}

/* ---------- 4–6. country maps, one gold column per hiring city ---------- */
const METRO = 'Metro Manila'
const CITY = {
  Kolkata: [88.36, 22.57], Mumbai: [72.88, 19.08], Pune: [73.86, 18.52], Bengaluru: [77.59, 12.97], Hyderabad: [78.48, 17.39],
  Chennai: [80.27, 13.08], Indore: [75.86, 22.72], Gurugram: ['Delhi NCR', 77.2, 28.5], Noida: ['Delhi NCR', 77.2, 28.5],
  'Quezon City': [METRO, 121.03, 14.6], Makati: [METRO], Taguig: [METRO], Pasig: [METRO], Manila: [METRO], Pasay: [METRO], Mandaluyong: [METRO],
  Alabang: [METRO], Cebu: [123.89, 10.32], Davao: [125.6, 7.1], 'Cagayan de Oro': [124.65, 8.48], Pampanga: [120.69, 15.07],
}
const BESIDE = { Mumbai: -1, Bengaluru: -1, Pune: 1, Chennai: 1, Davao: 1, Pampanga: -1 } // label to the right (1) or left (-1) of the column instead of above it
function map(country, { tilt, maxHeight = 0.6, radius = 0.024 }) {
  const polys = borders[country], all = polys.flatMap((p) => p[0])
  const lon = all.map((c) => c[0]), lat = all.map((c) => c[1])
  const [x0, x1, y0, y1] = [Math.min(...lon), Math.max(...lon), Math.min(...lat), Math.max(...lat)]
  const squash = Math.cos((((y0 + y1) / 2) * Math.PI) / 180)
  const H = 2 / Math.max(y1 - y0, (x1 - x0) * squash * 0.8)
  const toMap = ([a, b]) => [(a - (x0 + x1) / 2) * squash * H, (b - (y0 + y1) / 2) * H]
  const res = 420, w = Math.ceil((x1 - x0) * squash * H * res) + 6, h = Math.ceil((y1 - y0) * H * res) + 6
  const r = new Raster(w, h)
  for (const p of polys) r.polygon(p.map((ring) => ring.map((c) => { const [x, y] = toMap(c); return [x * res + w / 2, h / 2 - y * res] })))
  const back = ([x, y]) => [(x - w / 2) / res, (h / 2 - y) / res, 0]

  // roles per city (Metro Manila counts as one)
  const hubs = new Map()
  for (const role of roles.filter((q) => q.country === country)) {
    const names = new Set(role.cities.filter((c) => CITY[c]).map((c) => (typeof CITY[c][0] === 'string' ? CITY[c][0] : c)))
    for (const n of names) hubs.set(n, (hubs.get(n) ?? 0) + 1)
  }
  const at = (n) => { const v = CITY[n] ?? Object.values(CITY).find((c) => c[0] === n && c.length === 3); return toMap(v.slice(-2)) }
  const land = shuffle(stipple(r.d, w, h, hubs.size ? N - G : G, 22).map(back))
  const area = r.d.reduce((a, b) => a + b, 0) / res / res
  const size = Math.min(0.0135, 0.72 * Math.sqrt(area / land.length))
  const tip = (p) => rotX(p, -tilt)
  if (!hubs.size) {
    // no cities named in the role titles: stack one outline per role, with the progressed dots as the top layer
    const layers = totals.countries[country].listed - 1, // plus the gold one on top
       gap = 0.034, rings = polys.map((p) => p[0].map(toMap)), lens = []
    let length = 0
    for (const ring of rings) for (let i = 1; i < ring.length; i++) { const d = Math.hypot(ring[i][0] - ring[i - 1][0], ring[i][1] - ring[i - 1][1]); length += d; lens.push([length, ring[i - 1], ring[i]]) }
    const along = (t) => { let lo = 0, hi = lens.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (lens[m][0] < t) lo = m + 1; else hi = m }
      const [end, a, b] = lens[lo], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, u = 1 - (end - t) / d; return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u] }
    const walls = repeat(N - G, (i) => { const k = i % layers, t = ((Math.floor(i / layers) + k * 0.37) / Math.ceil((N - G) / layers)) * length; return [...along(Math.min(length, t)), k * gap] })
    return { sway: 0.22, dots: [...shuffle(walls).map((p) => dot(tip(p), 0.0085)), ...land.map((p) => dot(tip([p[0], p[1], layers * gap]), 0.0092, true))] }
  }

  const top = Math.max(...hubs.values()), height = (n) => 0.05 + (n / top) * maxHeight
  const sumH = [...hubs.values()].reduce((a, n) => a + height(n), 0)
  const gold = [], labels = []
  for (const [name, n] of [...hubs].sort((a, b) => b[1] - a[1])) {
    const [x, y] = at(name), hh = height(n)
    const count = Math.round((G * hh) / sumH), ringN = Math.max(8, Math.round(Math.sqrt((count * TAU * radius) / hh)))
    for (let i = 0; i < count; i++) {
      const a = ((i % ringN) / ringN) * TAU, z = (Math.floor(i / ringN) / Math.ceil(count / ringN)) * hh
      gold.push(dot(tip([x + Math.cos(a) * radius, y + Math.sin(a) * radius, z]), 0.006, true))
    }
    labels.push(BESIDE[name] ? { text: name, p: tip([x + radius * 1.6 * BESIDE[name], y, hh * 0.5]), gold: true, side: BESIDE[name] } : { text: name, p: tip([x, y, hh + 0.05]), gold: true })
  }
  while (gold.length < G) { const q = gold[Math.floor(rnd() * gold.length)]; gold.push(dot([...q.p], q.size, true)) }
  gold.length = G
  return { sway: 0.2, dots: [...land.map((p) => dot(tip(p), size)), ...shuffle(gold)], labels, hubs: Object.fromEntries(hubs) }
}

/* ---------- 7. office chair ---------- */
function chair() {
  const c = []
  const box = (n, cx, cy, cz, hx, hy, hz, e, warp = (p) => p) => {
    // superellipsoid surface, sampled on the unit box and pushed outwards
    for (let i = 0; i < n; i++) {
      const areas = [hy * hz, hx * hz, hx * hy], t = rnd() * (areas[0] + areas[1] + areas[2])
      const ax = t < areas[0] ? 0 : t < areas[0] + areas[1] ? 1 : 2
      const u = [rnd() * 2 - 1, rnd() * 2 - 1, rnd() * 2 - 1]
      u[ax] = rnd() < 0.5 ? -1 : 1
      const k = (Math.abs(u[0]) ** e + Math.abs(u[1]) ** e + Math.abs(u[2]) ** e) ** (-1 / e)
      c.push(warp([cx + u[0] * k * hx, cy + u[1] * k * hy, cz + u[2] * k * hz]))
    }
  }
  const tube = (n, a, b, r1, r2 = r1) => {
    const d = b.map((v, i) => v - a[i]), l = Math.hypot(...d), dir = d.map((v) => v / l)
    const s = Math.abs(dir[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]
    const u = [dir[1] * s[2] - dir[2] * s[1], dir[2] * s[0] - dir[0] * s[2], dir[0] * s[1] - dir[1] * s[0]], ul = Math.hypot(...u)
    const U = u.map((v) => v / ul), V = [dir[1] * U[2] - dir[2] * U[1], dir[2] * U[0] - dir[0] * U[2], dir[0] * U[1] - dir[1] * U[0]]
    for (let i = 0; i < n; i++) {
      const t = rnd(), q = rnd() * TAU, r = r1 + (r2 - r1) * t
      c.push([0, 1, 2].map((j) => a[j] + d[j] * t + (U[j] * Math.cos(q) + V[j] * Math.sin(q)) * r))
    }
  }
  box(30000, 0, -0.1, 0.04, 0.52, 0.085, 0.48, 5)
  box(34000, 0, 0.6, -0.44, 0.46, 0.5, 0.06, 5, ([x, y, z]) => [x * (1 - 0.1 * Math.max(0, y - 0.6)), y, z + x * x * 0.42 - (y - 0.1) * 0.16])
  tube(3000, [0, -0.1, -0.4], [0, 0.2, -0.46], 0.05)
  for (const s of [-1, 1]) {
    box(5500, s * 0.6, 0.2, 0.02, 0.06, 0.03, 0.27, 4)
    tube(2600, [s * 0.6, 0.18, 0.02], [s * 0.6, -0.12, 0.02], 0.028)
    tube(900, [s * 0.6, -0.12, 0.02], [s * 0.46, -0.14, 0.02], 0.028)
  }
  tube(4200, [0, -0.18, 0], [0, -0.5, 0], 0.055)
  tube(4200, [0, -0.5, 0], [0, -0.76, 0], 0.085)
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU + 0.3, x = Math.cos(a), z = Math.sin(a)
    tube(3600, [x * 0.05, -0.74, z * 0.05], [x * 0.6, -0.86, z * 0.6], 0.05, 0.03)
    for (let j = 0; j < 2200; j++) {
      const q = rnd() * TAU, v = rnd() * 2 - 1, k = Math.sqrt(1 - v * v) * 0.065
      c.push([x * 0.6 + Math.cos(q) * k, -0.94 + v * 0.065, z * 0.6 + Math.sin(q) * k])
    }
  }
  const turn = -0.55, tip = (p) => rotX([p[0] * Math.cos(turn) - p[2] * Math.sin(turn), p[1], p[0] * Math.sin(turn) + p[2] * Math.cos(turn)], 0.2)
  return { sway: 0.45, dots: [...even(c, N - 1).map((p) => dot(tip(p), 0.0088)), dot(tip([0, 0.13, 0.06]), 0.23, true)] }
}

/* ---------- write ---------- */
const SHAPES = {
  portrait, bulb, browser, blocks,
  india: () => map('India', { tilt: 0.62, maxHeight: 0.42 }),
  philippines: () => map('Philippines', { tilt: 0.62, maxHeight: 0.75 }),
  malaysia: () => map('Malaysia', { tilt: 0.78 }),
  chair,
}
mkdirSync('public/dots', { recursive: true })
const metaFile = 'src/generated/shapes.json', only = process.argv.slice(2)
const meta = existsSync(metaFile) ? JSON.parse(readFileSync(metaFile, 'utf8')) : {}
if (meta.count !== N) for (const k of Object.keys(meta)) delete meta[k]
Object.assign(meta, { count: N, gold: G, range: RANGE, sizeRange: SIZE_RANGE, shapes: meta.shapes ?? {} })
for (const k of Object.keys(meta.shapes)) if (!SHAPES[k]) delete meta.shapes[k]
const r4 = (v) => Math.round(v * 1e4) / 1e4
for (const [name, make] of Object.entries(SHAPES)) {
  if (only.length && !only.includes(name)) continue
  if (name === 'portrait' && !existsSync('assets/portrait.png')) { console.warn('portrait: assets/portrait.png is missing, skipped'); continue }
  const t = Date.now(), { dots, labels = [], sway, hubs, windows } = make()
  if (dots.length !== N) throw new Error(`${name}: ${dots.length} dots, expected ${N}`)
  const lo = [0, 1, 2].map((a) => dots.reduce((m, d) => Math.min(m, d.p[a]), 9)), hi = [0, 1, 2].map((a) => dots.reduce((m, d) => Math.max(m, d.p[a]), -9))
  const mid = lo.map((v, a) => (v + hi[a]) / 2)
  const out = new Int16Array(N * 4)
  dots.forEach((d, i) => {
    for (let a = 0; a < 3; a++) out[i * 4 + a] = Math.round(((d.p[a] - mid[a]) / RANGE) * 32767)
    out[i * 4 + 3] = Math.round((d.size / SIZE_RANGE) * 32767) * (d.gold ? -1 : 1)
  })
  writeFileSync(`public/dots/${name}.bin`, Buffer.from(out.buffer))
  meta.shapes[name] = { w: r4(hi[0] - lo[0]), h: r4(hi[1] - lo[1]), mid: mid.map(r4), sway,
    labels: labels.map((l) => ({ ...l, p: l.p.map((v, a) => r4(v - mid[a])) })),
    ...(windows && { windows: windows.map((o) => ({ p: o.p.map((v, a) => r4(v - mid[a])), size: o.size.map(r4), page: o.page.map(r4), bar: o.bar.map(r4) })) }) }
  console.log(name, meta.shapes[name].w, 'x', meta.shapes[name].h, hubs ?? '', `${Date.now() - t}ms`)
}
writeFileSync(metaFile, JSON.stringify(meta))
