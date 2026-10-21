// Glass surfaces over a striped "canvas", for glass-layout.test.mjs: one set
// with the kit's defaults, one in a container that sets its own mix and
// filter (familyinator's tree page), one whose mix is so high that a hover
// would pass 100 %. Each set has a surface, a glass button and a pair of
// glass controls, the second pressed. `--color-brand` is set on the document
// element, as AppScaffold does from the theme.
document.documentElement.style.setProperty('--color-brand', '#ff7a1a')

const el = (tag, attributes = {}, children = []) => {
  const node = document.createElement(tag)
  for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value)
  node.append(...children)
  return node
}

const set = (id, style = '') => el('section', { id, style: `position:relative;padding:16px;display:flex;gap:8px;${style}` }, [
  el('div', { class: 'inator-glass', 'data-part': 'surface', style: 'padding:12px' }, ['Panel']),
  el('button', { type: 'button', class: 'inator-glass', 'data-part': 'button', style: 'height:36px;padding:0 10px' }, ['View']),
  el('button', { type: 'button', class: 'inator-glass-control', 'data-part': 'control', 'aria-pressed': 'false' }, ['Off']),
  el('button', { type: 'button', class: 'inator-glass-control', 'data-part': 'pressed', 'aria-pressed': 'true' }, ['On']),
])

document.querySelector('#app').append(el('main', {
  style: 'min-height:100vh;background:repeating-linear-gradient(45deg,#ff7a1a 0 12px,#18181c 12px 24px)',
}, [
  set('defaults'),
  set('scoped', '--inator-glass-mix:55%;--inator-glass-filter:blur(20px) saturate(160%)'),
  set('dense', '--inator-glass-mix:98%'),
  // Each token resolved on its own, to compare a surface's state against.
  el('div', { id: 'tokens' }, [
    el('i', { 'data-token': 'border', style: 'border:1px solid var(--inator-glass-border)' }),
    el('i', { 'data-token': 'border-strong', style: 'border:1px solid var(--inator-glass-border-strong)' }),
    el('i', { 'data-token': 'control', style: 'background:var(--inator-glass-control-background)' }),
    el('i', { 'data-token': 'control-pressed', style: 'background:var(--inator-glass-control-background-pressed)' }),
  ]),
]))
