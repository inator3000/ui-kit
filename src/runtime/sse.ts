export interface ServerSentEvent {
  readonly data: string
  readonly event: string | null
  readonly id: string | null
}

export interface SseDecoder {
  push(chunk: string): void
  /**
   * End of stream. As in WHATWG EventSource, an event not yet ended by a
   * blank line is discarded, never dispatched.
   */
  finish(): void
}

export function createSseDecoder(
  onEvent: (event: ServerSentEvent) => void,
): SseDecoder {
  let line = ''
  let data: string[] = []
  let event: string | null = null
  let id: string | null = null
  let pendingCarriageReturn = false

  const dispatch = () => {
    if (data.length) onEvent({ data: data.join('\n'), event, id })
    data = []
    event = null
  }

  const consumeLine = () => {
    if (!line) {
      dispatch()
      return
    }
    if (line.startsWith(':')) return
    const separator = line.indexOf(':')
    const field = separator < 0 ? line : line.slice(0, separator)
    let value = separator < 0 ? '' : line.slice(separator + 1)
    if (value.startsWith(' ')) value = value.slice(1)
    if (field === 'data') data.push(value)
    else if (field === 'event') event = value
    else if (field === 'id' && !value.includes('\0')) id = value
  }

  const newline = () => {
    consumeLine()
    line = ''
  }

  return {
    push(chunk) {
      for (const character of chunk) {
        if (pendingCarriageReturn) {
          pendingCarriageReturn = false
          newline()
          if (character === '\n') continue
        }
        if (character === '\r') pendingCarriageReturn = true
        else if (character === '\n') newline()
        else line += character
      }
    },
    finish() {
      if (pendingCarriageReturn) {
        pendingCarriageReturn = false
        newline()
      }
      line = ''
      data = []
      event = null
    },
  }
}

export async function consumeSse(
  response: Response,
  signal: AbortSignal,
  onEvent: (event: ServerSentEvent) => void,
  /** Called for everything the server sends, a keepalive comment included. */
  onActivity?: () => void,
): Promise<void> {
  if (!response.body) throw new Error('Event stream is unavailable')
  const reader = response.body.getReader()
  const textDecoder = new TextDecoder()
  // A chunk can hold several events: once the signal is aborted, by a handler
  // or by anyone else, the rest of it is not delivered either.
  const decoder = createSseDecoder(event => {
    if (!signal.aborted) onEvent(event)
  })
  // A read waits for the next bytes, which may never come.
  const cancel = () => { reader.cancel().catch(() => undefined) }
  signal.addEventListener('abort', cancel, { once: true })
  try {
    while (!signal.aborted) {
      const { value, done } = await reader.read()
      if (done) break
      onActivity?.()
      decoder.push(textDecoder.decode(value, { stream: true }))
    }
    if (!signal.aborted) {
      decoder.push(textDecoder.decode())
      decoder.finish()
    }
  } finally {
    signal.removeEventListener('abort', cancel)
    if (signal.aborted) await reader.cancel().catch(() => undefined)
    reader.releaseLock()
  }
}
