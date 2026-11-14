/**
 * Canonical icon mapping for navigation entries, the root's `navIcons` with
 * the same names and the same drawings (`navGlyphs.ts`), as components an
 * entry renders.
 *
 * Use these in `App.vue` so the same concept (Accounts, Proxies, …) gets the
 * same icon across all projects. Add new entries here, not in app code.
 *
 * The map is also consulted by `menuItem(label, key)` when no explicit icon
 * is passed — it looks up by the key's last path segment, then by lowercased
 * label.
 */
import {
  AddOutline,
  AppsOutline,
  BarChartOutline,
  BriefcaseOutline,
  CalendarOutline,
  CloudUploadOutline,
  CubeOutline,
  DocumentTextOutline,
  FilmOutline,
  FlashOutline,
  FolderOutline,
  GlobeOutline,
  GridOutline,
  HomeOutline,
  KeyOutline,
  LayersOutline,
  ListOutline,
  LogOutOutline,
  MailOutline,
  PeopleOutline,
  PersonOutline,
  PricetagsOutline,
  SearchOutline,
  ServerOutline,
  SettingsOutline,
  StatsChartOutline,
  SwapHorizontalOutline,
  WalletOutline,
} from './navGlyphs'

export const navIcons = {
  /* Generic */
  dashboard: HomeOutline,
  home: HomeOutline,
  settings: SettingsOutline,
  stats: StatsChartOutline,
  logout: LogOutOutline,
  search: SearchOutline,
  add: AddOutline,
  profile: PersonOutline,
  newWorkspace: AddOutline,

  /* Mail / accounts ops (mailinator) */
  accounts: PeopleOutline,
  providers: ServerOutline,
  proxies: CloudUploadOutline,
  services: AppsOutline,
  domains: GlobeOutline,
  mail: MailOutline,
  secrets: KeyOutline,

  /* Money / budget (moneyinator) */
  envelopes: WalletOutline,
  wallets: WalletOutline,
  transactions: SwapHorizontalOutline,
  categories: PricetagsOutline,
  buckets: FolderOutline,
  projects: BriefcaseOutline,
  year: CalendarOutline,
  people: PeopleOutline,

  /* Movie (movieinator) */
  library: FilmOutline,
  movies: FilmOutline,
  watchlist: ListOutline,
  reviews: DocumentTextOutline,

  /* Trading / inventory (steaminator) */
  inventory: CubeOutline,
  trades: SwapHorizontalOutline,
  pipeline: FlashOutline,
  farm: LayersOutline,

  /* Misc */
  logs: DocumentTextOutline,
  tasks: ListOutline,
  servers: GridOutline,
  reports: BarChartOutline,
  /* Lists of things (thinginator): saved searches and hand-picked ones */
  lists: ListOutline,
  /* Settings sections (SettingsDialog) */
  account: PersonOutline,
  workspaces: LayersOutline,
  tokens: KeyOutline,
  invites: MailOutline,
  preferences: SettingsOutline,
} as const

export type NavIconName = keyof typeof navIcons

/** Best-effort icon lookup: by key tail, then by label, then null. */
export function resolveNavIcon(label: string, key: string) {
  const fromKey = key.replace(/^\/+|\/+$/g, '').split('/').pop() || ''
  const candidates = [fromKey.toLowerCase(), label.toLowerCase().trim()]
  for (const c of candidates) {
    if (c && c in navIcons) return navIcons[c as NavIconName]
  }
  return null
}
