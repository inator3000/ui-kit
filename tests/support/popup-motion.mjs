// A popup's fade (`.ik-popup`: opacity and 4px of travel over 150ms, in and
// out) caught halfway. `popupMidway(page, panel, parts)` runs right after the
// open or close was asked for: it pauses the panel's own transitions `at` ms
// in, measures the panel and each of `parts` (selectors inside the panel),
// then lets them run to the end. Boxes of the parts are taken from the
// panel's corner, so the 4px of travel moves none of them.
export async function popupMidway(page, panel, parts = [], at = 75) {
  return page.evaluate(({ panel, parts, at }) => {
    const element = document.querySelector(panel)
    const animations = element.getAnimations()
    for (const animation of animations) {
      animation.pause()
      animation.currentTime = at
    }
    const style = getComputedStyle(element)
    const whole = element.getBoundingClientRect()
    const frame = {
      running: animations.length,
      placement: element.dataset.placement ?? null,
      opacity: Number(style.opacity),
      shift: new DOMMatrixReadOnly(style.transform === 'none' ? undefined : style.transform),
      panel: { width: whole.width, height: whole.height },
      parts: {},
    }
    frame.shift = { x: frame.shift.m41, y: frame.shift.m42 }
    for (const part of parts) {
      const box = element.querySelector(part).getBoundingClientRect()
      frame.parts[part] = { left: box.left - whole.left, top: box.top - whole.top, width: box.width, height: box.height }
    }
    for (const animation of animations) animation.finish()
    return frame
  }, { panel, parts, at })
}

/** The same measures on the panel at rest (open). */
export async function popupAtRest(page, panel, parts = []) {
  return popupMidway(page, panel, parts, 0)
}

/** Each box of `actual` within 1px of `expected`'s, named for the message. */
export function sameBoxes(assert, actual, expected, what) {
  const near = (a, b, name) => assert.ok(Math.abs(a - b) <= 1, `${what}: ${name} ${a.toFixed(1)} against ${b.toFixed(1)}`)
  near(actual.panel.width, expected.panel.width, 'the panel\'s width')
  near(actual.panel.height, expected.panel.height, 'the panel\'s height')
  for (const [part, box] of Object.entries(expected.parts)) {
    for (const side of ['left', 'top', 'width', 'height']) near(actual.parts[part][side], box[side], `${part} ${side}`)
  }
}
