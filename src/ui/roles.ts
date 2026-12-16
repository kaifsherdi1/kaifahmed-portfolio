import roles from '../generated/roles.json'
import totals from '../generated/totals.json'

type Country = keyof typeof totals.countries
const COUNTRIES = Object.keys(totals.countries) as Country[]
const dialog = document.querySelector<HTMLDialogElement>('#roles')!
const functions = [...new Set(roles.map((r) => r.fn))].filter((f) => f !== 'Other').sort().concat('Other')
const haystack = roles.map((r) => [r.title, r.client, r.country, r.fn, ...r.cities].join(' ').toLowerCase())

dialog.innerHTML = `<div class="drawer-head">
  <div class="drawer-title"><h2 id="roles-title">Roles I have recruited for</h2><button class="close" type="button">Close</button></div>
  <div class="filters">
    <div class="countries" role="group" aria-label="Country">${['All', ...COUNTRIES].map((c) => `<button type="button" data-c="${c}">${c}</button>`).join('')}</div>
    <input type="search" placeholder="Search title, client or city" aria-label="Search roles" autocomplete="off">
    <select aria-label="Function"><option value="">All functions</option>${functions.map((f) => `<option>${f.replace('&', '&amp;')}</option>`).join('')}</select>
  </div>
  <p class="count" role="status"></p>
</div><div class="drawer-list" data-lenis-prevent tabindex="-1"></div>`

const input = dialog.querySelector('input')!, select = dialog.querySelector('select')!
const list = dialog.querySelector<HTMLElement>('.drawer-list')!, status = dialog.querySelector<HTMLElement>('.count')!
const buttons = [...dialog.querySelectorAll<HTMLButtonElement>('.countries button')]
let country: Country | 'All' = 'All'

function draw() {
  buttons.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.c === country)))
  const words = input.value.toLowerCase().split(/\s+/).filter(Boolean)
  const hits = roles.filter((r, i) => (country === 'All' || r.country === country) && (!select.value || r.fn === select.value) && words.every((w) => haystack[i].includes(w)))
  const scope = country === 'All' ? { listed: totals.listed, total: totals.roles, more: true } : totals.countries[country]
  const place = country === 'All' ? '' : ` in ${country === 'Philippines' ? 'the Philippines' : country}`
  const total = scope.more ? `${Math.floor(scope.total / 10) * 10}+` : String(scope.total)
  status.textContent = words.length || select.value ? `${hits.length} of ${scope.listed} listed roles${place} match.`
    : scope.listed === scope.total ? `All ${total} roles${place}.` : `${scope.listed} of my ${total} roles${place} are listed so far.`
  list.replaceChildren()
  if (!hits.length) {
    const p = document.createElement('p')
    p.className = 'empty'
    p.append('No listed role matches that. ')
    const b = document.createElement('button')
    b.type = 'button'; b.textContent = 'Clear the filters'
    b.onclick = () => { input.value = ''; select.value = ''; country = 'All'; draw(); input.focus() }
    p.append(b)
    list.append(p)
    return
  }
  const ul = document.createElement('ul')
  for (const r of hits) {
    const li = document.createElement('li'), t = document.createElement('strong'), c = document.createElement('span'), p = document.createElement('span')
    t.textContent = r.title; c.textContent = r.client
    p.textContent = r.cities.join(', ') || (country === 'All' ? r.country : '')
    li.append(t, c, p)
    ul.append(li)
  }
  list.append(ul)
  list.scrollTop = 0
}
buttons.forEach((b) => b.addEventListener('click', () => { country = b.dataset.c as typeof country; draw() }))
input.addEventListener('input', draw)
select.addEventListener('change', draw)
dialog.querySelector('.close')!.addEventListener('click', () => dialog.close())
dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close() })

export function openRoles(c: string, closed = () => {}) {
  country = (c in totals.countries ? c : 'All') as typeof country
  input.value = ''; select.value = ''
  draw()
  document.documentElement.style.overflow = 'hidden'
  dialog.addEventListener('close', () => { document.documentElement.style.overflow = ''; closed() }, { once: true })
  dialog.showModal()
}
