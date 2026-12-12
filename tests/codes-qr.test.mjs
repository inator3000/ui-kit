import assert from './support/assert.mjs'
import test from 'node:test'
import jsQR from 'jsqr'
import { qrMatrix, qrPixels, qrSvg } from '../dist/codes.js'

// The QR codes of @inator3000/ui-kit/codes decode back to the text they were
// made of, read by a decoder that is not the one that made them.
const read = (text, options) => {
  const { data, width, height } = qrPixels(qrMatrix(text), options)
  return jsQR(data, width, height)?.data ?? null
}

test('a link, a long link and text in any script decode back as they were', () => {
  for (const text of [
    'https://thinginator.example.org/a/000-001?workspace=3',
    `https://things.test/things/${'0f8e2c1a-9b7d-4e3f-8a6b-5c4d3e2f1a0b'}?workspace=12&from=label`,
    'Коробка з кабелями — 3',
    '000-042',
  ]) assert.equal(read(text), text)
})

test('the SVG is a square document of black modules on white', () => {
  const svg = qrSvg('https://things.test/a/000-001', { px: 300 })
  assert.match(svg, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="0 0 (\d+) \1" width="300" height="300"/)
  assert.match(svg, /<rect width="\d+" height="\d+" fill="#fff"\/><path d="M[^"]+" fill="#000"\/><\/svg>$/)
})

test('no text makes no code', () => {
  assert.throws(() => qrMatrix(''), RangeError)
})
