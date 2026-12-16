import { BackSide, BoxGeometry, BufferAttribute, BufferGeometry, CylinderGeometry, Mesh, PerspectiveCamera, PlaneGeometry, Points, Scene, ShaderMaterial, TextureLoader, Vector2, Vector3, WebGLRenderer } from 'three'
import shapes from '../generated/shapes.json'
import { disc, dots, photo, walls } from './glsl'
import { Sites, type SiteRef, type WindowMeta } from './sites'
import { Sign } from './sign'
import { Tags } from './tags'
import { RimType } from './type'
import { CAM, LIGHT, R, RING, ROOM, STEP, THICK, clamp, inOut } from './world'

interface Label { text: string; p: number[]; gold?: boolean; side?: number }
interface Shape { w: number; h: number; mid: number[]; sway: number; labels: Label[]; windows?: WindowMeta[] }
const META = shapes.shapes as unknown as Record<string, Shape>
export interface StopRef { id: string; shape: string; tags: string[]; sites: SiteRef[]; logo?: string }

/** How each dot object sits on the stage: largest width and height, and the gap under it. */
const FIT: Record<string, { w: number; h: number; y: number }> = {
  portrait: { w: 3.9, h: 3.35, y: -0.12 }, bulb: { w: 3, h: 2.75, y: 0.35 }, browser: { w: 3.75, h: 3, y: 0.3 }, blocks: { w: 3.7, h: 2.5, y: 0.5 },
  india: { w: 3.9, h: 3, y: 0.12 }, philippines: { w: 3.4, h: 3.1, y: 0.1 }, malaysia: { w: 4, h: 3, y: 0.75 }, chair: { w: 3, h: 3.05, y: 0 },
}

export class Stage {
  private renderer: WebGLRenderer
  private scene = new Scene()
  private camera = new PerspectiveCamera(CAM.fov, 1, 0.1, 60)
  private geometry = new BufferGeometry()
  private material: ShaderMaterial
  private photo?: Mesh<PlaneGeometry, ShaderMaterial>
  private reveal = 0
  private sites: Sites
  private sign = new Sign()
  private room: ShaderMaterial
  private plate: ShaderMaterial
  private type: RimType
  private tags?: Tags
  private data: (BufferAttribute | undefined)[]
  private labels: { el: HTMLElement; stop: number; p: number[]; side: number; w: number; up: number; fits: boolean }[] = []
  private shared = { uRoomA: { value: 0 }, uRoomB: { value: 0 }, uOpen: { value: 0 }, uRes: { value: new Vector2(1, 1) }, uHub: { value: new Vector2() }, uTime: { value: 0 } }
  private w = 1
  private h = 1
  private ratio = 1
  private sharp = 2
  private slow = { t: 0, n: 0 }
  private dist = CAM.z
  private edge = 2
  private tagSize = 1
  private pointer = { x: 0, y: 0, px: 1e5, py: 1e5 }
  private lean = { x: 0, y: 0 }
  private pulse = { x: 0, y: 0, age: -1 }
  private shown = -1
  private clock = 0
  private last = 0
  private intro = 0
  private at = 0
  private spin = 0
  private rush = 0
  private v = new Vector3()
  target = 0
  velocity = 0
  opened = false

  constructor(private el: HTMLElement, labelBox: HTMLElement, private stops: StopRef[], private still: boolean) {
    this.renderer = new WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })
    el.prepend(this.renderer.domElement)
    this.data = stops.map(() => undefined)
    const num = (value = 0) => ({ value })

    const size = new Vector3(ROOM.x * 2, ROOM.y1 - ROOM.y0, ROOM.z1 - ROOM.z0)
    this.room = new ShaderMaterial({ vertexShader: walls.vertex, fragmentShader: walls.fragment, side: BackSide, uniforms: { ...this.shared, uDraw: num(0), uPulse: num(),
      uCell: { value: new Vector3(size.x / 5, size.y / 3, size.x / 5) }, uLow: { value: new Vector3(-ROOM.x, ROOM.y0, ROOM.z0) } } })
    const box = new BoxGeometry(size.x, size.y, size.z); box.translate(0, (ROOM.y0 + ROOM.y1) / 2, 0)
    this.plate = new ShaderMaterial({ vertexShader: disc.vertex, fragmentShader: disc.fragment, uniforms: { ...this.shared, uSpin: num(), uShade: num(), uSpread: num(), uRadius: num(R), uRing: num(RING), uThick: num(THICK) } })
    const plate = new CylinderGeometry(R, R, THICK, 160, 1); plate.translate(0, -THICK / 2, 0)
    this.type = new RimType(stops.map((s) => s.id), this.shared)
    this.scene.add(new Mesh(box, this.room), new Mesh(plate, this.plate), this.type.group)

    this.geometry.setAttribute('aRand', new BufferAttribute(new Float32Array(shapes.count * 4).map(() => Math.random()), 4))
    this.geometry.setDrawRange(0, shapes.count)
    this.material = new ShaderMaterial({ vertexShader: dots.vertex, fragmentShader: dots.fragment, transparent: true, depthWrite: false, uniforms: { ...this.shared,
      uMix: num(), uIntro: num(), uFromScale: num(1), uToScale: num(1), uFromY: num(), uToY: num(), uFromTurn: num(), uToTurn: num(), uRange: num(shapes.range), uSizeRange: num(shapes.sizeRange),
      uPixel: num(1), uKind: num(), uSpin: num(), uPulseAge: num(-1), uTint: num(), uVeil: num(), uWinFrom: num(), uWinTo: num(), uWin: { value: [new Vector3(), new Vector3()] }, uPhoto: { value: null }, uPhotoMid: { value: new Vector2() }, uPhotoSize: { value: new Vector2(1, 1) }, uMouse: { value: new Vector2(1e5, 1e5) }, uPulseAt: { value: new Vector2() } } })
    this.sites = new Sites(el, this.shared)
    this.material.uniforms.uWin.value = this.sites.moves
    this.scene.add(this.sites.group)
    const points = new Points(this.geometry, this.material)
    points.frustumCulled = false; points.renderOrder = 10
    this.scene.add(points)

    stops.forEach((s, stop) => META[s.shape].labels.forEach((l) => {
      const span = document.createElement('span')
      span.textContent = l.text
      span.className = `${l.gold ? 'gold' : ''} ${LIGHT[s.id] ? 'ink' : ''}`
      labelBox.append(span)
      this.labels.push({ el: span, stop, p: l.p, side: l.side ?? 0, w: 0, up: 0, fits: true })
    }))
    void document.fonts.load('600 60px "Martian Mono"').catch(() => undefined).then(() => { this.tags = new Tags(stops.map((s) => s.tags), stops.findIndex((s) => s.sites.length), this.shared); this.scene.add(this.tags.group) })
    this.resize()
    new ResizeObserver(() => this.resize()).observe(el)
    if (still) return
    if (matchMedia('(hover: hover)').matches) {
      addEventListener('pointermove', (e) => { this.pointer = { x: e.clientX / innerWidth - 0.5, y: 0.5 - e.clientY / innerHeight, px: e.clientX, py: e.clientY } }, { passive: true })
      document.documentElement.addEventListener('pointerleave', () => { this.pointer.px = this.pointer.py = 1e5 })
    }
    addEventListener('pointerdown', (e) => { if (!(e.target as Element).closest('a, button, dialog, .rail')) this.pulse = { x: e.clientX, y: e.clientY, age: 0 } }, { passive: true })
  }

  async load(progress: (p: number) => void) {
    const get = async (i: number) => {
      const res = await fetch(`./dots/${this.stops[i].shape}.bin`)
      if (!res.ok) throw new Error(`${this.stops[i].shape}: ${res.status}`)
      const raw = new Int16Array(await res.arrayBuffer())
      if (raw.length !== shapes.count * 4) throw new Error(`${this.stops[i].shape}: wrong size`)
      this.data[i] = new BufferAttribute(raw, 4, true)
      this.shown = -1
    }
    const first = Math.round(this.target)
    this.at = first
    // without the photo the dots simply stay dots
    await Promise.all([get(first), this.loadPhoto().catch(console.warn)]); progress(0.5)
    this.renderer.compile(this.scene, this.camera); progress(0.8)
    requestAnimationFrame(this.frame); progress(1)
    const rest = this.stops.map((_, i) => i).filter((i) => i !== first).sort((a, b) => Math.abs(a - first) - Math.abs(b - first))
    void (async () => { for (const i of rest) await get(i).catch(console.warn) })()
    const s = this.stops.find((s) => s.sites.length), windows = s && META[s.shape].windows
    const logo = this.stops.find((s) => s.logo)?.logo
    if (logo) void this.sign.load(logo).then((m) => this.scene.add(m)).catch(console.warn)
    if (s && windows) void document.fonts.load('600 40px "Martian Mono"').then(() => this.sites.load(s.sites, windows)).catch(console.warn)
  }

  /** The photo stands exactly where the portrait dots are, so one can turn into the other. */
  private async loadPhoto() {
    const i = this.stops.findIndex((s) => s.shape === 'portrait')
    if (i !== 0) return
    const map = await new TextureLoader().loadAsync('./portrait.webp'), { width, height } = map.image as HTMLImageElement, aspect = width / height, mid = META.portrait.mid
    map.premultiplyAlpha = true
    map.anisotropy = 8
    const plane = new PlaneGeometry(2 * aspect, 2); plane.translate(-mid[0], -mid[1], -mid[2])
    this.photo = new Mesh(plane, new ShaderMaterial({ vertexShader: photo.vertex, fragmentShader: photo.fragment, transparent: true, premultipliedAlpha: true, depthWrite: false,
      uniforms: { uMap: { value: map }, uShow: { value: 0 }, uAspect: { value: aspect } } }))
    this.photo.renderOrder = 9
    this.scene.add(this.photo)
    const u = this.material.uniforms
    u.uPhoto.value = map; u.uPhotoMid.value.set(mid[0], mid[1]); u.uPhotoSize.value.set(2 * aspect, 2)
  }

  private resize() {
    const w = this.el.clientWidth, h = this.el.clientHeight
    if (!w || !h) return
    this.w = w; this.h = h; this.ratio = Math.min(devicePixelRatio || 1, this.sharp)
    const focal = h / 2 / Math.tan((CAM.fov * Math.PI) / 360)
    this.dist = Math.max(CAM.z, (2.75 * focal) / (0.46 * w) + 2.2)
    this.renderer.setPixelRatio(this.ratio)
    this.renderer.setSize(w, h)
    this.camera.aspect = w / h
    this.camera.updateProjectionMatrix()
    this.shared.uRes.value.set(w * this.ratio, h * this.ratio)
    this.material.uniforms.uPixel.value = focal * this.ratio
    // tags keep clear of the text columns, or of the screen edge where there are none
    const column = document.querySelector('.left')!, beside = getComputedStyle(column).position === 'absolute' ? column.clientWidth + innerWidth * 0.02 : 0
    this.edge = ((w / 2 - beside - 12) / focal) * (this.dist - 0.6)
    this.tagSize = clamp(0.075 / (focal / this.dist / 1000), 1, 1.55)
    const px = focal / this.dist, placed: { stop: number; x0: number; x1: number; y: number }[] = []
    for (const l of this.labels) {
      l.w = l.el.offsetWidth
      const s = this.scale(l.stop) * px, x0 = l.p[0] * s - (l.w * (1 - l.side)) / 2, x1 = x0 + l.w, hit = (y: number) => placed.some((q) => q.stop === l.stop && Math.abs(q.y - y) < 15 && x0 < q.x1 + 3 && x1 > q.x0 - 3)
      let y = -l.p[1] * s - (l.side ? 9 : 20)
      // two headings that collide are stacked; a city name that does not fit is left out
      l.up = hit(y) && META[this.stops[l.stop].shape].labels.length < 3 ? 18 : 0
      l.fits = !hit((y -= l.up))
      if (l.fits) placed.push({ stop: l.stop, x0, x1, y })
    }
  }

  private scale(i: number) { const m = META[this.stops[i].shape], f = FIT[this.stops[i].shape]; return Math.min(f.w / m.w, f.h / m.h) }
  private height(i: number) { return FIT[this.stops[i].shape].y + (META[this.stops[i].shape].h * this.scale(i)) / 2 }
  private turn = (i: number) => (this.still ? 0 : META[this.stops[i].shape].sway * (Math.sin(this.clock * 0.5 + i) * 0.75 + this.lean.x * 1.6))

  private frame = (now: number) => {
    requestAnimationFrame(this.frame)
    const dt = Math.min(0.05, (now - (this.last || now)) / 1000), ease = (k: number) => 1 - Math.exp(-dt * k)
    this.last = now
    // a computer that cannot keep up gets fewer pixels, not fewer frames
    if (dt > 0 && this.ratio > 1) {
      this.slow.t += dt
      if (++this.slow.n === 50) { if (this.slow.t / 50 > 0.026) { this.sharp = Math.max(1, this.ratio - 0.35); this.resize() } this.slow = { t: 0, n: 0 } }
    }
    if (this.still) { this.at = Math.round(this.target); this.intro = 1; this.clock = 6 } else {
      this.clock += dt
      this.at += (this.target - this.at) * ease(7)
      if (Math.abs(this.target - this.at) < 1e-4) this.at = this.target
      if (this.opened) this.intro = Math.min(1, this.intro + dt / 3.4)
      this.lean.x += (this.pointer.x - this.lean.x) * ease(4)
      this.lean.y += (this.pointer.y - this.lean.y) * ease(4)
      this.rush += Math.abs(this.velocity) * dt * 0.06
      if (this.pulse.age >= 0 && (this.pulse.age += dt) > 3) this.pulse.age = -1
    }
    const n = this.stops.length, a = Math.min(n - 1, Math.floor(this.at)), b = Math.min(n - 1, a + 1), f = b === a ? 0 : this.at - a, u = this.material.uniforms
    if (this.shown !== a) {
      const A = this.data[a] ?? this.data[b], B = this.data[b] ?? A
      if (A && B) { this.geometry.setAttribute('aFrom', A); this.geometry.setAttribute('aTo', B); this.shown = a }
    }

    // camera: leans with the pointer, rises and swings while the stage turns
    const arc = this.still ? 0 : Math.sin(Math.PI * f), dir = a % 2 ? -1 : 1, start = 1 - (1 - clamp(this.intro * 1.25)) ** 4
    const yaw = this.lean.x * 0.2 + arc * 0.34 * dir + (1 - start) * 0.5, y = CAM.y + this.lean.y * 0.8 + arc * 1.5 + (1 - start) * 2.2, d = this.dist - arc * 1.1 + (1 - start) * 3
    this.camera.position.set(Math.sin(yaw) * d, y, Math.min(Math.cos(yaw) * d, this.dist + 1.5))
    this.camera.lookAt(0, CAM.look + (y - CAM.y) * 0.12, 0)
    this.camera.updateMatrixWorld()

    const turn = (a + inOut(f)) * STEP
    this.spin = turn + this.clock * 0.05
    // the room changes colour in a circle that opens from the middle of the stage
    const la = LIGHT[this.stops[a].id] ? 1 : 0, lb = LIGHT[this.stops[b].id] ? 1 : 0, s = this.shared
    s.uTime.value = this.clock
    s.uRoomA.value = this.still && f >= 0.5 ? lb : la; s.uRoomB.value = this.still && f < 0.5 ? la : lb
    s.uOpen.value = clamp((f - 0.36) / 0.3) ** 1.6 * 0.95 - 0.004
    this.v.set(0, 0.6, 0).project(this.camera)
    s.uHub.value.set((this.v.x * 0.5 + 0.5) * this.w * this.ratio, (this.v.y * 0.5 + 0.5) * this.h * this.ratio)
    this.room.uniforms.uDraw.value = this.still ? 2 : this.intro * 2.6
    this.room.uniforms.uPulse.value = this.rush

    u.uMix.value = f; u.uIntro.value = clamp((this.intro - 0.12) / 0.88); u.uKind.value = a % 4; u.uSpin.value = this.spin
    u.uFromScale.value = this.scale(a); u.uToScale.value = this.scale(b); u.uFromY.value = this.height(a); u.uToY.value = this.height(b)
    u.uFromTurn.value = this.turn(a); u.uToTurn.value = this.turn(b)
    if (this.photo) {
      this.reveal = this.still ? 1 : clamp(this.reveal + (this.intro > 0.8 ? dt / 1.3 : 0))
      const near = a === 0 ? this.reveal * (1 - clamp(f / 0.16)) : 0, show = clamp((near - 0.3) / 0.7)
      u.uTint.value = a === 0 ? clamp(this.reveal / 0.4) * (1 - clamp((f - 0.06) / 0.2)) : 0
      u.uVeil.value = clamp((show - 0.45) / 0.55)
      this.photo.visible = show > 0
      this.photo.material.uniforms.uShow.value = show
      this.photo.scale.setScalar(this.scale(0)); this.photo.position.y = this.height(0); this.photo.rotation.y = this.turn(0)
    }
    const w = this.stops.findIndex((s) => s.sites.length)
    u.uWinFrom.value = a === w ? 1 : 0; u.uWinTo.value = b === w ? 1 : 0
    if (w >= 0) this.sites.update({ away: Math.abs(this.at - w), dt, scale: this.scale(w), y: this.height(w), turn: this.turn(w), camera: this.camera, w: this.w, h: this.h, still: this.still })
    const l = this.stops.findIndex((s) => s.logo)
    if (l >= 0) this.sign.update({ away: Math.abs(this.at - l), dt, turn: this.turn(l), time: this.clock, lean: this.lean.x, still: this.still })
    const rect = this.el.getBoundingClientRect()
    const world = (x: number, yy: number, out: Vector2) => { // pointer on the plane through the middle of the stage
      this.v.set(((x - rect.left) / this.w) * 2 - 1, 1 - ((yy - rect.top) / this.h) * 2, 0.5).unproject(this.camera).sub(this.camera.position)
      const k = -this.camera.position.z / this.v.z
      out.set(this.camera.position.x + this.v.x * k, this.camera.position.y + this.v.y * k)
    }
    // the pointer must not push the code dots through the websites in front of them
    const calm = this.sites.group.visible
    if (this.pointer.px < 1e4 && !calm) world(this.pointer.px, this.pointer.py, u.uMouse.value); else u.uMouse.value.set(1e5, 1e5)
    if (this.pulse.age >= 0) world(this.pulse.x, this.pulse.y, u.uPulseAt.value)
    u.uPulseAge.value = calm ? -1 : this.pulse.age

    const shadow = this.type.update({ from: a, f, turn, intro: clamp((this.intro - 0.2) / 0.8), time: this.clock, dt, camera: this.camera, w: this.w, h: this.h,
      px: this.pointer.px - rect.left, py: this.pointer.py - rect.top, pulse: this.pulse, still: this.still })
    const p = this.plate.uniforms
    p.uSpin.value = this.spin; p.uShade.value = shadow.shade * (1 - arc * 0.6); p.uSpread.value = shadow.spread
    if (this.intro > 0.9) this.tags?.update(a, f, this.clock, this.edge, this.tagSize, this.lean.x)
    this.placeLabels()
    this.renderer.render(this.scene, this.camera)
  }

  private placeLabels() {
    for (const l of this.labels) {
      const show = !l.fits ? 0 : Math.max(0, 1 - Math.abs(this.at - l.stop) * 9)
      l.el.style.opacity = String(show)
      if (!show) continue
      const s = this.scale(l.stop), t = this.turn(l.stop), [x, y, z] = l.p
      this.v.set((x * Math.cos(t) + z * Math.sin(t)) * s, y * s + this.height(l.stop), (z * Math.cos(t) - x * Math.sin(t)) * s).project(this.camera)
      const sx = (this.v.x * 0.5 + 0.5) * this.w - (l.w * (1 - l.side)) / 2, sy = (0.5 - this.v.y * 0.5) * this.h - (l.side ? 9 : 20) - l.up
      l.el.style.transform = `translate(${sx.toFixed(1)}px, ${sy.toFixed(1)}px)`
    }
  }
}
