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

test('core.css ends with v2.css, rule for rule, so an application that loads only core.css is styled', async () => {
  // The build's marker comments are not rules.
  const [core, v2] = (await Promise.all(['core.css', 'v2.css'].map(read))).map(css => css.replace(/\/\*[\s\S]*?\*\//g, ''))
  const coreRules = rules(core)
  const v2Rules = rules(v2)
  assert.ok(v2Rules.length > 0)
  assert.deepEqual(coreRules.slice(-v2Rules.length), v2Rules)
})

test('core.css leaves out the measurement and code sheets, which their own subpaths carry', async () => {
  // An application that does not use them should not download their styles.
  const [core, measurements] = await Promise.all(['core.css', 'v2-measurements.css'].map(read))
  assert.doesNotMatch(core, /\.ik-measurement-/)
  assert.match(measurements, /\.ik-measurement-/)
})

test('no published sheet styles naive-ui or the removed root components (3.0.0)', async () => {
  for (const file of ['core.css', 'v2.css', 'v2-measurements.css', 'codes.css']) {
    const css = await read(file)
    assert.doesNotMatch(css, /\.n-[a-z]/, `${file}: a naive-ui selector`)
    assert.doesNotMatch(css, /\.inator-(modal-card|confirm-dialog|responsive-drawer|menu-entry|page-card)\b/, `${file}: a root component's rule`)
  }
})

test('the package exports the sheets, and their fonts resolve next to them', async () => {
  for (const [path, file] of [['./style/core.css', 'core.css'], ['./v2.css', 'v2.css'], ['./v2/measurements.css', 'v2-measurements.css'], ['./codes.css', 'codes.css']]) {
    assert.equal(pkg.exports[path], `./dist/${file}`)
    const css = await read(file)
    for (const [, url] of css.matchAll(/url\(["']?([^"')]+)["']?\)/g)) {
      if (url.startsWith('data:')) continue
      await access(new URL(url, new URL(file, dist)))
    }
  }
  assert.equal(pkg.exports['./style.css'], undefined)
  assert.equal(pkg.exports['./style/measurements.css'], undefined)
})
