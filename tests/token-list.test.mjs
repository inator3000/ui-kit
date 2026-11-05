import assert from './support/assert.mjs'
import test, { after } from 'node:test'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'
import { createSSRApp, h } from 'vue'
import { renderToString } from 'vue/server-renderer'

const vite = await createServer({
  root: fileURLToPath(new URL('..', import.meta.url)),
  server: { middlewareMode: true },
  appType: 'custom',
  logLevel: 'silent',
  // Node 22 imports the CommonJS entries of naive-ui and vueuc and cannot
  // detect their named exports; let Vite load their ES module builds instead.
  ssr: { noExternal: ['naive-ui', 'vueuc'] },
})
const { default: TokenList } = await vite.ssrLoadModule('/src/components/tokens/TokenList.vue')
const { default: ActionMenu } = await vite.ssrLoadModule('/src/components/ActionMenu.vue')
// Naive UI's popover styles need a server-side style collector.
const { setup: collectStyles } = await vite.ssrLoadModule('@css-render/vue3-ssr')
after(() => vite.close())

const tokens = [
  {
    id: 1,
    name: 'deploy bot',
    prefix: 'tok_a',
    last4: '0001',
    created: null,
    last_used: null,
    status: 'active',
  },
  {
    id: 2,
    name: 'old laptop',
    prefix: 'tok_b',
    last4: '0002',
    created: null,
    last_used: null,
    status: 'revoked',
  },
]

const text = html => html.replace(/<!--[\s\S]*?-->/g, '').replace(/<[^>]+>/g, '').trim()

/**
 * Render the list server-side. Returns its HTML and, per row, the ⋮ menu a
 * user would open there: what it offers, whether it opens, and a `choose`
 * that picks an item the way the menu reports a click.
 */
async function render(props, slots) {
  const menus = []
  const app = createSSRApp({ render: () => h(TokenList, props, slots) })
  collectStyles(app)
  app.mixin({
    created() {
      if (this.$.type === ActionMenu) menus.push(this.$)
    },
  })
  const html = await renderToString(app)
  const rows = await Promise.all(menus.map(async menu => {
    const { options, disabled } = menu.props
    const items = await Promise.all(options.map(async option => (
      typeof option.label === 'function'
        ? text(await renderToString(createSSRApp({ render: option.label })))
        : String(option.label)
    )))
    const choose = label => {
      const option = options[items.indexOf(label)]
      assert.ok(option, `no menu item ${label}`)
      menu.vnode.props.onSelect(option.key, option)
    }
    return { disabled, items, choose }
  }))
  return { html, rows }
}

function headers(html) {
  const head = html.match(/<thead\b[^>]*>([\s\S]*?)<\/thead>/)[1]
  return [...head.matchAll(/<th\b[^>]*>([\s\S]*?)<\/th>/g)].map(([, cell]) => text(cell))
}

function rowCells(html) {
  const body = html.match(/<tbody\b[^>]*>([\s\S]*?)<\/tbody>/)[1]
  return [...body.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/g)].map(([, row]) => (
    [...row.matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/g)].map(([, cell]) => text(cell))
  ))
}

function recorder() {
  const events = []
  return {
    events,
    listeners: {
      onRevoke: token => events.push(['revoke', token.id]),
      onRowAction: (key, token) => events.push(['rowAction', key, token.id]),
    },
  }
}

test('a list given neither an extra column nor row actions keeps its columns and revoke menu', async () => {
  const { events, listeners } = recorder()
  const { html, rows } = await render({ tokens, ...listeners })

  assert.deepEqual(headers(html), ['Token', 'Name', 'Last used', 'Created', 'Status', ''])
  assert.deepEqual(rowCells(html).map(cells => cells.length), [6, 6])
  assert.deepEqual(rows.map(({ disabled, items }) => ({ disabled, items })), [
    { disabled: false, items: ['Revoke'] },
    { disabled: true, items: [] },
  ])

  rows[0].choose('Revoke')
  assert.deepEqual(events, [['revoke', 1]])
})

test('a read-only list without row actions still has no actions column', async () => {
  const { html, rows } = await render({ tokens, canRevoke: false })

  assert.deepEqual(headers(html), ['Token', 'Name', 'Last used', 'Created', 'Status'])
  assert.deepEqual(rows, [])
})

test('the extra column shows its title and the slot content for each token, before Status', async () => {
  const { html } = await render(
    { tokens, extraColumnTitle: 'Scope' },
    { extraColumn: ({ token }) => h('span', `scope of ${token.name}`) },
  )

  assert.deepEqual(headers(html), ['Token', 'Name', 'Last used', 'Created', 'Scope', 'Status', ''])
  const cells = rowCells(html)
  assert.deepEqual(cells.map(row => row[4]), ['scope of deploy bot', 'scope of old laptop'])
  assert.deepEqual(cells.map(row => row[5]), ['active', 'revoked'])
})

test('row actions join the menu above Revoke and report their key with the token', async () => {
  const { events, listeners } = recorder()
  const { rows } = await render({
    tokens,
    ...listeners,
    rowActions: token => (token.status === 'active' ? [{ key: 'narrow', label: 'Restrict' }] : []),
  })

  assert.deepEqual(rows.map(({ disabled, items }) => ({ disabled, items })), [
    { disabled: false, items: ['Restrict', 'Revoke'] },
    { disabled: true, items: [] },
  ])

  rows[0].choose('Restrict')
  rows[0].choose('Revoke')
  assert.deepEqual(events, [['rowAction', 'narrow', 1], ['revoke', 1]])
})

test('row actions give a read-only list a menu without Revoke', async () => {
  const { events, listeners } = recorder()
  const { html, rows } = await render({
    tokens,
    ...listeners,
    canRevoke: false,
    rowActions: () => [{ key: 'details', label: 'Details' }],
  })

  assert.deepEqual(headers(html), ['Token', 'Name', 'Last used', 'Created', 'Status', ''])
  assert.deepEqual(rows.map(({ disabled, items }) => ({ disabled, items })), [
    { disabled: false, items: ['Details'] },
    { disabled: false, items: ['Details'] },
  ])

  rows[1].choose('Details')
  assert.deepEqual(events, [['rowAction', 'details', 2]])
})

test('an application item keyed revoke is the application’s action, not the kit’s revoke', async () => {
  const { events, listeners } = recorder()
  const { rows } = await render({
    tokens,
    ...listeners,
    rowActions: () => [{ key: 'revoke', label: 'Revoke elsewhere' }],
  })

  rows[0].choose('Revoke elsewhere')
  rows[0].choose('Revoke')
  assert.deepEqual(events, [['rowAction', 'revoke', 1], ['revoke', 1]])
})

test('an expired token offers Delete, which asks for the same removal as Revoke', async () => {
  const { events, listeners } = recorder()
  const expired = { ...tokens[0], id: 3, name: 'old script', status: 'expired' }
  const { rows } = await render({ tokens: [tokens[0], expired, tokens[1]], ...listeners })

  assert.deepEqual(rows.map(({ disabled, items }) => ({ disabled, items })), [
    { disabled: false, items: ['Revoke'] },
    { disabled: false, items: ['Delete'] },
    { disabled: true, items: [] },
  ])

  rows[1].choose('Delete')
  assert.deepEqual(events, [['revoke', 3]])
})

test('a read-only list offers neither Revoke nor Delete', async () => {
  const expired = { ...tokens[0], id: 3, status: 'expired' }
  const { rows } = await render({
    tokens: [tokens[0], expired],
    canRevoke: false,
    rowActions: () => [{ key: 'details', label: 'Details' }],
  })

  assert.deepEqual(rows.map(({ items }) => items), [['Details'], ['Details']])
})

// A token older than 30 days shows its day: YYYY-MM-DD in Auto, as before,
// and the page's date format once one is chosen (ui-kit#129).
test('an old token date follows the page date format', async () => {
  const { useDateTimeFormat } = await vite.ssrLoadModule('/src/composables/useDateTimeFormat.ts')
  const { date } = useDateTimeFormat()
  const old = [{ ...tokens[0], created: '2026-01-05T10:00:00Z', last_used: '2026-02-14T10:00:00Z' }]
  try {
    const auto = text((await render({ tokens: old })).html)
    assert.match(auto, /2026-01-05/)
    assert.match(auto, /2026-02-14/)
    date.value = 'dotted'
    const dotted = text((await render({ tokens: old })).html)
    assert.match(dotted, /05\.01\.2026/)
    assert.match(dotted, /14\.02\.2026/)
    assert.doesNotMatch(dotted, /2026-01-05/)
  } finally {
    date.value = 'auto'
  }
})
