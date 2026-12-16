import totals from './generated/totals.json'
import { loader, motion } from './ui/motion'
import { timeline } from './ui/timeline'

const root = document.documentElement
const $ = <T extends HTMLElement>(s: string) => document.querySelector<T>(s)!
const still = matchMedia('(prefers-reduced-motion: reduce)').matches
let lock = (_: boolean) => {}

document.addEventListener('click', async (e) => {
  const b = (e.target as Element).closest<HTMLElement>('[data-roles]')
  if (!b) return
  const { openRoles } = await import('./ui/roles')
  lock(true)
  openRoles(b.dataset.roles!, () => lock(false))
})

const count = still ? null : loader(totals.applications)
async function start() {
  const { Stage } = await import('./scene/stage')
  const stops = [...document.querySelectorAll<HTMLElement>('.stop')].map((s) => ({ id: s.id, shape: s.dataset.shape!, tags: s.dataset.tags ? s.dataset.tags.split('|') : [],
    logo: s.dataset.logo,
    sites: [...s.querySelectorAll<HTMLAnchorElement>('.sites a')].map((a) => ({ name: a.textContent!.trim(), url: a.href, image: a.querySelector('img')!.getAttribute('src')!, link: a })) }))
  const stage = new Stage($('#stage'), $('#labels'), stops, still), text = motion(still)
  const line = timeline(still, { move: (at) => { stage.target = at }, speed: (v) => { stage.velocity = v }, panel: text.show })
  lock = line.lock
  line.update()
  await Promise.all([stage.load(() => {}), document.fonts.ready, count?.to(1)])
  count?.leave()
  stage.opened = true
  root.classList.add('ready')
  text.start()
}
start().catch((err) => {
  // no WebGL, or the dots did not load: fall back to the plain document
  console.warn('Showing the page without the stage.', err)
  count?.remove()
  root.classList.remove('dots')
  root.classList.add('ready')
})
