import { ExtrudeGeometry, Mesh, ShaderMaterial, Shape, TextureLoader, Vector2 } from 'three'
import { sign } from './glsl'
import { clamp } from './world'

const W = 1.56, AT = { x: -0.42, y: 1.95, z: 0.46 } // in front of the larger block of dots

/** A card with a logo, in its own colours, that flips out of the dots. */
export class Sign {
  mesh?: Mesh<ExtrudeGeometry, ShaderMaterial>
  private shown = 0

  async load(image: string) {
    const map = await new TextureLoader().loadAsync(image), img = map.image as HTMLImageElement, H = (W * img.height) / img.width
    map.anisotropy = 8
    const r = 0.07, x = -W / 2, y = -H / 2, s = new Shape()
    s.moveTo(x + r, y); s.lineTo(-x - r, y); s.quadraticCurveTo(-x, y, -x, y + r); s.lineTo(-x, -y - r); s.quadraticCurveTo(-x, -y, -x - r, -y)
    s.lineTo(x + r, -y); s.quadraticCurveTo(x, -y, x, -y - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y)
    const g = new ExtrudeGeometry(s, { depth: 0.08, bevelEnabled: false, curveSegments: 12 })
    this.mesh = new Mesh(g, new ShaderMaterial({ vertexShader: sign.vertex, fragmentShader: sign.fragment, uniforms: { uMap: { value: map }, uSize: { value: new Vector2(W, H) } } }))
    this.mesh.visible = false
    return this.mesh
  }

  /** away: how far the stage is from this stop (0 = here) */
  update(o: { away: number; dt: number; turn: number; time: number; lean: number; still: boolean }) {
    if (!this.mesh) return
    const near = 1 - clamp(o.away / 0.14)
    this.shown = o.still ? 1 : o.away > 0.3 ? 0 : clamp(this.shown + (o.away < 0.04 ? o.dt / 1.1 : 0))
    const k = this.shown * near, e = k >= 1 ? 1 : 1 + 2.4 * (k - 1) ** 3 + 1.4 * (k - 1) ** 2 // a small overshoot
    this.mesh.visible = k > 0
    const c = Math.cos(o.turn), s = Math.sin(o.turn), z = AT.z * e, bob = o.still ? 0 : 1
    this.mesh.position.set(AT.x * c + z * s, AT.y + Math.sin(o.time * 0.9) * 0.035 * bob, z * c - AT.x * s)
    this.mesh.rotation.set(Math.sin(o.time * 0.7) * 0.05 * bob, o.turn + Math.sin(o.time * 0.55) * 0.1 * bob + o.lean * 0.35 + (1 - e) * 4.6, Math.sin(o.time * 0.6) * 0.015 * bob)
    this.mesh.scale.setScalar(Math.max(0.001, e))
  }
}
