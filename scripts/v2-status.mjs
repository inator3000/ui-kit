#!/usr/bin/env node
// How far an application (or this kit's own root) is on v2: which components
// it imports from `@inator3000/ui-kit` and which from `@inator3000/ui-kit/v2`
// (or from `@inator/ui-kit`, the name up to 3.2.1), by file.
// usage: node scripts/v2-status.mjs <dir>... (default: an app's src)
import { readdir, readFile } from 'node:fs/promises'
import { join, relative } from 'node:path'

const roots = process.argv.slice(2)
if (!roots.length) {
  console.error('usage: v2-status.mjs <dir>...')
  process.exit(2)
}

async function files(dir) {
  const found = []
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name.startsWith('.')) continue
    const path = join(dir, entry.name)
    if (entry.isDirectory()) found.push(...(await files(path)))
    else if (/\.(ts|vue|mjs|js)$/.test(entry.name)) found.push(path)
  }
  return found
}

const IMPORT = /import\s*(?:type\s*)?\{([^}]*)\}\s*from\s*['"]@inator(?:3000)?\/ui-kit(\/v2)?['"]/g

for (const root of roots) {
  const legacy = new Map()
  const v2 = new Map()
  const mixed = []
  for (const file of await files(root)) {
    const source = await readFile(file, 'utf8')
    const name = relative(root, file)
    let usesLegacy = false
    let usesV2 = false
    for (const match of source.matchAll(IMPORT)) {
      const names = match[1].split(',').map(s => s.trim().replace(/^type\s+/, '').split(/\s+as\s+/)[0]).filter(Boolean)
      const into = match[2] ? v2 : legacy
      if (match[2]) usesV2 = true
      else usesLegacy = true
      for (const n of names) into.set(n, (into.get(n) ?? 0) + 1)
    }
    if (usesLegacy && usesV2) mixed.push(name)
  }
  const table = (title, map) => {
    console.log(`\n${title} (${map.size} components, ${[...map.values()].reduce((a, b) => a + b, 0)} imports)`)
    for (const [n, count] of [...map].sort((a, b) => b[1] - a[1])) console.log(`  ${String(count).padStart(3)}  ${n}`)
  }
  console.log(`== ${root}`)
  table('v2', v2)
  table('root (legacy)', legacy)
  if (mixed.length) console.log(`\nmixed files (both): ${mixed.length}\n  ${mixed.join('\n  ')}`)
}
