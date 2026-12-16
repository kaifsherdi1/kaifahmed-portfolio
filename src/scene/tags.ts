import { CanvasTexture, ExtrudeGeometry, Group, Mesh, Path, ShaderMaterial, Shape, Vector2, type IUniform } from 'three'
import { tag } from './glsl'
import { clamp, rnd } from './world'

const H = 0.245
interface Tag { mesh: Mesh; w: number; phase: number; row: number }

/** A hang tag like the ones on an office key board: rounded, with a punched hole and a gold edge. */
function make(text: string, shared: Record<string, IUniform>): Tag {
  const c = document.createElement('canvas'), g = c.getContext('2d')!, px = 128 // pixels per tag height
  const font = `600 ${px * 0.4}px "Martian Mono", monospace`
  g.font = font
  const w = (g.measureText(text).width / px) * H + 0.31
  c.width = Math.ceil((w / H) * px); c.height = px
  g.fillStyle = '#000'; g.fillRect(0, 0, c.width, px)
  g.fillStyle = '#0f0'; g.fillRect(0, 0, px * 0.12, px)
  g.font = font; g.fillStyle = '#f00'; g.textBaseline = 'middle'
  g.fillText(text, px * 0.86, px * 0.54)
  const map = new CanvasTexture(c); map.anisotropy = 4
  const r = 0.05, x = -w / 2, y = -H / 2, s = new Shape()
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + H - r); s.quadraticCurveTo(x + w, y + H, x + w - r, y + H)
  s.lineTo(x + r, y + H); s.quadraticCurveTo(x, y + H, x, y + H - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y)
  const hole = new Path(); hole.absarc(x + 0.12, 0, 0.032, 0, Math.PI * 2, true); s.holes.push(hole)
  const geo = new ExtrudeGeometry(s, { depth: 0.045, bevelEnabled: false, curveSegments: 10 }); geo.translate(0, 0, -0.0225)
  const mesh = new Mesh(geo, new ShaderMaterial({ transparent: true, vertexShader: tag.vertex, fragmentShader: tag.fragment, uniforms: { ...shared, uMap: { value: map }, uSize: { value: new Vector2(w, H) } } }))
  mesh.renderOrder = 11 // in front of the dots, which do not hide anything themselves
  return { mesh, w, phase: 0, row: 0 }
}

export class Tags {
  readonly group = new Group()
  private sets: { group: Group; tags: Tag[] }[]
  /** corners: the stop where the tags wait in the corners that the browser windows leave free */
  constructor(lists: string[][], private corners: number, shared: Record<string, IUniform>) {
    this.sets = lists.map((list) => {
      const group = new Group(), tags = list.map((t, i) => { const k = make(t, shared); k.phase = (i / list.length) * Math.PI * 2; k.row = i % 3 - 1; group.add(k.mesh); return k })
      group.visible = false
      this.group.add(group)
      return { group, tags }
    })
  }
  update(from: number, f: number, time: number, edge: number, size: number, lean: number) {
    this.sets.forEach((s, i) => {
      const k = i === from ? 1 - clamp(f / 0.3) : i === from + 1 ? clamp((f - 0.68) / 0.32) : 0
      s.group.visible = k > 0 && s.tags.length > 0
      if (!s.group.visible) return
      s.tags.forEach((t, j) => {
        t.mesh.visible = size === 1 || j < 4 // enlarged on phones, so fewer of them
        const n = s.tags.length, kk = clamp(k * 1.5 - (0.5 * j) / n), e = 1 - (1 - kk) ** 3
        // they linger at the sides, pass quickly in front and stay out of sight behind the object
        const q = t.phase + time * 0.16 + (1 - e) * 2.4, a = q - 0.42 * Math.sin(2 * q), seen = clamp((Math.sin(a) + 0.5) / 0.32)
        const low = clamp(Math.sin(a) / 0.85) // in front they dip, so they never cover the face
        const rx = clamp(edge - (t.w * size) / 2, 1.1, 2.5) + (1 - e) * 2.5
        t.mesh.position.set(Math.cos(a) * rx, 1.85 - 0.95 * low + t.row * (0.5 - 0.32 * low) + Math.sin(time * 0.9 + j * 1.7) * 0.07 + (1 - e) * 2, Math.sin(a) * 2)
        t.mesh.rotation.set(Math.sin(time * 0.7 + j) * 0.1, -Math.cos(a) * 0.45 + Math.sin(time * 0.6 + j * 2) * 0.14 + lean * 0.5 + (1 - e) * 5, (rnd(j, i) - 0.5) * 0.24 + Math.sin(time * 0.8 + j) * 0.04)
        if (i === this.corners) {
          if (1.2 + t.w * size > edge) t.mesh.visible = false // no free corner on narrow screens
          const side = j % 2 ? 1 : -1, row = j >> 1, x = side * (1.2 + (t.w * size) / 2 + row * 0.07), swirl = (1 - e) * 4
          t.mesh.position.set(x * Math.cos(swirl) * (1 + (1 - e)), (side < 0 ? 3.02 : 1.42) - row * 0.37 * size + Math.sin(time * 0.9 + j * 1.7) * 0.045, 0.45 + x * Math.sin(swirl))
          t.mesh.rotation.set(Math.sin(time * 0.7 + j) * 0.08, Math.sin(time * 0.6 + j * 2) * 0.16 + lean * 0.5 + (1 - e) * 5, (rnd(j, i) - 0.5) * 0.14 + Math.sin(time * 0.8 + j) * 0.03)
          t.mesh.scale.setScalar(Math.max(0.001, size * e))
          return
        }
        t.mesh.scale.setScalar(Math.max(0.001, size * e * seen * seen * (3 - 2 * seen)))
      })
    })
  }
}
