/**
 * Canonical icon mapping for navigation entries.
 *
 * Use these from `App.vue` so the same concept (Accounts, Proxies, …) gets
 * the same icon across all projects. Add new entries here, not in app code.
 *
 * The map is also consulted by `menuItem(label, key)` when no explicit icon
 * is passed — it looks up by the key's last path segment, then by lowercased
 * label.
 */
import {
  AddOutline,
  AlbumsOutline,
  AppsOutline,
  ArchiveOutline,
  BarChartOutline,
  BriefcaseOutline,
  CalendarOutline,
  CloudUploadOutline,
  CubeOutline,
  DocumentTextOutline,
  EyeOutline,
  FilmOutline,
  FlashOutline,
  FolderOutline,
  GlobeOutline,
  GridOutline,
  HomeOutline,
  KeyOutline,
  LayersOutline,
  LeafOutline,
  ListOutline,
  LocationOutline,
  LogOutOutline,
  MailOutline,
  PeopleOutline,
  PersonCircleOutline,
  PersonOutline,
  PricetagsOutline,
  SearchOutline,
  ServerOutline,
  SettingsOutline,
  StarOutline,
  StatsChartOutline,
  SwapHorizontalOutline,
  WalletOutline,
} from '@vicons/ionicons5'

export const navIcons = {
  /* Generic */
  dashboard: HomeOutline,
  home: HomeOutline,
  places: LocationOutline,
  // Storage: the rooms and boxes things are kept in, not a spot on a map.
  // thinginator draws its Places from v2, where this is Lucide's shelving unit.
  storage: ArchiveOutline,
  settings: SettingsOutline,
  stats: StatsChartOutline,
  logout: LogOutOutline,
  search: SearchOutline,
  add: AddOutline,
  profile: PersonOutline,
  workspaces: LayersOutline,
  newWorkspace: AddOutline,

  /* Mail / accounts ops (mailinator) */
  accounts: PersonCircleOutline,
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
  watchlist: EyeOutline,
  reviews: StarOutline,

  /* Trading / inventory (steaminator) */
  inventory: CubeOutline,
  trades: SwapHorizontalOutline,
  pipeline: FlashOutline,
  farm: LeafOutline,

  /* Misc */
  logs: DocumentTextOutline,
  tasks: ListOutline,
  servers: GridOutline,
  reports: BarChartOutline,
  /* Lists of things (thinginator): saved searches and hand-picked ones */
  lists: AlbumsOutline,
} as const

export type NavIconName = keyof typeof navIcons

/**
 * The entries that are one concept under two names, and so share a drawing.
 * Any other two entries draw differently, so no two items of one menu look
 * alike; a new name for a concept already here joins its group.
 */
export const navIconSynonyms: readonly (readonly NavIconName[])[] = [
  ['dashboard', 'home'],
  ['add', 'newWorkspace'],
  ['envelopes', 'wallets'],
  ['library', 'movies'],
  ['trades', 'transactions'],
]

/** Best-effort icon lookup: by key tail, then by label, then null. */
export function resolveNavIcon(label: string, key: string) {
  const fromKey = key.replace(/^\/+|\/+$/g, '').split('/').pop() || ''
  const candidates = [fromKey.toLowerCase(), label.toLowerCase().trim()]
  for (const c of candidates) {
    if (c && c in navIcons) return navIcons[c as NavIconName]
  }
  return null
}
