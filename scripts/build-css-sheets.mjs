// Writes dist/index.css, dist/core.css and dist/measurements.css (run after
// `vite build`). Each comes from a CSS-only pass of vite.config.ts; its
// JavaScript is thrown away. The library build writes index.css too, but with
// one module per file its rules come out in another order; this one keeps the
// order of the single-module build.
import { copyFile } from 'node:fs/promises'
import { build } from 'vite'

for (const [mode, file] of [['css-index', 'index.css'], ['css-core', 'core.css'], ['css-measurements', 'measurements.css']]) {
  await build({ configFile: 'vite.config.ts', mode, logLevel: 'warn' })
  await copyFile(`node_modules/.tmp/${mode}/${mode}.css`, `dist/${file}`)
}
