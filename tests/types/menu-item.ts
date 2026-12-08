import { computed, ref } from 'vue'
import { menuItem, type MenuBadge } from '../../src/v2'

// Every app's existing menuItem calls, unchanged, type-check against the kit's.
const plain = [menuItem('Dashboard', '/'), menuItem('Custom', '/x', null), menuItem('Sign out', '__logout')]

// A badge follows a ref, a computed or a getter; a plain string is fixed.
const progress = ref<string | null>('45%')
const fromRef = menuItem('Coffee', '/coffee', undefined, { badge: progress })
const fromComputed = menuItem('Coffee', '/coffee', undefined, { badge: computed(() => progress.value) })
const fromGetter = menuItem('Coffee', '/coffee', undefined, { badge: () => progress.value ?? undefined })
const fixed: MenuBadge = 'new'

// @ts-expect-error a badge is text the app formats (`45%`), not a number
const numeric = menuItem('Coffee', '/coffee', undefined, { badge: 45 })

void [plain, fromRef, fromComputed, fromGetter, fixed, numeric]
