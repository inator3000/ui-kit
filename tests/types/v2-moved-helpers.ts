// The helpers moved to /v2 in 2.57.0 type an application's code and its
// annotations.
import { h } from 'vue'
import {
  Eyebrow,
  TimeAgo,
  timeAgo,
  useAsyncAction,
  useRangePicker,
  type RangePickerSource,
} from '../../src/v2'

type Period = 'today' | '7d' | '30d'

const save = useAsyncAction(async (id: number) => `saved ${id}`)
const result: Promise<string> = save.run(1)
const pending: boolean = save.pending.value
const period: RangePickerSource<Period> = useRangePicker('steaminator.dashboard.period', ['today', '7d', '30d'], '30d')
const label: string = timeAgo('2026-12-04T12:00:00Z')
const ago = h(TimeAgo, { value: '2026-12-04T12:00:00Z', muted: true, live: false, placeholder: 'never' })
const eyebrow = h(Eyebrow, { tone: 'brand', as: 'span' }, () => 'Balance')
// @ts-expect-error a tone the eyebrow does not have
const wrongTone = h(Eyebrow, { tone: 'danger' })
void [result, pending, period, label, ago, eyebrow, wrongTone]
