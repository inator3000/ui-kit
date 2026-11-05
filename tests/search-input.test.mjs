import assert from './support/assert.mjs'
import test, { after, afterEach } from 'node:test'
import { closeDom, loadModule, mount, settle } from './support/dom.mjs'

// After the harness: Vue must see its document when it is first evaluated.
const { h } = await import('vue')

const { default: SearchInput } = await loadModule('/src/components/SearchInput.vue')
after(closeDom)

let mounted
afterEach(async () => {
  mounted?.unmount()
  mounted = undefined
  await settle()
})

/** The element a keyboard or screen reader lands on: the text field itself. */
function textField() {
  const fields = document.querySelectorAll('input')
  assert.equal(fields.length, 1)
  return fields[0]
}

test('SearchInput names its text field with ariaLabel', async () => {
  mounted = mount(SearchInput, { ariaLabel: 'Movie or TV title' })
  await settle()

  assert.equal(textField().getAttribute('aria-label'), 'Movie or TV title')
})

test('SearchInput names its text field "Search" by default', async () => {
  mounted = mount(SearchInput)
  await settle()

  assert.equal(textField().getAttribute('aria-label'), 'Search')
})

test('SearchInput keeps the input-props an application passes and still names the field', async () => {
  mounted = mount({
    render: () => h(SearchInput, {
      ariaLabel: 'Filter subdomains',
      'input-props': { autocomplete: 'off', name: 'q' },
    }),
  })
  await settle()

  const field = textField()
  assert.equal(field.getAttribute('aria-label'), 'Filter subdomains')
  assert.equal(field.getAttribute('autocomplete'), 'off')
  assert.equal(field.getAttribute('name'), 'q')
})
