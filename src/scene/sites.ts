import { CanvasTexture, Group, Matrix4, Mesh, PlaneGeometry, ShaderMaterial, TextureLoader, Vector3, type IUniform, type PerspectiveCamera, type Texture } from 'three'
import { site } from './glsl'
import { clamp } from './world'

export interface SiteRef { name: string; url: string; image: string; link: HTMLElement }
export interface WindowMeta { p: number[]; size: number[]; page: number[]; bar: number[] }
const PX = { w: 1000, h: 572 } // the clickable layer is laid out in window pixels, like the dots

/** The address, white on a black pill; the shader reads red as text and green as pill. */
function address(url: string) {
  const c = document.createElement('canvas'), g = c.getContext('2d')!, w = (c.width = 1256), h = (c.height = 84)
  g.fillStyle = '#0f0'; g.beginPath(); g.roundRect(0, 0, w, h, h / 2); g.fill()
  g.fillStyle = g.strokeStyle = '#ff0'; g.font = '600 41px "Martian Mono", monospace'; g.fontStretch = 'condensed'; g.textBaseline = 'middle'
  g.fillText(url.replace(/^https?:\/\/|\/$/g, ''), 42, h / 2 + 3)
  g.lineWidth = 6; g.beginPath(); g.moveTo(w - 74, h / 2 + 14); g.lineTo(w - 46, h / 2 - 14); g.moveTo(w - 68, h / 2 - 14); g.lineTo(w - 46, h / 2 - 14); g.lineTo(w - 46, h / 2 + 8); g.stroke()
  const t = new CanvasTexture(c); t.anisotropy = 8
  return t
}

interface Window { node: Group; home: Vector3; move: Vector3; parts: ShaderMaterial[]; hit: HTMLAnchorElement; hot: number }

/** Real websites inside the two dot-drawn browser windows. Each window is a link. */
export class Sites {
  readonly group = new Group()
  /** how far each window has moved from its place; the dots follow */
  readonly moves = [new Vector3(), new Vector3()]
  private windows: Window[] = []
  private hover = -1
  private reveal = 0
  private m = new Matrix4()
  private px = new Matrix4()
  private view = new Matrix4()

  constructor(private box: HTMLElement, private shared: Record<string, IUniform>) { this.group.visible = false }

  async load(refs: SiteRef[], metas: WindowMeta[]) {
    const maps = await Promise.all(refs.map((r) => new TextureLoader().loadAsync(r.image)))
    refs.slice(0, metas.length).forEach((r, i) => {
      const meta = metas[i], node = new Group(), parts: ShaderMaterial[] = []
      const part = (map: Texture | null, kind: number, [x, y, w, h]: number[], z: number) => {
        const mat = new ShaderMaterial({ vertexShader: site.vertex, fragmentShader: site.fragment, uniforms: { ...this.shared, uMap: { value: map }, uShow: { value: 0 }, uAspect: { value: w / h }, uKind: { value: kind }, uHot: { value: 0 } } })
        const mesh = new Mesh(new PlaneGeometry(w, h), mat)
        mesh.position.set(x, y, z); parts.push(mat); node.add(mesh)
      }
      maps[i].anisotropy = 8
      part(null, 2, [0, 0, meta.size[0] - 0.012, meta.size[1] - 0.012], -0.02) // keeps the other window from showing through
      part(maps[i], 0, meta.page, 0.012)
      part(address(r.url), 1, meta.bar, 0.012)
      const hit = document.createElement('a')
      hit.className = 'site'; hit.href = r.url; hit.target = '_blank'; hit.rel = 'noreferrer'; hit.tabIndex = -1; hit.title = `Open ${r.name}`
      const on = () => { this.hover = i }, off = () => { if (this.hover === i) this.hover = -1 }
      for (const el of [hit, r.link]) { el.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') on() }); el.addEventListener('pointerleave', off) }
      r.link.addEventListener('focus', on); r.link.addEventListener('blur', off)
      this.box.append(hit)
      this.group.add(node)
      this.windows.push({ node, home: new Vector3(...meta.p), move: this.moves[i], parts, hit, hot: 0 })
    })
  }

  /** away: how far the stage is from this stop (0 = here) */
  update(o: { away: number; dt: number; scale: number; y: number; turn: number; camera: PerspectiveCamera; w: number; h: number; still: boolean }) {
    if (!this.windows.length) return
    const near = 1 - clamp(o.away / 0.16)
    this.reveal = o.still ? near : o.away > 0.3 ? 0 : clamp(this.reveal + (o.away < 0.03 ? o.dt / 1.5 : 0))
    const shown = this.reveal * near
    this.group.visible = shown > 0
    this.group.scale.setScalar(o.scale); this.group.position.y = o.y; this.group.rotation.y = o.turn
    const ease = 1 - Math.exp(-o.dt * 7), top = this.hover >= 0 ? this.hover : 0
    this.view.set(o.w / 2, 0, 0, o.w / 2, 0, -o.h / 2, 0, o.h / 2, 0, 0, 1, 0, 0, 0, 0, 1).multiply(o.camera.projectionMatrix).multiply(o.camera.matrixWorldInverse)
    this.windows.forEach((s, i) => {
      const on = this.hover === i && near > 0.9
      // the one under the pointer comes forward, the other makes room
      const x = on ? -s.home.x * 0.35 : 0, y = on ? -s.home.y * 0.12 : 0, z = on ? 0.42 - s.home.z : this.hover >= 0 && near > 0.9 ? -0.22 - s.home.z : 0
      s.move.x += (x - s.move.x) * ease; s.move.y += (y - s.move.y) * ease; s.move.z += (z - s.move.z) * ease
      s.hot += ((on ? 1 : 0) - s.hot) * ease
      s.node.position.copy(s.home).add(s.move)
      const show = o.still ? near : clamp(shown * 1.3 - i * 0.3)
      for (const p of s.parts) { p.uniforms.uShow.value = show; p.uniforms.uHot.value = s.hot }
      s.hit.hidden = show < 0.6
      if (s.hit.hidden) { if (this.hover === i && show === 0) this.hover = -1; return }
      s.hit.style.zIndex = String(i === top ? 1 : 0)
      // lay the link exactly over the window, perspective included
      const k = 1.6 / PX.w
      s.node.updateWorldMatrix(true, false)
      this.px.set(k, 0, 0, -0.8, 0, -k, 0, (k * PX.h) / 2, 0, 0, 1, 0, 0, 0, 0, 1)
      const e = this.m.copy(this.view).multiply(s.node.matrixWorld).multiply(this.px).elements
      s.hit.style.transform = `matrix3d(${e.map((v) => +(v / e[15]).toFixed(8)).join()})`
    })
  }
}
