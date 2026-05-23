/**
 * Self-hosted JetBrains Mono — registered globally on first import of
 * the ui-kit. Variable font subset covers Latin-1, punctuation,
 * superscripts, currency, arrows, math symbols, and box drawing —
 * enough for every dashboard / table / monospace UI use in the
 * sister projects, plus all weights 100–800.
 *
 * Consuming projects can drop their own Google Fonts <link> for JBM
 * once they pull anything from `@misaka/ui-kit`.
 */
import jbmUrl from './assets/fonts/JetBrainsMono-Variable.woff2?url'

function injectJBM() {
  if (typeof document === 'undefined') return
  const id = 'misaka-ui-kit-jbm-face'
  if (document.getElementById(id)) return
  const style = document.createElement('style')
  style.id = id
  style.textContent = `
    @font-face {
      font-family: 'JetBrains Mono';
      font-style: normal;
      font-weight: 100 800;
      font-display: swap;
      src: url('${jbmUrl}') format('woff2-variations'),
           url('${jbmUrl}') format('woff2');
    }
  `
  document.head.appendChild(style)
}

injectJBM()
