import assert from 'node:assert/strict'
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
  assert.ok(
    Buffer.byteLength(javascript) < 230_000,
    'font payload must not regress into the JavaScript entry',
  )
  assert.deepEqual(builtInter, sourceInter)
  assert.deepEqual(builtJetBrainsMono, sourceJetBrainsMono)
})
