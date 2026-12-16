// data/roles.source.txt (private, has counts) -> src/generated/{roles,totals}.json (public)
import { readFileSync, writeFileSync } from 'node:fs'

const FN = { FA: 'Finance & accounting', HR: 'HR services', SAP: 'SAP & ERP', IT: 'Technology',
  CS: 'Customer service', SC: 'Supply chain', HC: 'Healthcare', OT: 'Other' }
const OWN = 'Gratitude HR Tech' // the agency itself, not a client

const roles = []
const countries = {}
const india = []
let country
for (const [i, raw] of readFileSync('data/roles.source.txt', 'utf8').split(/\r?\n/).entries()) {
  const line = raw.trim()
  if (!line || line.startsWith('#')) continue
  const head = line.match(/^@(\w+) total=(\d+)(\+?)$/)
  if (head) {
    country = head[1]
    countries[country] = { total: +head[2], more: head[3] === '+', listed: 0, applications: 0, progressed: 0, clients: {} }
    continue
  }
  const p = line.split('|').map((s) => s.trim())
  if (p.length !== 6 || !FN[p[3]] || !p[0] || !p[1] || !/^\d+$/.test(p[4]) || !/^\d+$/.test(p[5]) || +p[5] > +p[4])
    throw new Error(`roles.source.txt line ${i + 1}: ${line}`)
  const c = countries[country]
  c.listed++; c.applications += +p[4]; c.progressed += +p[5]
  c.clients[p[1]] = (c.clients[p[1]] ?? 0) + 1
  if (country === 'India') india.push({ title: p[0], client: p[1], city: p[2], applications: +p[4], progressed: +p[5] })
  roles.push({ title: p[0], client: p[1], cities: p[2] ? p[2].split(/,\s*/) : [], fn: FN[p[3]], country })
}
const sum = (k) => Object.values(countries).reduce((a, c) => a + c[k], 0)
const clients = new Set(roles.map((r) => r.client).filter((c) => c !== OWN))
const totals = { applications: sum('applications'), progressed: sum('progressed'), listed: roles.length,
  roles: sum('total'), clients: clients.size, countries,
  // the only per-role numbers that get published
  highlights: india.sort((a, b) => b.progressed - a.progressed).slice(0, 3) }
writeFileSync('src/generated/roles.json', JSON.stringify(roles))
writeFileSync('src/generated/totals.json', JSON.stringify(totals, null, 1))
console.log(JSON.stringify(totals, null, 1))
