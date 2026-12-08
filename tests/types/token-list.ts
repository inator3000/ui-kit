import { h } from 'vue'
import { TokenList, type ActionMenuOption, type TokenListItem } from '../../src/v2'

const narrow: ActionMenuOption = { key: 'narrow', label: 'Restrict' }

const list = h(TokenList, {
  tokens: [],
  extraColumnTitle: 'Scope',
  rowActions: (token: TokenListItem) => (token.status === 'active' ? [narrow] : []),
  onRevoke: (token: TokenListItem) => token.id,
  onRowAction: (key: string | number, token: TokenListItem) => [key, token.id],
})

type TokenListSlots = InstanceType<typeof TokenList>['$slots']
const extraColumn: NonNullable<TokenListSlots['extraColumn']> = ({ token }) => (
  h('span', token.name)
)

const unchanged = h(TokenList, {
  tokens: [],
  onCreate: () => undefined,
  onRevoke: (token: TokenListItem) => token.id,
})

// @ts-expect-error row actions are menu items, not labels
h(TokenList, { tokens: [], rowActions: () => ['Restrict'] })

void [list, extraColumn, unchanged]
