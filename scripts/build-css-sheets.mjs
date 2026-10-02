// Writes dist/core.css and dist/measurements.css next to the full
// dist/index.css (run after `vite build`). Each comes from a CSS-only pass
// of vite.config.ts; its JavaScript is thrown away.
import { copyFile } from 'node:fs/promises'
import { build } from 'vite'

for (const [mode, file] of [['css-core', 'core.css'], ['css-measurements', 'measurements.css']]) {
  await build({ configFile: 'vite.config.ts', mode, logLevel: 'warn' })
  await copyFile(`node_modules/.tmp/${mode}/${mode}.css`, `dist/${file}`)
}
