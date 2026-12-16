// Turns content.ts into plain HTML at build time, so the page reads fine without JavaScript.
import { person, stops, totals, type Block, type Stop } from './content'
import { LIGHT } from './scene/world'

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const digits = person.phone.replace(/\D/g, '')
const away = 'target="_blank" rel="noreferrer"'

const block = (b: Block) => {
  const most = b.kind === 'tally' ? Math.max(...b.items.map((i) => i[1])) : 1
  const body =
    b.kind === 'text' ? `<p>${esc(b.text)}</p>`
    : b.kind === 'chips' ? `<ul class="chips">${b.items.map((i) => `<li>${esc(i)}</li>`).join('')}</ul>`
    : b.kind === 'list' ? `<ul class="marks">${b.items.map((i) => `<li>${esc(i)}</li>`).join('')}</ul>`
    : b.kind === 'tally' ? `<ul class="tally">${b.items.map(([k, v]) => `<li style="--v:${(v / most).toFixed(3)}"><span>${esc(k)}</span><b>${v}</b></li>`).join('')}</ul>`
    : `<ul class="results">${b.items.map((r) => `<li><span><strong>${esc(r.name)}</strong><small>${esc(r.where)}</small></span><b>${esc(r.result)}</b></li>`).join('')}</ul>`
  return `<div class="block"><h3>${esc(b.title)}</h3>${body}</div>`
}

const out = '<svg class="arrow out" viewBox="0 0 12 12" aria-hidden="true"><path d="M2 10 10 2M3.500 2H10v6.500"/></svg>'
const sites = (s: Stop) => `<div class="block sites"><h3>Live websites</h3><ul>${s.sites!.map((w) => `<li><a href="${w.url}" ${away}><img src="./sites/${w.image}" alt="" width="1344" height="640" loading="lazy">${esc(w.name)}${out}</a><span>${esc(w.what)}</span></li>`).join('')}</ul></div>`
const way = (href: string, label: string, value: string, extra = '') => `<li><a href="${href}" ${extra}><small>${label}</small> <strong>${value}</strong>${out}</a></li>`
const contact = (resume: boolean) => `<ul class="contact">
  ${way(`mailto:${person.email}`, 'Email', person.email)}
  ${way(`tel:+${digits}`, 'Call', person.phone)}
  ${way(`https://wa.me/${digits}`, 'WhatsApp', 'Send a message', away)}
  ${way(person.linkedin, 'LinkedIn', 'See my profile', away)}
  ${resume ? way(`./${person.resume}`, 'Résumé', 'Download the PDF', 'download') : ''}
</ul>`
const arrow = (d: 'down' | 'up') => `<svg class="arrow" viewBox="0 0 10 14" aria-hidden="true"><path d="${d === 'down' ? 'M5 1v12M1 9l4 4 4-4' : 'M5 13V1M1 5l4-4 4 4'}"/></svg>`

const section = (s: Stop, i: number, resume: boolean) => {
  const first = i === 0, last = i === stops.length - 1
  const tag = first ? 'h1' : 'h2'
  const right = (last ? `<div class="block"><h3>Reach me</h3>${contact(resume)}</div>` : '') + (s.blocks ?? []).map(block).join('')
  return `<section class="stop" id="${s.id}" data-shape="${s.shape}" data-room="${LIGHT[s.id] ? 'light' : 'dark'}" ${s.logo ? `data-logo="./${s.logo}" ` : ''}data-tags="${esc((s.tags ?? []).join('|'))}" aria-labelledby="${s.id}-title"><div class="panel">
  <div class="left">
    <${tag} id="${s.id}-title" class="${first || last ? 'headline' : 'big'}">${esc(s.big).replace('ex-software', '<span class="nb">ex-software</span>').replace(/\*(.+?)\*([,.?!]*)/, '<span class="nb"><mark>$1</mark>$2</span>')}</${tag}>
    ${s.role ? `<p class="role">${esc(s.role)}</p>` : ''}
    ${s.lead ? `<p class="lead">${esc(s.lead)}</p>` : ''}
    ${s.text ? `<p class="text">${esc(s.text)}</p>` : ''}
    ${s.sites ? sites(s) : ''}
    ${s.note ? `<p class="text">${esc(s.note)}</p>` : ''}
    ${s.caption ? `<p class="caption">${esc(s.caption)}</p>` : ''}
    ${first ? `<p class="act"><a class="button" href="#${stops[1].id}">Start at 2021 ${arrow('down')}</a><span class="hint">or scroll down</span></p>` : ''}
    ${s.roles ? `<p class="act"><button class="button" type="button" data-roles="${s.roles}">See ${s.roles === 'Malaysia' ? 'all' : 'the'} ${totals.countries[s.roles].listed} roles</button></p>` : ''}
  </div>
  ${first ? `<img class="photo" src="./portrait.webp" width="1110" height="951" alt="${esc(person.name)}">` : ''}
  ${right ? `<div class="right">${right}</div>` : ''}
  ${first ? '' : last ? `<a class="next" href="#${stops[0].id}">Back to start ${arrow('up')}</a>` : `<a class="next" href="#${stops[i + 1].id}">Next: ${esc(stops[i + 1].rail[1])} ${arrow('down')}</a>`}
</div></section>`
}

export const head = () => {
  const ld = { '@context': 'https://schema.org', '@type': 'Person', name: person.name, jobTitle: 'HR Recruiter', description: person.description,
    email: `mailto:${person.email}`, sameAs: [person.linkedin], worksFor: { '@type': 'Organization', name: 'Gratitude India' },
    alumniOf: { '@type': 'CollegeOrUniversity', name: 'AGMR College of Engineering' }, knowsLanguage: ['English', 'Hindi', 'Kannada'] }
  return `<title>${esc(person.title)}</title>
  <meta name="description" content="${esc(person.description)}">
  <meta property="og:type" content="profile"><meta property="og:title" content="${esc(person.title)}">
  <meta property="og:description" content="${esc(person.description)}">
  ${person.site ? `<link rel="canonical" href="${person.site}/"><meta property="og:url" content="${person.site}/"><meta property="og:image" content="${person.site}/og.png">` : ''}
  <meta name="twitter:card" content="summary_large_image">
  <script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>`
}

const roll = (t: string) => `<span data-t="${esc(t)}">${esc(t)}</span>`

export const body = (resume: boolean) => `<a class="skip" href="#contact">Skip to contact</a>
<header class="top">
  <a class="roll" href="#intro">${roll(person.name)}</a>
  <nav aria-label="Contact"><button class="roll" type="button" data-roles="All">${roll('Roles')}</button><a class="roll" href="mailto:${person.email}">${roll('Email')}</a><a class="roll" href="https://wa.me/${digits}" ${away}>${roll('WhatsApp')}</a><a class="roll" href="${person.linkedin}" ${away}>${roll('LinkedIn')}</a>${resume ? `<a class="roll" href="./${person.resume}" download>${roll('Résumé')}</a>` : ''}</nav>
</header>
<div id="stage" aria-hidden="true"><div id="labels"></div></div>
<main>${stops.map((s, i) => section(s, i, resume)).join('\n')}</main>
<nav class="rail" aria-label="Career timeline">
  <div class="track"><span class="knob"></span></div>
  <ol>${stops.map((s, i) => `<li><a href="#${s.id}"${i === 0 ? ' aria-current="step"' : ''}><span>${esc(s.rail[0])}</span> <b>${esc(s.rail[1])}</b></a></li>`).join('')}</ol>
</nav>
<dialog id="roles" aria-labelledby="roles-title"></dialog>`
