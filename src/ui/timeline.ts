import Lenis from 'lenis'

const PANEL = 0.3 // a panel is shown while the stage is this close to its stop
export const wide = matchMedia('(min-width: 960px) and (min-height: 620px)')

/** Turns scroll position into a stop number (0…7, fractions between stops) and keeps the rail in sync. */
export function timeline(still: boolean, on: { move: (at: number) => void; speed: (v: number) => void; panel: (i: number) => void }) {
  const root = document.documentElement
  const stops = [...document.querySelectorAll<HTMLElement>('.stop')], last = stops.length - 1
  const links = [...document.querySelectorAll<HTMLAnchorElement>('.rail a')]
  const rail = document.querySelector<HTMLElement>('.rail')!, track = rail.querySelector<HTMLElement>('.track')!
  const header = document.querySelector<HTMLElement>('.top')!, stage = document.querySelector<HTMLElement>('#stage')!
  const phone = matchMedia('(max-width: 700px)')
  const lenis = still ? null : new Lenis({ lerp: 0.11, wheelMultiplier: 0.95 })
  let current = -1, shown = -2, at = 0, knobs: number[] = [], idle = 0

  // the knob stops exactly above each label
  const measure = () => {
    const t = track.getBoundingClientRect()
    knobs = links.map((l, i) => { const r = l.getBoundingClientRect(); return phone.matches ? i / last : (r.left + r.width / 2 - t.left) / t.width })
  }
  const pad = () => parseFloat(getComputedStyle(root).scrollPaddingTop) || 0
  const yOf = (i: number) => (i ? stops[i].getBoundingClientRect().top + scrollY - pad() + 1 : 0)
  const inOut = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2)
  const scroll = (y: number, now = false) => {
    if (!lenis) scrollTo({ top: y, behavior: 'instant' })
    else if (now) lenis.scrollTo(y, { immediate: true, force: true })
    else lenis.scrollTo(y, { duration: Math.min(2.6, 1.1 + Math.abs(y - scrollY) / innerHeight / 9), easing: inOut })
  }

  const update = () => {
    const vh = innerHeight
    // a transition runs while the next section travels from `enter` up to `leave`
    const pinned = wide.matches ? 0 : Math.min(stage.getBoundingClientRect().bottom, vh * 0.5)
    const enter = wide.matches ? vh : vh * 0.95, leave = wide.matches ? 0 : pinned + (vh - pinned) * 0.2
    at = 0
    for (let i = 1; i <= last; i++) at += Math.min(1, Math.max(0, (enter - stops[i].getBoundingClientRect().top) / (enter - leave)))
    if (scrollY + vh >= root.scrollHeight - 2) at = last
    on.move(at)
    const i = Math.min(last - 1, Math.floor(at)), now = Math.round(at)
    rail.style.setProperty('--p', String(knobs[i] + (knobs[i + 1] - knobs[i]) * (at - i)))
    if (now !== current) {
      current = now
      links.forEach((l, k) => (k === now ? l.setAttribute('aria-current', 'step') : l.removeAttribute('aria-current')))
      rail.dataset.room = header.dataset.room = stops[now].dataset.room
    }
    const p = Math.abs(at - now) < PANEL ? now : -1
    if (p !== shown) on.panel((shown = p))
  }
  measure()
  addEventListener('resize', () => { measure(); update() })
  void document.fonts.ready.then(() => { measure(); update() })

  // never rest halfway between two stops
  const settle = () => {
    if (!lenis || !wide.matches || document.querySelector('dialog[open]') || track.classList.contains('drag')) return
    const f = at - Math.floor(at)
    if (f > 0.015 && f < 0.985) {
      const i = Math.round(at + Math.sign(lenis.direction) * 0.18)
      // coming back up, stop where the earlier section still fills the screen
      scroll(i < at ? yOf(i + 1) - innerHeight - 2 : yOf(i))
    }
  }
  addEventListener('scroll', () => { update(); clearTimeout(idle); idle = window.setTimeout(settle, 220) }, { passive: true })
  if (lenis) {
    lenis.on('scroll', () => on.speed(lenis.velocity))
    const tick = (t: number) => { lenis.raf(t); requestAnimationFrame(tick) }
    requestAnimationFrame(tick)
  }

  document.addEventListener('click', (e) => {
    const a = (e.target as Element).closest<HTMLAnchorElement>('a[href^="#"]')
    const i = a ? stops.findIndex((s) => `#${s.id}` === a.hash) : -1
    if (!a || i < 0 || e.ctrlKey || e.metaKey || e.shiftKey) return
    e.preventDefault()
    history.replaceState(null, '', a.hash)
    scroll(yOf(i))
    // pressed with the keyboard: carry the focus along
    if (e.detail === 0) { const h = stops[i].querySelector<HTMLElement>('h1, h2')!; h.tabIndex = -1; h.focus({ preventScroll: true }) }
  })
  // keyboard focus inside a hidden stop brings that stop into view
  stops.forEach((s, i) => s.addEventListener('focusin', (e) => { if (wide.matches && shown !== i && !(e.target as Element).matches('h1, h2')) scroll(yOf(i), true) }))

  // drag the line to travel
  const go = (e: PointerEvent) => {
    const r = track.getBoundingClientRect(), x = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width))
    let i = 0
    while (i < last - 1 && x > knobs[i + 1]) i++
    const k = Math.min(1, Math.max(0, (x - knobs[i]) / (knobs[i + 1] - knobs[i])))
    const b = yOf(i + 1), a = wide.matches ? b - innerHeight : yOf(i)
    scroll(a + (b - a) * k, true)
  }
  track.addEventListener('pointerdown', (e) => { track.setPointerCapture(e.pointerId); track.classList.add('drag'); go(e) })
  track.addEventListener('pointermove', (e) => { if (track.hasPointerCapture(e.pointerId)) go(e) })
  for (const ev of ['pointerup', 'pointercancel'] as const) track.addEventListener(ev, () => { track.classList.remove('drag'); clearTimeout(idle); idle = window.setTimeout(settle, 120) })

  return { update, lock: (l: boolean) => (l ? lenis?.stop() : lenis?.start()) }
}
