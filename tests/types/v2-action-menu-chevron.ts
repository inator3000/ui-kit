// 2.62.0: `chevron` on a labelled v2 ActionMenu.
import { h } from 'vue'
import { ActionMenu } from '../../src/v2'

const node = h(ActionMenu, { options: [{ key: 'a', label: 'A' }], label: 'Session 12', chevron: true, size: 'small' })
// @ts-expect-error a boolean
const wrong = h(ActionMenu, { options: [], label: 'x', chevron: 'yes' })
void [node, wrong]
