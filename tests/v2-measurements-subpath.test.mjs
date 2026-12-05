import assert from './support/assert.mjs'
import { access, readFile } from 'node:fs/promises'
import test from 'node:test'

// The v2 Measurement family is published as @inator/ui-kit/v2/measurements
// with its own sheet, v2/measurements.css (2.69.0), as the root keeps its
// explorer's styles in measurements.css: an application that draws no
// measurements loads none of them with v2.css, one that does gets them from
// the subpath's sheet. The subpath's module loads (it needs no naive-ui)
// and exports the dialog.
const root = new URL('../', import.meta.url)
const pkg = JSON.parse(await readFile(new URL('package.json', root), 'utf8'))
const read = file => readFile(new URL(`dist/${file}`, root), 'utf8')

test('the package exports the subpath and its sheet, and both are built', async () => {
  const entry = pkg.exports['./v2/measurements']
  assert.equal(entry.import, './dist/v2-measurements.js')
  await access(new URL(entry.import, root))
  await access(new URL(entry.types, root))
  assert.equal(pkg.exports['./v2/measurements.css'], './dist/v2-measurements.css')
  await access(new URL(pkg.exports['./v2/measurements.css'], root))
})

test('v2.css, style.css and core.css leave the v2 measurement styles out; v2/measurements.css carries them', async () => {
  const [v2, index, core, own] = await Promise.all(['v2.css', 'index.css', 'core.css', 'v2-measurements.css'].map(read))
  for (const [name, css] of [['v2.css', v2], ['index.css', index], ['core.css', core]]) assert.doesNotMatch(css, /\.ik-measurement-/, name)
  assert.match(own, /\.ik-measurement-event\b/)
  // Only its own: no v2 component's rules come twice.
  assert.doesNotMatch(own, /\.ik-modal\b|\.ik-button\b|\.ik-control\b/)
})

test('the subpath\'s module exports the dialog and the explorer', async () => {
  const module = await import(new URL(pkg.exports['./v2/measurements'].import, root))
  assert.equal(typeof module.MeasurementEventModal, 'object')
  assert.equal(typeof module.MeasurementExplorer, 'object')
})
