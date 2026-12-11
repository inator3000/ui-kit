// 2.58.0: v2's CopyButton, CredentialBar(+Item), LoadFailure, Sparkline,
// FilterDateRange and RangePicker take what the root's did, so an
// application swapping the import keeps its bindings.
import { h } from 'vue'
import {
  CopyButton,
  CredentialBar,
  CredentialBarItem,
  FilterDateRange,
  LoadFailure,
  RangePicker,
  Sparkline,
  useRangePicker,
} from '../../src/v2'

type Period = 'today' | '7d' | '30d'
const period = useRangePicker<Period>('steaminator.dashboard.period', ['today', '7d', '30d'], '30d')

const nodes = [
  h(CopyButton, { value: 'tok_123', label: 'Token', mask: true, size: 'medium', mono: true }),
  h(CopyButton, { value: null, variant: 'quiet' }),
  h(CredentialBar, { ariaLabel: 'Account', trailingLabel: 'Bans' }, {
    default: () => h(CredentialBarItem, { label: 'Login', value: 'jordan', secret: false, emptyText: '—' }),
    trailing: () => 'Community',
  }),
  h(LoadFailure, { message: 'Load failed', retrying: true, retryLabel: 'Reload', onRetry: () => {} }),
  h(Sparkline, { values: [1, 2, 3], height: 40, ariaLabel: 'Spending', includeZero: false }),
  h(FilterDateRange, {
    start: 0,
    end: null,
    label: 'Created',
    startAriaLabel: 'From',
    endAriaLabel: 'To',
    'onUpdate:start': (value: number | null) => void value,
  }),
  h(RangePicker<Period>, { range: period, ariaLabel: 'Reporting period', mode: 'chip', size: 'small' }),
  // @ts-expect-error a naive size the v2 Button does not have
  h(CopyButton, { value: 'x', size: 'tiny' }),
  // @ts-expect-error the range is a day's milliseconds, not its key
  h(FilterDateRange, { start: '2026-12-01' }),
]
void nodes
