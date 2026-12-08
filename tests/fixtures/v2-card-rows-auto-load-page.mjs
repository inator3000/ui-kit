// Cards of rows for v2-card-rows-auto-load-browser.test.mjs: rows alone;
// rows with an `AutoLoadMore` after them that has nothing to show (the last
// page is in, as on thinginator's Inside card); the same with a second list
// after it; and rows over one that shows its error.
import { createApp, h } from 'vue'
import { brandCssVars } from '../support/brand.mjs'
import { AutoLoadMore, Card, CardHeader, CardRows, Row } from '../../dist/v2.js'

const theme = brandCssVars({ primary: '#ff7a1a', primaryHover: '#ff9a4d', primaryPressed: '#e85d04' })
const pager = (over = {}) => ({ hasMore: false, canAppend: false, loadingMore: false, loadMoreError: null, append: () => {}, ...over })
const rows = id => h(CardRows, { id: `${id}-rows` }, () => ['one', 'two'].map(name => h(Row, { id: `${id}-${name}` }, () => name)))
const card = (id, after = []) => h(Card, { id }, () => [h(CardHeader, { title: 'Inside' }), rows(id), ...after])

createApp({
  render: () => h('div', { style: { ...theme, padding: '16px', display: 'grid', gap: '14px', width: '420px' } }, [
    card('plain'),
    card('idle', [h(AutoLoadMore, { pager: pager() })]),
    card('then', [h(AutoLoadMore, { pager: pager() }), h(CardRows, { id: 'then-more' }, () => h(Row, { id: 'then-add' }, () => 'Add inside'))]),
    card('failed', [h(AutoLoadMore, { pager: pager({ hasMore: true, loadMoreError: 'The next page could not be loaded' }) })]),
  ]),
}).mount('#app')
