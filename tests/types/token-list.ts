import { h } from 'vue'
import { TokenList, type TokenListItem } from '../../src'

const list = h(TokenList, {
  tokens: [],
  extraColumnTitle: 'Scope',
  onRevoke: (token: TokenListItem) => token.id,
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

void [list, extraColumn, unchanged]
