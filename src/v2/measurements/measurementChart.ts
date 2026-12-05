import type {
  MeasurementDefinition,
  MeasurementEvent,
  MeasurementGroupMember,
} from './measurementTypes'
import {
  buildMeasurementAxisScale,
  measurementChartDateOptions,
  measurementDateKeyTimestamp,
  measurementEventChartTimestamp,
  measurementImportDateOnlyMetadata,
  type MeasurementChartAxis,
} from './measurementModel'
import {
  calendarParts,
  hourCycleFor,
  shortMonthNames,
} from '../datetime/format'
import { dateTimeFormatPreference } from '../datetime/preferences'

/** An entity's id (the root's `EntityId`; v2 says `string`). */
type EntityId = string

export interface MeasurementChartPoint {
  x: number
  y: number
  value: number
  eventId: EntityId
  measuredAt: string
}

export interface MeasurementChartSeries {
  definition: MeasurementDefinition
  axis: MeasurementChartAxis
  color: string
  points: MeasurementChartPoint[]
  path: string
}

export interface MeasurementChartTarget {
  definitionId: EntityId
  axis: MeasurementChartAxis
  top: number
  bottom: number
  lowY: number | null
  highY: number | null
  color: string
  label: string
}

export interface MeasurementChartGeometry {
  width: number
  height: number
  plot: { left: number; right: number; top: number; bottom: number }
  series: MeasurementChartSeries[]
  targets: MeasurementChartTarget[]
  xTicks: Array<{ x: number; label: string; anchor: string }>
  leftTicks: Array<{ y: number; label: string }>
  rightTicks: Array<{ y: number; label: string }>
  gridTicks: Array<{ y: number; label: string }>
  minTime: number
  maxTime: number
}

export interface BuildMeasurementChartOptions {
  width: number
  members: MeasurementGroupMember[]
  events: MeasurementEvent[]
  seriesColors: string[]
  dateFrom: string | null
  dateTo: string | null
  timeZone: string
}

function finiteNumber(value: number | null | undefined): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}

function targetLabel(
  definition: MeasurementDefinition,
  low: number | null,
  high: number | null,
  includeName = false,
) {
  const prefix = includeName ? `${definition.short_name || definition.name} · ` : ''
  const unit = definition.display_unit ? ` ${definition.display_unit}` : ''
  if (low !== null && high !== null) {
    return `${prefix}Target ${low.toFixed(definition.decimals)}–${high.toFixed(definition.decimals)}${unit}`
  }
  if (low !== null) return `${prefix}Target ≥ ${low.toFixed(definition.decimals)}${unit}`
  return `${prefix}Target ≤ ${high!.toFixed(definition.decimals)}${unit}`
}

const pad = (value: number) => String(value).padStart(2, '0')

/** A tick label in the page's date and time format, as short as the span allows. */
function axisDate(timestamp: number, span: number, containsDateOnly: boolean, timeZone: string) {
  const options = measurementChartDateOptions(span, containsDateOnly)
  const preference = dateTimeFormatPreference()
  const date = new Date(timestamp)
  const hourCycle = options.hour ? hourCycleFor(preference.time) : undefined
  if (preference.date === 'auto') {
    return new Intl.DateTimeFormat(undefined, { ...options, ...(hourCycle ? { hourCycle } : {}), timeZone }).format(date)
  }
  const day = calendarParts(date, timeZone)
  const month = shortMonthNames[day.month - 1]
  const shortYear = options.year ? String(day.year).slice(-2) : ''
  let label: string
  if (!options.day) {
    label = preference.date === 'named' ? `${month} ${day.year}`
      : preference.date === 'dotted' ? `${pad(day.month)}.${day.year}`
        : `${day.year}-${pad(day.month)}`
  } else if (preference.date === 'named') {
    label = `${day.day} ${month}${shortYear ? ` ${shortYear}` : ''}`
  } else if (preference.date === 'dotted') {
    label = `${pad(day.day)}.${pad(day.month)}${shortYear ? `.${shortYear}` : ''}`
  } else {
    label = shortYear ? `${day.year}-${pad(day.month)}-${pad(day.day)}` : `${pad(day.month)}-${pad(day.day)}`
  }
  if (!options.hour) return label
  const time = new Intl.DateTimeFormat(undefined, {
    hour: options.hour, minute: options.minute, ...(hourCycle ? { hourCycle } : {}), timeZone,
  }).format(date)
  return `${label} ${time}`
}

/** Build responsive SVG geometry without owning component or pointer state. */
export function buildMeasurementChart(options: BuildMeasurementChartOptions): MeasurementChartGeometry {
  const width = Math.max(options.width, 280)
  const compact = width < 560
  const height = compact ? 225 : 270
  const raw = options.members.map((member, seriesIndex) => ({
    definition: member.definition,
    axis: member.chart_axis,
    color: options.seriesColors[seriesIndex % options.seriesColors.length],
    rows: options.events.flatMap((event) => {
      const value = event.values.find((item) => item.definition_id === member.definition.id)
      return value
        ? [{
            event,
            value: value.value,
            timestamp: measurementEventChartTimestamp(event, options.timeZone),
          }]
        : []
    }),
  }))
  const hasRightAxis = raw.some((item) => item.axis === 'right' && (
    item.rows.length
    || finiteNumber(item.definition.target_low)
    || finiteNumber(item.definition.target_high)
  ))
  const hasDateOnlyEvents = raw.some((item) => (
    item.rows.some((row) => measurementImportDateOnlyMetadata(row.event))
  ))
  const plot = {
    left: compact ? 46 : 58,
    right: width - (hasRightAxis ? compact ? 44 : 54 : compact ? 10 : 18),
    top: 20,
    bottom: height - 40,
  }
  const groupTimestamps = raw
    .flatMap((item) => item.rows.map((row) => row.timestamp))
    .filter((timestamp) => Number.isFinite(timestamp))
  const rangeMinTime = options.dateFrom === null
    ? null
    : measurementDateKeyTimestamp(options.dateFrom, false, options.timeZone)
  const rangeMaxTime = options.dateTo === null
    ? null
    : measurementDateKeyTimestamp(options.dateTo, true, options.timeZone)
  let minTime = rangeMinTime ?? (groupTimestamps.length ? Math.min(...groupTimestamps) : 0)
  let maxTime = rangeMaxTime ?? (groupTimestamps.length ? Math.max(...groupTimestamps) : 0)
  if (maxTime < minTime) {
    if (rangeMinTime !== null && rangeMaxTime === null) maxTime = minTime + 86_400_000
    else if (rangeMaxTime !== null && rangeMinTime === null) minTime = maxTime - 86_400_000
  }
  const timeRange = maxTime - minTime
  const x = (timestamp: number) => (
    plot.left + (timeRange ? (timestamp - minTime) / timeRange : 0.5) * (plot.right - plot.left)
  )
  const xCount = timeRange === 0 ? 1 : compact ? 3 : 5
  const hasTimeDomain = groupTimestamps.length > 0 || (rangeMinTime !== null && rangeMaxTime !== null)
  const xTicks = hasTimeDomain
    ? Array.from({ length: xCount }, (_, index) => {
        const ratio = xCount === 1 ? 0.5 : index / (xCount - 1)
        const timestamp = minTime + timeRange * ratio
        return {
          x: plot.left + ratio * (plot.right - plot.left),
          label: axisDate(timestamp, timeRange, hasDateOnlyEvents, options.timeZone),
          anchor: index === 0 ? 'start' : index === xCount - 1 ? 'end' : 'middle',
        }
      })
    : []
  const allRows = raw.flatMap((series) => series.rows).filter((row) => Number.isFinite(row.timestamp))
  const rawTargets = raw.flatMap((item) => {
    const low = finiteNumber(item.definition.target_low) ? item.definition.target_low : null
    const high = finiteNumber(item.definition.target_high) ? item.definition.target_high : null
    return low === null && high === null
      ? []
      : [{ definition: item.definition, axis: item.axis, color: item.color, low, high }]
  })
  const axisScale = (axis: MeasurementChartAxis) => buildMeasurementAxisScale([
    ...raw.filter((item) => item.axis === axis).flatMap((item) => item.rows.map((row) => row.value)),
    ...rawTargets.filter((target) => target.axis === axis)
      .flatMap((target) => [target.low, target.high].filter((value): value is number => value !== null)),
  ], plot.top, plot.bottom)
  const leftAxis = axisScale('left')
  const rightAxis = axisScale('right')
  const axes = { left: leftAxis, right: rightAxis }
  const base = {
    width,
    height,
    plot,
    xTicks,
    leftTicks: leftAxis?.ticks ?? [],
    rightTicks: rightAxis?.ticks ?? [],
    gridTicks: leftAxis?.ticks.length ? leftAxis.ticks : rightAxis?.ticks ?? [],
    minTime,
    maxTime,
  }
  if (!allRows.length) {
    return { ...base, series: [], targets: [] }
  }
  const series: MeasurementChartSeries[] = raw.map((item) => {
    const scale = axes[item.axis]
    const points = item.rows.map((row) => ({
      x: x(row.timestamp),
      y: scale?.y(row.value) ?? plot.bottom,
      value: row.value,
      eventId: row.event.id,
      measuredAt: row.event.measured_at,
    }))
    return {
      definition: item.definition,
      axis: item.axis,
      color: item.color,
      points,
      path: points.map((point, index) => `${index ? 'L' : 'M'} ${point.x} ${point.y}`).join(' '),
    }
  })
  const targets: MeasurementChartTarget[] = rawTargets.flatMap((target) => {
    const scale = axes[target.axis]
    if (!scale) return []
    return [{
      definitionId: target.definition.id,
      axis: target.axis,
      top: scale.y(target.high ?? scale.max),
      bottom: scale.y(target.low ?? scale.min),
      lowY: target.low === null ? null : scale.y(target.low),
      highY: target.high === null ? null : scale.y(target.high),
      color: target.color,
      label: targetLabel(target.definition, target.low, target.high, raw.length > 1),
    }]
  })
  return { ...base, series, targets }
}
