// Adds the built package stylesheet (dist/core.css: the base rules and v2.css) to the test document,
// so getComputedStyle sees the rules an application ships.
import { readFileSync } from 'node:fs'
import { after } from 'node:test'

export function useBuiltStyles() {
  const style = document.createElement('style')
  style.textContent = readFileSync(new URL('../../dist/core.css', import.meta.url), 'utf8')
  document.head.append(style)
  after(() => style.remove())
}
