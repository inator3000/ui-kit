// Node's own `navigator` is the global in the test document (dom.mjs keeps
// the globals Node already has), and it has no clipboard. A clipboard for
// the length of `run`: what `writeText` was given, in order; one that
// `refuse`s rejects every write, as a browser does without permission.
export async function withClipboard(run, { refuse = false } = {}) {
  const written = []
  const had = Object.getOwnPropertyDescriptor(globalThis.navigator, 'clipboard')
  Object.defineProperty(globalThis.navigator, 'clipboard', {
    configurable: true,
    value: {
      async writeText(text) {
        if (refuse) throw new DOMException('Write permission denied.', 'NotAllowedError')
        written.push(text)
      },
    },
  })
  try {
    await run()
  } finally {
    if (had) Object.defineProperty(globalThis.navigator, 'clipboard', had)
    else delete globalThis.navigator.clipboard
  }
  return written
}
