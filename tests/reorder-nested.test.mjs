import assert from './support/assert.mjs'
import test, { after, afterEach } from 'node:test'
import { closeDom, loadModule, settle } from './support/dom.mjs'

// A list put in order with useReorder whose container also holds another
// one (thinginator's list page: a table of rows, with its ColumnPicker's
// shown columns in the bar above them) is told only of its own items: a
// move of a row said "position 3 of 9" for four rows and five columns.
const { ColumnPicker, useReorder } = await loadModule('/dist/v2.js')
const { h, ref, createApp, defineComponent } = await import('vue')
after(closeDom)

let unmount
afterEach(async () => {
  unmount?.()
  unmount = undefined
  await settle()
})

const options = ['name', 'class', 'place', 'status', 'qty'].map(key => ({ key, label: key }))

test('a list holding a ColumnPicker counts and moves its own items only', async () => {
  const moves = []
  let reorder
  const Outer = defineComponent({
    setup() {
      const box = ref(null)
      const rows = ref(['Lens', 'Amp', 'Tripod', 'Bag'])
      const keys = ref(options.map(option => option.key))
      reorder = useReorder({
        container: box,
        onMove: (from, to) => {
          moves.push([from, to])
          const next = [...rows.value]
          next.splice(to, 0, ...next.splice(from, 1))
          rows.value = next
        },
        label: index => rows.value[index],
      })
      return () => h('div', { ref: box }, [
        h(ColumnPicker, { modelValue: keys.value, options, 'onUpdate:modelValue': (next) => { keys.value = next } }),
        ...rows.value.map((name, index) => h('p', { key: name, ...reorder.item(index) }, name)),
      ])
    },
  })
  const root = document.createElement('div')
  document.body.append(root)
  const app = createApp(Outer)
  app.mount(root)
  unmount = () => { app.unmount(); root.remove() }
  await settle()
  assert.equal(document.querySelectorAll('.ik-column-picker__row').length, 5, 'the picker\'s rows are in the list\'s container')

  reorder.move(1, 2)
  await new Promise(resolve => setTimeout(resolve, 60))
  assert.deepEqual(moves, [[1, 2]])
  assert.equal(document.querySelector('.ik-reorder-status')?.textContent, 'Amp moved to position 3 of 4')
  // The last of its own four takes a move to the end; a fifth place is none of its.
  reorder.move(2, 4)
  await new Promise(resolve => setTimeout(resolve, 60))
  assert.deepEqual(moves, [[1, 2]], 'no fifth place to move to')
})
