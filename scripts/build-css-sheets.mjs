// Writes dist/index.css, dist/core.css, dist/measurements.css, dist/v2.css,
// dist/codes.css and dist/v2-measurements.css
// (run after `vite build`). Each comes from a CSS-only pass of vite.config.ts;
// its JavaScript is thrown away. The library build writes index.css too, but
// with one module per file its rules come out in another order; this one
// keeps the order of the single-module build. The clean layer's sheet (v2)
// follows the legacy rules in index.css and core.css: an application that
// loads only those still styles a legacy composite built on a v2 primitive.
import { copyFile, readFile, writeFile } from 'node:fs/promises'
import { build } from 'vite'

for (const [mode, file] of [['css-index', 'index.css'], ['css-core', 'core.css'], ['css-measurements', 'measurements.css'], ['css-v2', 'v2.css'], ['css-codes', 'codes.css'], ['css-v2-measurements', 'v2-measurements.css']]) {
  await build({ configFile: 'vite.config.ts', mode, logLevel: 'warn' })
  await copyFile(`node_modules/.tmp/${mode}/${mode}.css`, `dist/${file}`)
}
const v2 = await readFile('dist/v2.css', 'utf8')
for (const file of ['dist/index.css', 'dist/core.css']) {
  await writeFile(file, (await readFile(file, 'utf8')) + v2)
}
