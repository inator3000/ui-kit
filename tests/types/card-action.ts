import { defineComponent, h } from 'vue'
import { CardAction } from '../../src/v2'

// An application's own SVG icon components.
const AddOutline = defineComponent({ name: 'AddOutline', render: () => h('svg', { viewBox: '0 0 512 512' }) })
const CreateOutline = defineComponent({ name: 'CreateOutline', render: () => h('svg', { viewBox: '0 0 512 512' }) })

// thinginator's CardAction calls, unchanged, type-check against the kit's.
const add = h(CardAction, { label: 'Add class', icon: AddOutline, onClick: (event: MouseEvent) => event.button })
const link = h(CardAction, { label: 'All things', icon: AddOutline, to: { path: '/things' } })
const page = h(CardAction, { page: true, label: 'Edit', icon: CreateOutline, disabled: false })

// @ts-expect-error the label is its accessible name, so it is required
const unnamed = h(CardAction, { icon: AddOutline })

void [add, link, page, unnamed]
