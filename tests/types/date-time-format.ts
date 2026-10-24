import { computed } from 'vue'
import {
  DateTimeFormatSettings,
  formatDate,
  formatDateTime,
  formatDayHeading,
  formatMonth,
  formatTime,
  useDateTimeFormat,
  type DateFormat,
  type DateTimeInput,
  type FormatDateTimeOptions,
  type TimeFormat,
} from '../../src'

const { time, date } = useDateTimeFormat()
time.value = '24h'
date.value = 'dotted'
// @ts-expect-error a time format is one of auto, 24h and 12h
time.value = '24'
// @ts-expect-error a date format is one of auto, named, dotted and iso
date.value = 'dd.MM.yyyy'

const value: DateTimeInput = '2026-10-24'
const options: FormatDateTimeOptions = { timeZone: 'UTC', seconds: true, weekday: true, preference: { time: '12h' } }
const texts: string[] = [
  formatDate(value, { empty: 'no date', autoStyle: 'long' }),
  formatTime(new Date(), { timeZoneName: true }),
  formatDateTime(Date.now(), options),
  formatMonth(null),
  formatDayHeading('2026-10-24', { now: Date.now(), today: 'Today', yesterday: 'Yesterday' }),
]
const shown = computed(() => formatDateTime(value))
const formats: [TimeFormat, DateFormat] = [time.value, date.value]
void [texts, shown, formats, DateTimeFormatSettings]
