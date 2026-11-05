import assert from './support/assert.mjs'
import { access, readFile } from 'node:fs/promises'
import test from 'node:test'

const dist = new URL('../dist/', import.meta.url)
const read = file => readFile(new URL(file, dist), 'utf8')
const pkg = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'))

/**
 * The rules of a minified stylesheet, each with the at-rules around it:
 * `@media (max-width:760px) .a{color:red}`. Order is not kept.
 */
function rules(css, context = '') {
  const found = []
  let depth = 0
  let start = 0
  let prelude = ''
  for (let i = 0; i < css.length; i += 1) {
    if (css[i] === '{') {
      if (depth === 0) {
        prelude = css.slice(start, i).trim()
        start = i + 1
      }
      depth += 1
    } else if (css[i] === '}') {
      depth -= 1
      if (depth === 0) {
        const body = css.slice(start, i)
        const nested = prelude.startsWith('@') && body.includes('{')
        found.push(...(nested ? rules(body, `${context}${prelude} `) : [`${context}${prelude}{${body}}`]))
        start = i + 1
      }
    }
  }
  return found
}

const count = list => list.reduce((counts, rule) => counts.set(rule, (counts.get(rule) ?? 0) + 1), new Map())

test('core.css and measurements.css together carry every rule of style.css, once', async () => {
  const [full, core, measurements] = await Promise.all(['index.css', 'core.css', 'measurements.css'].map(read))

  assert.deepEqual(count([...rules(core), ...rules(measurements)]), count(rules(full)))
})

test('style.css orders the rules it shares with core.css the same way', async () => {
  // An application that moves from style.css to core.css must not see a
  // cascade tie resolve differently. A library build with one module per
  // file writes index.css in another order than the CSS-only passes.
  const [full, core] = await Promise.all(['index.css', 'core.css'].map(read))
  const coreRules = rules(core)
  const shared = new Set(coreRules)
  assert.deepEqual(rules(full).filter(rule => shared.has(rule)), coreRules)
})

test('core.css leaves out the measurement explorer, which measurements.css carries', async () => {
  // An application that does not use MeasurementExplorer should not
  // download its styles; one that does gets them from measurements.css.
  const [core, measurements] = await Promise.all(['core.css', 'measurements.css'].map(read))

  assert.doesNotMatch(core, /\.measurement-/)
  assert.match(measurements, /\.measurement-explorer/)
})

test('the package exports the split sheets, and their fonts resolve next to them', async () => {
  for (const [path, file] of [['./style/core.css', 'core.css'], ['./style/measurements.css', 'measurements.css']]) {
    assert.equal(pkg.exports[path], `./dist/${file}`)
    const css = await read(file)
    for (const [, url] of css.matchAll(/url\(["']?([^"')]+)["']?\)/g)) {
      if (url.startsWith('data:')) continue
      await access(new URL(url, new URL(file, dist)))
    }
  }
  assert.equal(pkg.exports['./style.css'], './dist/index.css')
})
