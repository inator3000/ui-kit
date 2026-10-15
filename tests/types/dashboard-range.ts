import { h, type Ref } from 'vue'
import { DashboardHeader, SelectChip, useStoredChoice, type SelectChipOption } from '../../src'

type Period = 'today' | '7d' | '30d'

const periodOptions: readonly SelectChipOption<Period>[] = [
  { value: 'today', label: 'Today' },
  { value: '7d', label: '7d', menuLabel: 'Last 7 days' },
  { value: '30d', label: '30d', menuLabel: 'Last 30 days' },
]
const period = '30d' as Period

const steam = h(DashboardHeader<Period>, {
  username: 'misaka',
  range: period,
  rangeOptions: periodOptions,
  rangeLabel: 'Reporting period',
  'onUpdate:range': (value: Period) => value,
})

const todo = h(DashboardHeader<1 | 30 | 365>, {
  range: 30,
  rangeOptions: [{ value: 1, label: 'Today' }, { value: 30, label: '30d' }, { value: 365, label: '365d' }],
  'onUpdate:range': (days: 1 | 30 | 365) => days,
})

// Without a range the header is the greeting it always was.
const plain = h(DashboardHeader, { username: 'misaka' })

const chip = h(SelectChip<Period>, {
  modelValue: period,
  options: periodOptions,
  ariaLabel: 'Reporting period',
  'onUpdate:modelValue': (value: Period) => value,
})

// @ts-expect-error an option's value must be one of the range's values
h(DashboardHeader<Period>, { range: period, rangeOptions: [{ value: '90d', label: '90d' }] })

// @ts-expect-error the range is one of its options' values
h(DashboardHeader<Period>, { range: '1y', rangeOptions: periodOptions })

// @ts-expect-error a chip option needs a label
h(SelectChip<Period>, { modelValue: period, options: [{ value: '7d' }] })

void [steam, todo, plain, chip]

// Inferred, as a template infers it (vue-tsc calls a generic component with
// the props): the options decide the type, so a range of another type is
// refused rather than widening the options to fit it.
const yearly: readonly SelectChipOption<'1y' | '2y'>[] = [{ value: '1y', label: '1y' }, { value: '2y', label: '2y' }]
DashboardHeader({ range: period, rangeOptions: periodOptions, 'onUpdate:range': (value: Period) => value })
// @ts-expect-error the range is not one of these options' values
DashboardHeader({ range: period, rangeOptions: yearly })
SelectChip({ modelValue: period, options: periodOptions, 'onUpdate:modelValue': (value: Period) => value })
// @ts-expect-error the chip's value is not one of its options' values
SelectChip({ modelValue: period, options: yearly })

// The range a dashboard remembers is typed by its choices.
const storedPeriod: Ref<Period> = useStoredChoice('app.period', ['today', '7d', '30d'], '30d')
const storedDays: Ref<1 | 30 | 365> = useStoredChoice('todo.range', [1, 30, 365], 30)
void [storedPeriod, storedDays]
// @ts-expect-error a stored range only takes one of its choices
useStoredChoice('app.period', ['today', '7d', '30d'], '30d').value = '90d'
