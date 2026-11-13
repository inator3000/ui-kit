// Where the letters are inked in each `[data-avatar]` cell of
// fixtures/entity-avatar-initials-page.mjs, in the avatar and in the box
// under it that the browser centres the same letters in, from a screenshot:
// white letters on black, so how bright a device pixel is tells how much of
// it a letter covers. Read in a band across the middle of the frame, clear
// of its round border, and to fractions of a device pixel: the outermost lit
// column counts by how much of it is lit.

/**
 * For each cell `{ kit, size, name, shift, avatar, centred }`, the last two
 * `{ left, right, diff }`: the CSS px from the inside of the frame's left
 * border to the first ink, from the last ink to the inside of its right
 * border, and left less right (0 when the letters stand in the middle).
 */
export async function measure(page) {
  await page.evaluate(async () => {
    document.body.getBoundingClientRect()
    await new Promise(resolve => requestAnimationFrame(resolve))
    await document.fonts.ready
  })
  const dpr = await page.evaluate(() => devicePixelRatio)
  const png = (await page.screenshot({ fullPage: true })).toString('base64')
  return page.evaluate(async ({ png, dpr }) => {
    const image = new Image()
    image.src = `data:image/png;base64,${png}`
    await image.decode()
    const canvas = document.createElement('canvas')
    canvas.width = image.width
    canvas.height = image.height
    const context = canvas.getContext('2d')
    context.drawImage(image, 0, 0)
    const { data, width } = context.getImageData(0, 0, image.width, image.height)
    const bright = (x, y) => Math.max(...data.subarray((y * width + x) * 4, (y * width + x) * 4 + 3))
    const round = n => Math.round(n * 100) / 100

    const ink = (frame) => {
      const box = frame.getBoundingClientRect()
      const border = parseFloat(getComputedStyle(frame).borderLeftWidth)
      const font = parseFloat(getComputedStyle(frame.firstElementChild ?? frame).fontSize)
      const middle = box.top + box.height / 2
      const [top, bottom] = [middle - font * .4, middle + font * .4].map(y => Math.round(y * dpr))
      const [from, to] = [box.left + border + 3, box.right - border - 3].map(x => Math.round(x * dpr))
      // The avatar's fill is its letters' colour at 11% over black.
      const fill = bright(Math.round((box.left + border + 1.5) * dpr), Math.round(middle * dpr))
      const lit = []
      for (let x = from; x < to; x++) {
        let most = 0
        for (let y = top; y < bottom; y++) most = Math.max(most, bright(x, y))
        lit.push(Math.max(0, (most - fill) / (255 - fill)))
      }
      const first = lit.findIndex(c => c > .1)
      const last = lit.findLastIndex(c => c > .1)
      const left = (from + first + 1 - lit[first]) / dpr - (box.left + border)
      const right = box.right - border - (from + last + lit[last]) / dpr
      return { left: round(left), right: round(right), diff: round(left - right) }
    }

    return [...document.querySelectorAll('[data-avatar]')].map(cell => ({
      kit: cell.dataset.kit,
      size: Number(cell.dataset.size),
      name: cell.dataset.name,
      shift: Number(cell.dataset.shift),
      avatar: ink(cell.firstElementChild),
      centred: ink(cell.querySelector('[data-centred]')),
    }))
  }, { png, dpr })
}
