// The root's EntityAvatar and the v2 one with initials, for
// entity-avatar-initials-browser.test.mjs: white letters on black, each
// avatar alone in a `[data-avatar]` cell (`data-kit` root or v2,
// `data-size`, `data-name`), and every cell once more a fraction of a
// pixel to the right (`data-shift`), since where the frame falls on the
// device's pixels decides how its letters round. Under each avatar, at the
// same x, the same letters in the same type centred by the browser alone
// in a box of the same size and border: where this browser puts centred
// letters, rounding and all.
import { createApp, h } from 'vue'
import { EntityAvatar as RootAvatar } from '../../dist/index.js'
import { EntityAvatar } from '../../dist/v2.js'

const sizes = [24, 30, 36, 40]
const names = ['KI', 'AQ', 'SD', 'MM', 'WW', 'IL']
const shifts = [0, 0.4]

const style = document.createElement('style')
style.textContent = `
  body { margin: 0; background: #000; }
  [data-avatar] { display: grid; gap: 4px; padding: 6px; }
  [data-centred] { display: grid; place-items: center; box-sizing: border-box; border: 1px solid transparent; color: #fff; }
`
document.head.append(style)

const app = document.createElement('div')
app.style.cssText = 'display:flex;flex-wrap:wrap;align-items:start;width:1200px;--color-surface-1:#000'
document.body.append(app)
createApp({
  render: () => [RootAvatar, EntityAvatar].flatMap((Avatar, index) => sizes.flatMap(size => names.flatMap(name => shifts.map(shift => h(
    'div',
    {
      'data-avatar': '',
      'data-kit': index ? 'v2' : 'root',
      'data-size': size,
      'data-name': name,
      'data-shift': shift,
      style: `margin-left:${shift}px`,
    },
    h(Avatar, { name, size, color: '#fff' }),
  ))))),
}).mount(app)

for (const cell of document.querySelectorAll('[data-avatar]')) {
  const avatar = cell.firstElementChild
  const letters = getComputedStyle(avatar.firstElementChild)
  const centred = document.createElement('span')
  centred.dataset.centred = ''
  centred.textContent = avatar.firstElementChild.textContent
  const { width, height } = avatar.getBoundingClientRect()
  centred.style.cssText = `width:${width}px;height:${height}px;font-family:${letters.fontFamily};font-size:${letters.fontSize};font-weight:${letters.fontWeight};line-height:${letters.lineHeight}`
  cell.append(centred)
}
