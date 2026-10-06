import { h, shallowRef, useTemplateRef } from 'vue'
import { NDataTable, type DataTableColumns, type DataTableRowKey } from 'naive-ui'
import {
  selectionColumn,
  useCursorPager,
  useTableAutoLoad,
  type TableAutoLoad,
} from '../../src'

interface Domain {
  id: string
  root_domain: string
}

const pager = useCursorPager<Domain>({
  async fetchPage() {
    return { items: [], next_cursor: null, has_more: false }
  },
})
const container = shallowRef<HTMLElement | null>(null)
const selected = shallowRef<DataTableRowKey[]>([])

// A typed pager and a template ref fit as they are.
const autoLoad: TableAutoLoad = useTableAutoLoad(pager, {
  container,
  aheadPx: 400,
  rows: () => pager.items.value.filter(domain => domain.root_domain !== ''),
})

const columns: DataTableColumns<Domain> = [
  selectionColumn<Domain>({
    rowKey: domain => domain.id,
    rows: () => pager.items.value,
    checkedRowKeys: () => selected.value,
    onUpdateCheckedRowKeys: (keys) => { selected.value = keys },
    rowLabel: domain => `Select ${domain.root_domain}`,
    allLabel: 'Select all domains',
    disabled: () => false,
  }),
  { title: 'Domain', key: 'root_domain' },
]

// The callback may also read what changed the selection.
const lastAction = { value: '' as 'check' | 'uncheck' | 'checkAll' | 'uncheckAll' | '' }
const columnWithAction = selectionColumn<Domain>({
  rowKey: domain => domain.id,
  rows: () => pager.items.value,
  checkedRowKeys: () => selected.value,
  onUpdateCheckedRowKeys: (keys, { action, rows }) => {
    selected.value = keys
    lastAction.value = action
    rows.map(domain => domain.root_domain satisfies string)
  },
  rowLabel: domain => `Select ${domain.root_domain}`,
})

const table = h(NDataTable, {
  columns,
  data: pager.items.value as Domain[],
  onScroll: autoLoad.onScroll,
})

// useTemplateRef, as the docs show it, fits the container too.
useTemplateRef<HTMLElement>('tableBox') satisfies Parameters<typeof useTableAutoLoad>[1]['container']

// @ts-expect-error the container is required: without it nothing re-checks after a delete.
useTableAutoLoad(pager, { aheadPx: 400 })

void [table, autoLoad.check, columnWithAction]
