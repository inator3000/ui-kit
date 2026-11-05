import assert from './support/assert.mjs'
import { readFile } from 'node:fs/promises'
import test from 'node:test'

const root = new URL('../', import.meta.url)

test('shared fonts are external package assets referenced by the stylesheet', async () => {
  const [
    css,
    javascript,
    builtInter,
    sourceInter,
    builtJetBrainsMono,
    sourceJetBrainsMono,
  ] = await Promise.all([
    readFile(new URL('dist/index.css', root), 'utf8'),
    readFile(new URL('dist/index.js', root), 'utf8'),
    readFile(new URL('dist/Inter-Variable.woff2', root)),
    readFile(new URL('src/assets/fonts/Inter-Variable.woff2', root)),
    readFile(new URL('dist/JetBrainsMono-Variable.woff2', root)),
    readFile(new URL('src/assets/fonts/JetBrainsMono-Variable.woff2', root)),
  ])

  assert.match(css, /@font-face\{font-family:Inter;/)
  assert.match(css, /url\(\.\/Inter-Variable\.woff2\)/)
  assert.match(css, /@font-face\{font-family:JetBrains Mono;/)
  assert.match(css, /url\(\.\/JetBrainsMono-Variable\.woff2\)/)
  assert.doesNotMatch(css, /data:font\/woff2;base64/)
  assert.doesNotMatch(javascript, /data:font\/woff2;base64/)
  assert.doesNotMatch(javascript, /inator-ui-kit-fonts/)
  assert.deepEqual(builtInter, sourceInter)
  assert.deepEqual(builtJetBrainsMono, sourceJetBrainsMono)
})

// `unicode-range: U+0400-045F, U+22??` → [[0x400, 0x45f], [0x2200, 0x22ff]]
const ranges = value => value.split(',').map((part) => {
  const [start, end = start] = part.trim().replace(/^u\+/i, '').split('-')
  return [Number.parseInt(start.replace(/\?/g, '0'), 16), Number.parseInt(end.replace(/\?/g, 'F'), 16)]
})
const covers = (list, char) => list.some(([start, end]) => start <= char.codePointAt(0) && char.codePointAt(0) <= end)

const faces = (css, family) => [...css.matchAll(/@font-face\{([^}]*)\}/g)]
  .map(([, body]) => Object.fromEntries(body.split(';').map(declaration => declaration.split(/:(.*)/s).slice(0, 2))))
  .filter(face => face['font-family'].replace(/['"]/g, '') === family)

for (const [family, file] of [['Inter', 'Inter-Variable'], ['JetBrains Mono', 'JetBrainsMono-Variable']]) {
  test(`${family} draws Ukrainian and Russian from its own Cyrillic face, an external asset`, async () => {
    // Without a Cyrillic face the browser takes і ї є ґ from system-ui: on a
    // desktop with no 500 (DejaVu Sans, Segoe UI) a 500 name reads as 400.
    const [css, built, source] = await Promise.all([
      readFile(new URL('dist/index.css', root), 'utf8'),
      readFile(new URL(`dist/${file}-Cyrillic.woff2`, root)),
      readFile(new URL(`src/assets/fonts/${file}-Cyrillic.woff2`, root)),
    ])
    const [latin, cyrillic, ...rest] = faces(css, family)
    assert.equal(rest.length, 0)
    assert.match(latin.src, new RegExp(`url\\(\\./${file}\\.woff2\\)`))
    assert.match(cyrillic.src, new RegExp(`url\\(\\./${file}-Cyrillic\\.woff2\\)`))
    assert.equal(cyrillic['font-weight'], latin['font-weight'])
    assert.equal(cyrillic['font-display'], latin['font-display'])
    for (const char of 'іїєґІЇЄҐʼЖщЁъы№') {
      assert.ok(covers(ranges(cyrillic['unicode-range']), char), char)
      assert.ok(!covers(ranges(latin['unicode-range']), char), char)
    }
    for (const char of 'Aaé—€→∑') assert.ok(covers(ranges(latin['unicode-range']), char), char)
    assert.deepEqual(built, source)
  })
}
