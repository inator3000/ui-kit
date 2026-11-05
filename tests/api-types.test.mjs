import assert from './support/assert.mjs'
import test from 'node:test'
import ts from 'typescript'

test('legacy and browser API client TypeScript call signatures compile together', () => {
  const fixture = new URL('./fixtures/api-client-compat.ts', import.meta.url)
  const program = ts.createProgram([fixture.pathname], {
    strict: true,
    noEmit: true,
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    target: ts.ScriptTarget.ES2022,
    lib: ['lib.es2022.d.ts', 'lib.dom.d.ts'],
    skipLibCheck: true,
  })
  const diagnostics = ts.getPreEmitDiagnostics(program)
  assert.deepEqual(
    diagnostics.map(diagnostic => ts.flattenDiagnosticMessageText(diagnostic.messageText, '\n')),
    [],
  )
})
