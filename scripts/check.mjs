// After `npm run build`: are the numbers right, and did anything internal reach the public site?
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'

let bad = 0
const ok = (name, pass, detail = '') => { console.log(`${pass ? 'ok  ' : 'FAIL'} ${name}${pass ? '' : ' ' + detail}`); if (!pass) bad++ }

const t = JSON.parse(readFileSync('src/generated/totals.json', 'utf8')), roles = JSON.parse(readFileSync('src/generated/roles.json', 'utf8'))
const shapes = JSON.parse(readFileSync('src/generated/shapes.json', 'utf8'))
const sum = (o) => Object.values(o).reduce((a, b) => a + b, 0)
for (const [c, v] of Object.entries(t.countries)) {
  ok(`${c}: client counts add up to ${v.listed}`, sum(v.clients) === v.listed && roles.filter((r) => r.country === c).length === v.listed)
  ok(`${c}: not more roles listed than exist`, v.listed <= v.total)
}
ok(`dots = applications (${t.applications}), gold = progressed (${t.progressed})`, shapes.count === t.applications && shapes.gold === t.progressed, 'run npm run data')
for (const name of Object.keys(shapes.shapes)) {
  const b = readFileSync(`public/dots/${name}.bin`), a = new Int16Array(b.buffer, b.byteOffset, b.length / 2)
  let gold = 0
  for (let i = 3; i < a.length; i += 4) if (a[i] < 0) gold++
  const want = { portrait: 0, bulb: 0, browser: 0, chair: 1 }[name] ?? t.progressed
  ok(`${name}: ${a.length / 4} dots, ${gold} gold`, a.length / 4 === t.applications && gold === want, `expected ${want}`)
}

if (!existsSync('dist')) { console.log('FAIL dist is missing, run npm run build'); process.exit(1) }
const files = []
const walk = (d) => readdirSync(d).forEach((f) => { const p = join(d, f); statSync(p).isDirectory() ? walk(p) : files.push(p) })
walk('dist')
const pages = files.filter((f) => f.endsWith('.html')).map((f) => readFileSync(f, 'utf8')).join('\n')
const js = files.filter((f) => f.endsWith('.js')).map((f) => readFileSync(f, 'utf8'))
const ours = js.filter((s) => s.includes('Simplify QA') || s.includes('data-roles')).join('\n')
const text = pages + ours + JSON.stringify(roles)
// what must not appear is itself private, so the list lives in data/ (ignored by git)
const WORDS = 'data/private-words.json'
if (!existsSync(WORDS)) console.log(`skip  no ${WORDS}, internal words not checked`)
else for (const [name, [src, flags]] of Object.entries(JSON.parse(readFileSync(WORDS, 'utf8')))) {
  const m = text.match(new RegExp(src, flags)); ok(`no ${name} on the site`, !m, m && `found "${m[0]}"`)
}
ok('no per-role counts in the role list', roles.every((r) => Object.keys(r).join() === 'title,client,cities,fn,country'))
ok('private role file is not in the build', !files.some((f) => /source/i.test(f)) && !js.some((s) => s.includes('roles.source')))
ok('original photo is not in the build', !files.some((f) => /garden|\.png$/i.test(f) && !/og\.png$/.test(f)))
process.exit(bad ? 1 : 0)
