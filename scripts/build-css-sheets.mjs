// Writes dist/core.css, dist/v2.css, dist/codes.css and
// dist/v2-measurements.css (run after `vite build`). Each comes from a
// CSS-only pass of vite.config.ts; its JavaScript is thrown away. core.css
// (the tokens, fonts and base rules of src/styles) is followed by v2.css, so
// an application that loads only core.css is styled too. The fonts core.css
// names are copied beside it. The library build's own combined stylesheet
// (dist/index.css) is not a published sheet since 3.0.0 and is removed.
import { copyFile, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { build } from 'vite'

for (const [mode, file] of [['css-core', 'core.css'], ['css-v2', 'v2.css'], ['css-codes', 'codes.css'], ['css-v2-measurements', 'v2-measurements.css']]) {
  await build({ configFile: 'vite.config.ts', mode, logLevel: 'warn' })
  await copyFile(`node_modules/.tmp/${mode}/${mode}.css`, `dist/${file}`)
}
for (const font of (await readdir('node_modules/.tmp/css-core')).filter(name => name.endsWith('.woff2'))) {
  await copyFile(`node_modules/.tmp/css-core/${font}`, `dist/${font}`)
}
await rm('dist/index.css', { force: true })
const v2 = await readFile('dist/v2.css', 'utf8')
await writeFile('dist/core.css', (await readFile('dist/core.css', 'utf8')) + v2)
