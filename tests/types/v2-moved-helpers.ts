// 2.57.0: the helpers moved to /v2 are the root's, so an application swapping
// the import keeps its code and its annotations.
import { h } from 'vue'
import {
  timeAgo as rootTimeAgo,
  useAsyncAction as rootAsyncAction,
  useNowTick as rootNowTick,
  useRangePicker as rootRangePicker,
  type AsyncActionState as RootAsyncActionState,
  type RangeOption as RootRangeOption,
  type RangePickerState as RootRangePickerState,
} from '../../src'
import {
  Eyebrow,
  TimeAgo,
  timeAgo,
  useAsyncAction,
  useNowTick,
  useRangePicker,
  type AsyncActionState,
  type RangeOption,
  type RangePickerSource,
  type RangePickerState,
} from '../../src/v2'

type Equal<Left, Right> =
  (<Value>() => Value extends Left ? 1 : 2) extends
  (<Value>() => Value extends Right ? 1 : 2)
    ? true
    : false

type Expect<Value extends true> = Value

type Period = 'today' | '7d' | '30d'

export type Checks = [
  Expect<Equal<typeof useAsyncAction, typeof rootAsyncAction>>,
  Expect<Equal<AsyncActionState<[number], string>, RootAsyncActionState<[number], string>>>,
  Expect<Equal<typeof timeAgo, typeof rootTimeAgo>>,
  Expect<Equal<typeof useNowTick, typeof rootNowTick>>,
  Expect<Equal<typeof useRangePicker, typeof rootRangePicker>>,
  Expect<Equal<RangeOption<Period>, RootRangeOption<Period>>>,
  Expect<Equal<RangePickerState<Period>, RootRangePickerState<Period>>>,
]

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
