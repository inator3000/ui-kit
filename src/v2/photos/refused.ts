/** A file a `FileDropzone` did not take. */
export interface RefusedFile {
  file: File
  /** `type`: not one of `accept`'s kinds; `count`: one file is taken, and it was not the first. */
  reason: 'type' | 'count'
}

const KINDS: Record<string, string> = {
  'image/*': 'photos',
  'video/*': 'videos',
  'audio/*': 'audio',
  'text/*': 'text files',
  'image/jpeg': 'JPEG',
  'text/plain': 'text',
  'image/svg+xml': 'SVG',
  'application/zip': 'ZIP',
  'application/x-zip-compressed': 'ZIP',
}
const SAME = { JPG: 'JPEG', TXT: 'text', TIF: 'TIFF' } as Record<string, string>

/** `accept` in words: "JPEG, PNG or WEBP"; empty when it cannot be said shortly. */
function kindsOf(accept: string): string {
  const kinds: string[] = []
  for (const rule of accept.split(',').map(one => one.trim().toLowerCase()).filter(Boolean)) {
    const name = rule.startsWith('.') ? rule.slice(1).toUpperCase() : rule.split('/')[1]!.toUpperCase()
    // `application/vnd.…` says nothing to a reader; its extension is usually beside it.
    if (!KINDS[rule] && !/^[A-Z0-9]{2,6}$/.test(name)) continue
    const kind = KINDS[rule] ?? SAME[name] ?? name
    if (!kinds.includes(kind)) kinds.push(kind)
  }
  if (!kinds.length || kinds.length > 8) return ''
  return kinds.length === 1 ? kinds[0]! : `${kinds.slice(0, -1).join(', ')} or ${kinds.at(-1)}`
}

const isHeic = (file: File) => /^image\/hei[cf]/i.test(file.type) || /\.hei[cf]$/i.test(file.name)
const takesJpeg = (accept: string) => /image\/jpeg|\.jpe?g/i.test(accept)

/**
 * The kit's words for the files a `FileDropzone` refused, for an application
 * that adds its own: which ones, what is taken, and for an iPhone's HEIC
 * photo what to do.
 */
export function refusedFilesMessage(refused: readonly RefusedFile[], accept: string): string {
  const types = refused.filter(one => one.reason === 'type')
  const extra = refused.length - types.length
  const words: string[] = []
  if (types.length) {
    const names = types.slice(0, 3).map(one => one.file.name)
    const more = types.length - names.length
    const list = more ? `${names.join(', ')} and ${more} more` : names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0]!
    const kinds = kindsOf(accept)
    words.push(`${list} ${types.length === 1 ? 'was' : 'were'} not added.`)
    if (types.some(one => isHeic(one.file)) && takesJpeg(accept)) words.push('HEIC photos are not supported: export them as JPEG first.')
    else if (kinds) words.push(`Only ${kinds} can be added here.`)
    else words.push('Files of this kind cannot be added here.')
  }
  if (extra) words.push(`Only one file can be added here: ${extra === 1 ? 'the other one was' : `the other ${extra} were`} left out.`)
  return words.join(' ')
}
