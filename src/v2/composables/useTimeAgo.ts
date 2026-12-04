export function timeAgo(dateStr: string | null | undefined): string {
  if (!dateStr) return ''
  const diffSec = Math.floor((Date.now() - new Date(dateStr).getTime()) / 1000)
  const absSec = Math.abs(diffSec)
  const suffix = diffSec >= 0 ? 'ago' : ''
  const prefix = diffSec < 0 ? 'in ' : ''
  if (absSec < 60) return `${prefix}${absSec}s${suffix ? ` ${suffix}` : ''}`
  const min = Math.floor(absSec / 60)
  if (min < 60) return `${prefix}${min}m${suffix ? ` ${suffix}` : ''}`
  const hr = Math.floor(min / 60)
  if (hr < 24) return `${prefix}${hr}h${suffix ? ` ${suffix}` : ''}`
  return `${prefix}${Math.floor(hr / 24)}d${suffix ? ` ${suffix}` : ''}`
}
