/**
 * Canonical icon mapping for navigation entries: the menu part of `icons`
 * (`../icons/icons.ts`), Lucide drawings an entry renders.
 *
 * Use these in `App.vue` so the same concept (Accounts, Proxies, …) gets the
 * same icon across all projects. Add new entries there, not in app code.
 *
 * The map is also consulted by `menuItem(label, key)` when no explicit icon
 * is passed — it looks up by the key's last path segment, then by lowercased
 * label.
 */
import { navIcons, type NavIconName } from '../icons/icons'

export { navIcons, navIconSynonyms, type NavIconName } from '../icons/icons'

/** Best-effort icon lookup: by key tail, then by label, then null. */
export function resolveNavIcon(label: string, key: string) {
  const fromKey = key.replace(/^\/+|\/+$/g, '').split('/').pop() || ''
  const candidates = [fromKey.toLowerCase(), label.toLowerCase().trim()]
  for (const c of candidates) {
    if (c && c in navIcons) return navIcons[c as NavIconName]
  }
  return null
}
