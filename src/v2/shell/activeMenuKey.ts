/**
 * What `activeMenuKey` reads of a menu entry: its key and its children. The
 * v2 nav items (`menuItem`, `menuGroup`) and naive-ui's menu options (the
 * root's) are both this shape.
 */
export interface MenuKeyed {
  key?: unknown
  /** Read when it is an array (of entries of this shape). */
  children?: unknown
}

function routeKeys(options: readonly MenuKeyed[], keys: string[] = []): string[] {
  for (const option of options) {
    if (typeof option.key === 'string' && option.key.startsWith('/')) keys.push(option.key)
    if (Array.isArray(option.children)) routeKeys(option.children as MenuKeyed[], keys)
  }
  return keys
}

/**
 * The menu key for the page at `path`: the longest route key (a key starting
 * with `/`) that is `path` itself or one of its parent paths, segment by
 * segment, so `/lists/7/tasks` selects `/lists/7` over `/lists` and `/`, and
 * `/listsarchive` does not select `/lists`. Keys of submenus count; action
 * keys (`__logout`) never match. `undefined` when nothing matches.
 */
export function activeMenuKey(path: string, ...menus: readonly (readonly MenuKeyed[])[]): string | undefined {
  const pathname = path.split(/[?#]/, 1)[0] || '/'
  let best: string | undefined
  let bestLength = -1
  for (const key of menus.flatMap(options => routeKeys(options))) {
    const base = key.length > 1 && key.endsWith('/') ? key.slice(0, -1) : key
    // '/' is the home page, not every page's parent: a not-found page must
    // not select it.
    const matches = pathname === base || (base !== '/' && pathname.startsWith(`${base}/`))
    if (matches && base.length > bestLength) {
      best = key
      bestLength = base.length
    }
  }
  return best
}
