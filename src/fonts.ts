/**
 * Self-hosted fonts — Inter (UI sans) + JetBrains Mono (mono).
 *
 * Both are registered globally on first import of ui-kit. Each is a
 * subsetted variable font (~30–75 KB) covering Latin-1, punctuation,
 * superscripts, currency, arrows, math, and box drawing. Weights are
 * variable so any value 100–800/900 works.
 *
 * Consuming projects don't need Google Fonts <link> tags for either.
 */
import interUrl from './assets/fonts/Inter-Variable.woff2?url'
import jbmUrl   from './assets/fonts/JetBrainsMono-Variable.woff2?url'

function injectFonts() {
  if (typeof document === 'undefined') return
  const id = 'inator-ui-kit-fonts'
  if (document.getElementById(id)) return
  const style = document.createElement('style')
  style.id = id
  style.textContent = `
    @font-face {
      font-family: 'Inter';
      font-style: normal;
      font-weight: 100 900;
      font-display: swap;
      src: url('${interUrl}') format('woff2-variations'),
           url('${interUrl}') format('woff2');
    }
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

injectFonts()
