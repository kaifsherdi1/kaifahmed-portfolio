import { ExtrudeGeometry, Group, Mesh, ShaderMaterial, ShapePath, Vector3, type BufferGeometry, type Camera, type IUniform } from 'three'
import glyphs from '../generated/glyphs.json'
import { letter } from './glsl'
import { CAP, RING, STEP, clamp, rnd } from './world'

type Uniforms = Record<string, IUniform>
interface Glyph { char: string; x: number; w: number; path: [string, ...number[]][] }
const WORDS = glyphs.words as unknown as Record<string, { width: number; letters: Glyph[] }>

/** A letter's pose on the rim: t slides it along the rim (radians), y up, z outwards, s size. */
interface Pose { t: number; y: number; z: number; rx: number; ry: number; rz: number; s: number }
/** o runs from 1 (not there) to 0 (in place). */
type Move = (p: Pose, o: number, j: number, n: number) => void
interface Style { word: string; enter: Move; exit: Move; ease: (t: number) => number; spread: number; gold?: boolean }

const out3 = (t: number) => 1 - (1 - t) ** 3
const back = (t: number) => 1 + 2.9 * (t - 1) ** 3 + 1.9 * (t - 1) ** 2
const bounce = (t: number) => { const n = 7.5625, d = 2.75; return t < 1 / d ? n * t * t : t < 2 / d ? n * (t -= 1.5 / d) * t + 0.75 : t < 2.5 / d ? n * (t -= 2.25 / d) * t + 0.9375 : n * (t -= 2.625 / d) * t + 0.984375 }
const elastic = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : 2 ** (-9 * t) * Math.sin((t * 9 - 0.75) * 2.0944) + 1)

const sink: Move = (p, o) => { p.y -= 1.25 * o * o }
const topple: Move = (p, o) => { const a = Math.min(1, o * 1.7); p.rx += (Math.PI / 2) * a * a; const f = Math.max(0, o - 0.5) * 2; p.y -= 6 * f * f; p.z += 1.5 * f; p.rx += f * 1.4 }
const launch: Move = (p, o, j) => { p.y += 6.5 * o * o; p.ry += o * 3.1; p.rz += (rnd(j) - 0.5) * 1.4 * o }
const sweep: Move = (p, o, j, n) => { p.t -= o * o * (1.2 + (n - j) * 0.12); p.y -= 1.2 * Math.max(0, o - 0.6) * 2.5 }

/** Every word arrives and leaves in its own way. */
export const STYLES: Record<string, Style> = {
  // dropped from the ceiling, bouncing
  intro: { word: 'KAIF SHERDI', ease: bounce, spread: 0.55, exit: topple, enter: (p, o, j) => { p.y += 5.2 * o; p.rz += (rnd(j) - 0.5) * 1.2 * o; p.rx -= 0.5 * o } },
  // lifted out of the stage while spinning
  college: { word: 'ENGINEER', ease: back, spread: 0.6, exit: sink, enter: (p, o) => { p.y -= 1.25 * o; p.ry += Math.PI * 2 * o } },
  // typed, one key at a time
  developer: { word: 'DEVELOPER', ease: elastic, spread: 0.85, exit: launch, enter: (p, o) => { p.s *= Math.max(0.001, 1 - o); p.y += 0.25 * o } },
  // people getting up from the floor
  recruiter: { word: 'RECRUITER', ease: back, spread: 0.6, exit: sweep, enter: (p, o) => { p.rx -= (Math.PI / 2) * Math.min(1, o * 1.25); p.y -= Math.max(0, o - 0.8) * 1.2; p.s *= clamp((1 - o) * 6, 0.001, 1) } },
  // racing round the rim
  india: { word: 'INDIA', ease: out3, spread: 0.5, exit: topple, enter: (p, o) => { p.t += 4.4 * o; p.ry += Math.sin(o * 9) * 0.5 * o; p.y -= Math.max(0, o - 0.85) * 8 } },
  philippines: { word: 'PHILIPPINES', ease: back, spread: 0.7, exit: sink, enter: (p, o, j) => { p.y += (j % 2 ? 4.6 : -1.25) * o; p.ry += (j % 2 ? 1 : -1) * Math.PI * o } },
  malaysia: { word: 'MALAYSIA', ease: out3, spread: 0.6, exit: launch, enter: (p, o) => { p.z -= 2.4 * o; p.y += Math.sin(o * Math.PI) * 2.6; p.rx += Math.PI * 2 * o; p.s *= clamp((1 - o) * 5, 0.001, 1) } },
  contact: { word: 'HIRE ME', ease: bounce, spread: 0.7, gold: true, exit: sink, enter: (p, o, j) => { p.y += 5.6 * o; p.ry += (rnd(j) - 0.5) * 5 * o } },
}

const cache = new Map<string, BufferGeometry>()
function geometry(word: string, i: number) {
  const key = word + i, hit = cache.get(key)
  if (hit) return hit
  const L = WORDS[word].letters[i], k = CAP / glyphs.cap, path = new ShapePath()
  for (const [c, ...a] of L.path) {
    const n = a.map((v) => v * k)
    if (c === 'M') path.moveTo(n[0], n[1])
    else if (c === 'L') path.lineTo(n[0], n[1])
    else if (c === 'Q') path.quadraticCurveTo(n[0], n[1], n[2], n[3])
    else if (c === 'C') path.bezierCurveTo(n[0], n[1], n[2], n[3], n[4], n[5])
  }
  // TrueType outlines run clockwise, three expects that for solid parts
  const g = new ExtrudeGeometry(path.toShapes(), { depth: 0.5, steps: 1, curveSegments: 10, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.008, bevelSegments: 1 })
  g.translate((-L.w * k) / 2, 0.01, -0.512)
  cache.set(key, g)
  return g
}

interface Letter { pivot: Group; mesh: Mesh; angle: number; hot: number; hop: number; material: ShaderMaterial }
interface Word { id: string; style: Style; group: Group; letters: Letter[]; half: number }

export class RimType {
  readonly group = new Group()
  readonly words: Word[] = []
  private v = new Vector3()

  constructor(ids: string[], shared: Uniforms) {
    ids.forEach((id, index) => {
      const style = STYLES[id], W = WORDS[style.word], k = CAP / glyphs.cap, gap = 0.035, group = new Group()
      const n = W.letters.length, length = W.width * k + gap * (n - 1), letters: Letter[] = W.letters.map((L, i) => {
        const material = new ShaderMaterial({ vertexShader: letter.vertex, fragmentShader: letter.fragment, uniforms: { ...shared, uHot: { value: 0 }, uGold: { value: style.gold ? 1 : 0 } } })
        const mesh = new Mesh(geometry(style.word, i), material), pivot = new Group()
        mesh.frustumCulled = false
        pivot.add(mesh); group.add(pivot)
        return { pivot, mesh, material, hot: 0, hop: 0, angle: ((L.x + L.w / 2) * k + gap * i - length / 2) / RING }
      })
      group.userData.index = index
      this.group.add(group)
      this.words.push({ id, style, group, letters, half: length / 2 / RING })
    })
  }

  /** Returns how wide and how dark the letters' shadow should be. */
  update(o: { from: number; f: number; turn: number; intro: number; time: number; dt: number; camera: Camera; w: number; h: number; px: number; py: number; pulse: { x: number; age: number }; still: boolean }) {
    let spread = 0, shade = 0
    this.words.forEach((w, i) => {
      const leaving = i === o.from, coming = i === o.from + 1
      const x = leaving ? clamp(o.f / 0.44) : 0
      const e = coming ? clamp((o.f - 0.4) / 0.6) : leaving ? 1 : 0
      w.group.visible = (leaving && x < 1) || (coming && e > 0)
      if (!w.group.visible) return
      w.group.rotation.y = o.still ? 0 : i * STEP - o.turn
      const n = w.letters.length, st = w.style.spread
      let there = 0
      w.letters.forEach((l, j) => {
        const order = j / (n - 1), p: Pose = { t: l.angle, y: 0, z: RING, rx: 0, ry: 0, rz: 0, s: 1 }
        const intro = i === 0 ? clamp(o.intro * (1 + st) - st * order) : 1
        const enter = Math.min(intro, clamp(e * (1 + st) - st * order)), leave = clamp(x * 1.4 - 0.4 * order)
        if (o.still) { l.mesh.visible = leaving ? o.f < 0.5 : o.f >= 0.5 } else {
          l.mesh.visible = enter > 0 && leave < 1
          if (enter < 1) w.style.enter(p, 1 - w.style.ease(enter), j, n)
          if (leave > 0) w.style.exit(p, leave, j, n)
          // now and then a ripple runs through the word
          const settled = enter === 1 && leave === 0
          if (settled) { const r = Math.max(0, Math.sin(o.time * 1.15 - j * 0.28)) ** 40; p.y += r * 0.16; p.ry += r * 0.25 }
          // letters near the pointer jump up and turn gold
          this.v.set(0, CAP / 2, 0).applyMatrix4(l.mesh.matrixWorld).project(o.camera)
          const sx = (this.v.x * 0.5 + 0.5) * o.w, sy = (0.5 - this.v.y * 0.5) * o.h, reach = Math.max(46, o.h * 0.075)
          const near = settled ? clamp(1.35 - Math.hypot((sx - o.px) / reach, (sy - o.py) / (reach * 1.15))) : 0
          const wave = settled && o.pulse.age >= 0 ? Math.exp(-((Math.abs(sx - o.pulse.x) / o.h - o.pulse.age * 0.75) ** 2) * 90) * Math.exp(-o.pulse.age * 1.5) : 0
          l.hot += (Math.max(near, wave) - l.hot) * (1 - Math.exp(-o.dt * 14))
          l.hop += (l.hot - l.hop) * (1 - Math.exp(-o.dt * 9))
          p.y += l.hop * 0.3; p.rx -= l.hop * 0.12; p.z += l.hop * 0.12
          l.material.uniforms.uHot.value = l.hot
        }
        there += enter * (1 - leave) / n
        l.pivot.rotation.y = p.t
        l.mesh.position.set(0, p.y, p.z)
        l.mesh.rotation.set(p.rx, p.ry, p.rz)
        l.mesh.scale.setScalar(p.s)
      })
      if (there > shade) { shade = there; spread = w.half }
    })
    return { spread, shade }
  }
}
