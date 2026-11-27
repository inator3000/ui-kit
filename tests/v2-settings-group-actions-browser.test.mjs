import assert from './support/assert.mjs'
import test, { after } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage } from './support/browser.mjs'

// A settings group's actions stay whole and readable at every width: when the
// title, its count and the actions fit on one line they share it; when they
// do not, the actions go under the title, at the head's end, instead of being
// squeezed, cut or drawn over the title. The count stays beside the title.
after(closeBrowser)

const GROUPS = ['group-sessions', 'group-members', 'group-tokens', 'group-long', 'group-danger']

const measure = page => page.evaluate(ids => {
  const box = element => element.getBoundingClientRect()
  const intersects = (a, b) => a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5
  // How wide the actions are when nothing presses on them: a copy of them laid
  // out at its content's width in the same head, so the kit's styles apply.
  const natural = (head, actions) => {
    const holder = document.createElement('div')
    holder.style.cssText = 'position: absolute; visibility: hidden; width: max-content; left: 0; top: 0'
    const copy = actions.cloneNode(true)
    holder.append(copy)
    head.append(holder)
    const seen = { actions: box(copy).width, buttons: [...copy.querySelectorAll('button, a')].map(one => box(one).width) }
    holder.remove()
    return seen
  }
  return { pageWidth: document.documentElement.scrollWidth, ...Object.fromEntries(ids.map(id => {
    const head = document.querySelector(`#${id} .ik-settings-group__head`)
    const title = head.querySelector('.ik-settings-group__title')
    const count = head.querySelector('.ik-settings-group__count')
    const actions = head.querySelector('.ik-settings-group__actions')
    const buttons = [...actions.querySelectorAll('button, a')]
    const free = natural(head, actions)
    const style = getComputedStyle(head)
    const gap = parseFloat(style.columnGap) || 0
    const inner = box(head).width - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight)
    const titleWidth = title.scrollWidth
    const heading = titleWidth + (count ? gap + box(count).width : 0)
    return [id, {
      inner,
      // Title, count and actions side by side at their content's widths.
      fits: heading + gap + free.actions <= inner - 1,
      // The title (and its count) alone fit on the head's line.
      titleFits: heading <= inner - 1,
      titleCut: title.scrollWidth > title.clientWidth + 1,
      // The title and its count end inside the head (a long title is cut,
      // never drawn past the head's end).
      headingInside: Math.max(box(title).right, count ? box(count).right : 0) <= box(head).right + 0.5,
      buttons: buttons.map((button, index) => ({
        text: button.textContent.trim(),
        // Never narrower than its content, its label never cut.
        whole: box(button).width >= free.buttons[index] - 0.5 && button.scrollWidth <= button.clientWidth + 1
          && [...button.querySelectorAll('*')].every(part => part.scrollWidth <= part.clientWidth + 1 || getComputedStyle(part).overflow === 'visible'),
        overTitle: intersects(box(button), box(title)) || (count ? intersects(box(button), box(count)) : false),
        inside: box(button).left >= box(head).left - 0.5 && box(button).right <= box(head).right + 0.5,
      })),
      sameLine: box(actions).top < box(title).bottom - 0.5,
      underTitle: box(actions).top >= box(title).bottom - 0.5,
      atEnd: Math.abs(box(actions).right - box(head).right) <= 1,
      countBesideTitle: count ? box(count).top < box(title).bottom && box(count).bottom > box(title).top && box(count).left >= box(title).right - 0.5 : true,
    }]
  })) }
}, GROUPS)

for (const width of [320, 360, 390, 768, 1280]) {
  test(`at ${width}px every group's actions are whole, clear of the title, beside it when they fit and under it when not`, { skip }, async () => {
    const page = await openPage('../fixtures/v2-settings-group-actions-page.mjs', { viewport: { width, height: 1200 } })
    await page.waitForSelector('#group-sessions .ik-settings-group__actions button')
    const seen = await measure(page)
    await page.close()

    for (const id of GROUPS) {
      const group = seen[id]
      const say = `${id}: ${JSON.stringify(group)}`
      for (const button of group.buttons) {
        assert.equal(button.whole, true, `${button.text} cut or squeezed; ${say}`)
        assert.equal(button.overTitle, false, `${button.text} over the title; ${say}`)
        assert.equal(button.inside, true, `${button.text} out of the head; ${say}`)
      }
      assert.equal(group.countBesideTitle, true, `count apart from the title; ${say}`)
      assert.equal(group.headingInside, true, `title or count past the head's end; ${say}`)
      if (group.fits) assert.equal(group.sameLine, true, `fits but wrapped; ${say}`)
      else assert.deepEqual({ underTitle: group.underTitle, atEnd: group.atEnd }, { underTitle: true, atEnd: true }, say)
      // The title is cut only when it is wider than the head on its own.
      assert.equal(group.titleCut, !group.titleFits, `title ${group.titleFits ? 'cut' : 'not cut'}; ${say}`)
    }

    // A computer's head has room for every short title and its actions.
    if (width >= 768) {
      for (const id of ['group-sessions', 'group-members', 'group-tokens', 'group-danger']) {
        assert.equal(seen[id].sameLine, true, `${id} wrapped at ${width}px: ${JSON.stringify(seen[id])}`)
      }
    }
    // The narrowest phone: Sessions' and the tokens' actions do not fit beside the title.
    if (width === 320) {
      for (const id of ['group-sessions', 'group-tokens']) assert.equal(seen[id].fits, false, `${id}: ${JSON.stringify(seen[id])}`)
    }
    // The page never scrolls sideways.
    assert.equal(seen.pageWidth <= width, true, `page ${seen.pageWidth}px wide at ${width}px`)
    // A short action fits beside its title even on the narrowest phone.
    assert.equal(seen['group-members'].sameLine, true, JSON.stringify(seen['group-members']))
  })
}
