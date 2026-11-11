// WCAG contrast of a line against the surface it is drawn on. A
// translucent line is seen blended over the surface.
export function contrast(foreground, background) {
  const channels = (colour) => colour.match(/[\d.]+/g).map(Number)
  const [r, g, b, alpha = 1] = channels(foreground)
  const [br, bg, bb] = channels(background)
  const blended = [[r, br], [g, bg], [b, bb]].map(([top, under]) => top * alpha + under * (1 - alpha))
  const luminance = (rgb) => {
    const [lr, lg, lb] = rgb.map((value) => {
      const c = value / 255
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
    })
    return 0.2126 * lr + 0.7152 * lg + 0.0722 * lb
  }
  const [high, low] = [luminance(blended), luminance([br, bg, bb])].sort((a, b) => b - a)
  return (high + 0.05) / (low + 0.05)
}

// For `page.evaluate`: a 1px divider drawn as a filled box (its
// background), its height, and the surface under it, the first ancestor
// with a background of its own (the popup's panel, the sheet's).
export function dividerOnSurface(selector) {
  const line = document.querySelector(selector)
  if (!line) return null
  let surface = line.parentElement
  while (surface && getComputedStyle(surface).backgroundColor === 'rgba(0, 0, 0, 0)') surface = surface.parentElement
  return {
    height: line.getBoundingClientRect().height,
    line: getComputedStyle(line).backgroundColor,
    surface: surface ? getComputedStyle(surface).backgroundColor : null,
  }
}
