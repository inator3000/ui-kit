// 2.59.0: FilterButton takes what an application passed the root's
// FilterPopover on its own, in the v2 names.
import { h } from 'vue'
import { FilterButton } from '../../src/v2'

const nodes = [
  h(FilterButton, {
    show: true,
    'onUpdate:show': (value: boolean) => void value,
    activeCount: 2,
    label: 'Filters',
    resetLabel: 'Show all sessions',
    doneLabel: 'Done',
    filterButton: 'label',
    size: 'small',
    onReset: () => {},
  }),
  // @ts-expect-error naive's `buttonSize` names are not v2 sizes
  h(FilterButton, { size: 'tiny' }),
]
void nodes
