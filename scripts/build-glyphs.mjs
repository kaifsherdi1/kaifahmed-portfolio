// Letter outlines for the 3D words -> src/generated/glyphs.json
// Anybody is a variable font: every word gets the letter width that makes it fill the front of the stage.
import { readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import * as fontkit from 'fontkit'
const wawoff = createRequire(import.meta.url)('wawoff2')

// word -> how many times wider than tall it should be
export const WORDS = { 'KAIF SHERDI': 7.7, ENGINEER: 7.6, DEVELOPER: 7.7, RECRUITER: 7.7, INDIA: 6.4, PHILIPPINES: 7.8, MALAYSIA: 7.6, 'HIRE ME': 7.4 }

const ttf = Buffer.from(await wawoff.decompress(readFileSync('node_modules/@fontsource-variable/anybody/files/anybody-latin-standard-normal.woff2')))
const base = fontkit.create(ttf)
console.log(base.familyName, JSON.stringify(base.variationAxes))
const r = (v) => Math.round(v * 10) / 10
const out = { unit: base.unitsPerEm, cap: base.capHeight, words: {} }
for (const [word, aspect] of Object.entries(WORDS)) {
  const measure = (wdth) => base.getVariation({ wght: 900, wdth }).layout(word).positions.reduce((s, p) => s + p.xAdvance, 0) / base.capHeight
  let lo = 50, hi = 150 // the font's width axis
  for (let i = 0; i < 12; i++) { const mid = (lo + hi) / 2; if (measure(mid) < aspect) lo = mid; else hi = mid }
  const wdth = Math.round(lo)
  const font = base.getVariation({ wght: 900, wdth })
  const run = font.layout(word)
  let x = 0
  const letters = run.glyphs.map((g, i) => {
    const cmds = g.path.commands.map((c) => [{ moveTo: 'M', lineTo: 'L', quadraticCurveTo: 'Q', bezierCurveTo: 'C', closePath: 'Z' }[c.command], ...c.args.map(r)])
    const l = { char: word[i], x: r(x), w: r(run.positions[i].xAdvance), path: cmds }
    x += run.positions[i].xAdvance
    return l
  }).filter((l) => l.path.length)
  out.words[word] = { width: r(x), letters }
  console.log(word.padEnd(12), 'wdth', wdth, 'aspect', (x / base.capHeight).toFixed(2), letters.length, 'letters')
}
writeFileSync('src/generated/glyphs.json', JSON.stringify(out))
