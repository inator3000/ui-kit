import { h, type Ref } from 'vue'
import {
  DashboardHeader, RangePicker, SelectChip, useRangePicker, useStoredChoice,
  type RangePickerState, type SelectChipOption,
} from '../../src'

type Period = 'today' | '7d' | '30d'
const chosen = '30d' as Period

const periodOptions: readonly SelectChipOption<Period>[] = [
  { value: 'today', label: 'Today' },
  { value: '7d', label: '7d', menuLabel: 'Last 7 days' },
  { value: '30d', label: '30d', menuLabel: 'Last 30 days' },
]
// One line per application: the tokens type the range and name it.
const period = useRangePicker('steaminator.dashboard.period', ['today', '7d', '30d'], '30d')
const periodNow: Period = period.value.value
const steam = h(DashboardHeader<Period>, { username: 'misaka', range: period, rangeLabel: 'Reporting period' })

const horizon: RangePickerState<1 | 30 | 365> = useRangePicker('todoinator_timeline_horizon_days', [
  { value: 1, label: 'Today', menuLabel: 'Today' },
  { value: 30, label: '30d', menuLabel: 'Next 30 days' },
  { value: 365, label: '365d', menuLabel: 'Next 365 days' },
], 30)
const todo = h(DashboardHeader<1 | 30 | 365>, { range: horizon })
const card = h(RangePicker<1 | 30 | 365>, { range: horizon, ariaLabel: 'Timeline range', mode: 'chip' })

// Without a range the header is the greeting it always was.
const plain = h(DashboardHeader, { username: 'misaka' })

const chip = h(SelectChip<Period>, {
  modelValue: chosen,
  options: periodOptions,
  ariaLabel: 'Reporting period',
  'onUpdate:modelValue': (value: Period) => value,
})

// @ts-expect-error the fallback is one of the ranges
useRangePicker('app.period', ['today', '7d', '30d'], '90d')

// @ts-expect-error an option object's value is one of the range's values
useRangePicker<Period>('app.period', ['today', { value: '90d', label: '90d' }], '30d')

// @ts-expect-error only select changes the range
period.value.value = '7d'

// @ts-expect-error select takes one of the ranges
period.select('1y')

// @ts-expect-error the header's range is a state, not a value
h(DashboardHeader<Period>, { range: '30d' })

// @ts-expect-error a picker shows a range of its own type
h(RangePicker<Period>, { range: horizon })

// @ts-expect-error a chip option needs a label
h(SelectChip<Period>, { modelValue: period, options: [{ value: '7d' }] })

void [periodNow, steam, todo, card, plain, chip]

// Inferred, as a template infers it (vue-tsc calls a generic component with
// the props): the options decide the type, so a range of another type is
// refused rather than widening the options to fit it.
const yearly: readonly SelectChipOption<'1y' | '2y'>[] = [{ value: '1y', label: '1y' }, { value: '2y', label: '2y' }]
DashboardHeader({ range: period })
RangePicker({ range: period, mode: 'segmented', size: 'small' })
// @ts-expect-error mode is auto, segmented or chip
RangePicker({ range: period, mode: 'dropdown' })
SelectChip({ modelValue: chosen, options: periodOptions, 'onUpdate:modelValue': (value: Period) => value })
// @ts-expect-error the chip's value is not one of its options' values
SelectChip({ modelValue: chosen, options: yearly })

// The range a dashboard remembers is typed by its choices.
const storedPeriod: Ref<Period> = useStoredChoice('app.period', ['today', '7d', '30d'], '30d')
const storedDays: Ref<1 | 30 | 365> = useStoredChoice('todo.range', [1, 30, 365], 30)
void [storedPeriod, storedDays]
// @ts-expect-error a stored range only takes one of its choices
useStoredChoice('app.period', ['today', '7d', '30d'], '30d').value = '90d'
