// 2.65.0: the designer's control icons are icon names.
import { h } from 'vue'
import { Icon, type IconName } from '../../src/v2'

const names: IconName[] = ['redo', 'snap', 'grid', 'zoomIn', 'zoomOut', 'unlock']
const nodes = names.map(name => h(Icon, { name }))
// @ts-expect-error not a meaning the kit has
const wrong: IconName = 'redo-2'
void [nodes, wrong]
