import { h } from 'vue'
import { Icon, icons, menuItem, navIcons, type IconName } from '../../src/v2'

// An application names an icon by its meaning; a misspelt one fails to type-check.
const named = h(Icon, { name: 'edit' })
const glyph = h(icons.storage)
const inMenu = menuItem('Places', '/places', navIcons.storage)
const meaning: IconName = 'warning'

// @ts-expect-error no icon is called that: add the meaning to the kit's `icons`
const unknown = h(Icon, { name: 'pencil' })
// @ts-expect-error an action is not a menu entry
const action = navIcons.edit

void [named, glyph, inMenu, meaning, unknown, action]
