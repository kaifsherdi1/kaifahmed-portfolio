import gsap from 'gsap'
import { SplitText } from 'gsap/SplitText'
import { wide } from './timeline'

gsap.registerPlugin(SplitText)

/** Text entrances. Each panel has one timeline that plays when the stage stops turning. */
export function motion(still: boolean) {
  const panels = [...document.querySelectorAll<HTMLElement>('.panel')]
  const plays: (gsap.core.Timeline | undefined)[] = []
  let current = -1, ready = false, wanted = -1

  const build = (p: HTMLElement) => {
    const q = (s: string) => [...p.querySelectorAll<HTMLElement>(s)], t = gsap.timeline({ paused: true })
    // small mono lines are typed
    const type = (el: HTMLElement, at: number) => t.fromTo(el, { clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0% 0 0)', duration: 0.5, ease: `steps(${Math.max(8, el.textContent!.length)})` }, at)
    // headings rise letter by letter, leads word by word
    const big = SplitText.create(q('.big, .headline')[0], { type: 'words,chars', mask: 'chars', charsClass: 'c', wordsClass: 'nb' })
    t.from(big.chars, { yPercent: 125, rotate: 9, duration: 0.75, ease: 'power4.out', stagger: { amount: 0.28 } }, 0)
    q('mark').forEach((m) => t.fromTo(m, { '--mark': 0 }, { '--mark': 1, duration: 0.6, ease: 'power3.inOut' }, 0.5))
    q('.role').forEach((e) => type(e, 0.16))
    q('.lead').forEach((e) => t.from(SplitText.create(e, { type: 'words', mask: 'words', wordsClass: 'w', aria: 'none' }).words, { yPercent: 120, duration: 0.6, ease: 'power3.out', stagger: { amount: 0.3 } }, 0.22))
    const rest = q('.text, .caption, .act')
    if (rest.length) t.from(rest, { y: 18, opacity: 0, duration: 0.55, ease: 'power3.out', stagger: 0.08 }, 0.36)
    q('.block').forEach((b, i) => {
      const at = 0.2 + i * 0.09
      type(b.querySelector('h3')!, at)
      t.from(b.querySelectorAll('li, p'), { x: 34, opacity: 0, duration: 0.55, ease: 'power3.out', stagger: 0.045 }, at + 0.1)
      b.querySelectorAll<HTMLElement>('.tally li').forEach((li, j) => {
        const n = li.querySelector('b')!, end = Number(n.textContent), o = { v: 0 }
        t.fromTo(o, { v: 0 }, { v: 1, duration: 0.9, ease: 'power3.inOut', onUpdate: () => { n.textContent = String(Math.round(o.v * end)); li.style.setProperty('--grow', String(o.v)) } }, at + 0.15 + j * 0.05)
      })
    })
    if (q('.next').length) t.from(q('.next'), { y: 22, opacity: 0, duration: 0.5, ease: 'power3.out' }, 0.5)
    return t
  }

  const show = (i: number) => {
    wanted = i
    if (!ready || i === current) return
    const old = panels[current], next = panels[i]
    current = i
    if (old) {
      old.classList.remove('on')
      if (!still && wide.matches) gsap.fromTo(old, { opacity: 1 }, { opacity: 0, duration: 0.25, ease: 'power2.in', overwrite: true, clearProps: 'opacity' })
    }
    if (!next) return
    next.classList.add('on')
    if (still || !wide.matches) return
    gsap.killTweensOf(next)
    gsap.set(next, { clearProps: 'opacity' })
    ;(plays[i] ??= build(next)).restart()
  }

  // on small screens the text scrolls by: each part enters once, as it comes into view
  const parts = '.stop:not(:first-child) :is(.big, .headline, .role, .lead, .text, .caption, .act, .block)'
  let io: IntersectionObserver | undefined
  const small = () => {
    io?.disconnect()
    plays.forEach((t) => t?.progress(1).pause())
    if (still) return
    gsap.set(parts, { clearProps: 'opacity,transform' })
    if (wide.matches) return
    io = new IntersectionObserver((es) => es.forEach((e) => {
      if (!e.isIntersecting) return
      io!.unobserve(e.target)
      gsap.to(e.target, { y: 0, opacity: 1, duration: 0.7, ease: 'power3.out', clearProps: 'opacity,transform' })
    }), { rootMargin: '0px 0px -8% 0px' })
    document.querySelectorAll(parts).forEach((e) => { if (e.getBoundingClientRect().top > innerHeight) { gsap.set(e, { y: 28, opacity: 0 }); io!.observe(e) } })
  }
  wide.addEventListener('change', () => { const i = current; panels[i]?.classList.remove('on'); current = -1; small(); show(i) })

  // buttons lean towards the pointer
  if (!still && matchMedia('(hover: hover)').matches) document.querySelectorAll<HTMLElement>('.button').forEach((b) => {
    const x = gsap.quickTo(b, 'x', { duration: 0.4, ease: 'power3' }), y = gsap.quickTo(b, 'y', { duration: 0.4, ease: 'power3' })
    b.addEventListener('pointermove', (e) => { const r = b.getBoundingClientRect(); x((e.clientX - r.left - r.width / 2) * 0.25); y((e.clientY - r.top - r.height / 2) * 0.35) })
    b.addEventListener('pointerleave', () => { x(0); y(0) })
  })

  return {
    show,
    /** lets the first panel, header and rail come in */
    start() {
      small()
      if (still) { ready = true; show(wanted); return }
      gsap.from('.top .roll', { yPercent: -260, duration: 0.8, ease: 'power4.out', stagger: 0.06, delay: 0.4, clearProps: 'all' })
      gsap.from('.rail', { y: 90, duration: 1, ease: 'power4.out', delay: 0.4, clearProps: 'transform' })
      gsap.delayedCall(0.6, () => { ready = true; show(wanted) })
    },
  }
}

/** Counts the applications while the stage loads. */
export function loader(total: number) {
  const el = document.createElement('div')
  el.id = 'loader'; el.setAttribute('aria-hidden', 'true')
  el.innerHTML = '<b>0</b><span>applications handled</span><i></i>'
  document.body.append(el)
  const b = el.querySelector('b')!, text = el.querySelector('span')!, bar = el.querySelector('i')!, o = { v: 0 }
  const draw = () => { b.textContent = Math.round(o.v * total).toLocaleString('en-US'); bar.style.transform = `scaleX(${o.v})` }
  return {
    to: (v: number) => new Promise<void>((done) => { gsap.to(o, { v, duration: 1.1, ease: 'power2.inOut', onUpdate: draw, onComplete: done }) }),
    leave: () => { gsap.timeline({ onComplete: () => el.remove() }).to([b, text], { yPercent: -60, opacity: 0, duration: 0.45, ease: 'power3.in', stagger: 0.04 }).to(el, { opacity: 0, duration: 0.5 }, 0.3) },
    remove: () => el.remove(),
  }
}
