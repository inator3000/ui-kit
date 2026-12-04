// The geometry of a sparkline, shared by v2's `Sparkline` and the root's: the
// line through the finite values, the area under it and the last point, in a
// `width` × `height` box with room for the stroke and the end dot.

export interface SparklineGeometryOptions {
  width: number
  height: number
  strokeWidth: number
  /** Keep zero inside the scale (a count from nothing), the default. */
  includeZero: boolean
}

export interface SparklineGeometry {
  viewWidth: number
  viewHeight: number
  strokeWidth: number
  endpointRadius: number
  linePath: string
  areaPath: string
  lastPoint: [number, number] | null
}

const positive = (value: number, fallback: number) => (Number.isFinite(value) && value > 0 ? value : fallback)

export function sparklineGeometry(values: readonly number[], options: SparklineGeometryOptions): SparklineGeometry {
  const viewWidth = positive(options.width, 110)
  const viewHeight = positive(options.height, 28)
  const strokeWidth = positive(options.strokeWidth, 1.5)
  const endpointRadius = Math.max(2, strokeWidth * 1.45)
  const finite = values.filter(value => Number.isFinite(value))

  let points: [number, number][] = []
  if (finite.length === 1) {
    const padding = Math.max(endpointRadius, strokeWidth)
    points = [[padding, viewHeight / 2], [viewWidth - padding, viewHeight / 2]]
  } else if (finite.length > 1) {
    const padding = Math.max(endpointRadius, strokeWidth)
    const drawableWidth = Math.max(0, viewWidth - padding * 2)
    const drawableHeight = Math.max(0, viewHeight - padding * 2)
    const min = Math.min(...finite, ...(options.includeZero ? [0] : []))
    const max = Math.max(...finite, ...(options.includeZero ? [0] : []))
    const range = max - min
    points = finite.map((value, index) => [
      padding + (drawableWidth * index) / (finite.length - 1),
      range === 0 ? viewHeight / 2 : padding + drawableHeight - ((value - min) / range) * drawableHeight,
    ])
  }

  const linePath = points
    .map(([x, y], index) => `${index === 0 ? 'M' : 'L'}${x.toFixed(2)},${y.toFixed(2)}`)
    .join(' ')
  const first = points[0]
  const last = points.at(-1)
  const areaPath = first && last
    ? `${linePath} L${last[0].toFixed(2)},${viewHeight} L${first[0].toFixed(2)},${viewHeight} Z`
    : ''
  return { viewWidth, viewHeight, strokeWidth, endpointRadius, linePath, areaPath, lastPoint: last ?? null }
}
