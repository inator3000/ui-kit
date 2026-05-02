/**
 * Canonical icon mapping for navigation entries.
 *
 * Use these from `App.vue` so the same concept (Accounts, Proxies, …) gets
 * the same icon across all projects. Add new entries here, not in app code.
 */
import {
  AppsOutline,
  CloudUploadOutline,
  CubeOutline,
  DocumentTextOutline,
  FlashOutline,
  GlobeOutline,
  GridOutline,
  HomeOutline,
  KeyOutline,
  ListOutline,
  MailOutline,
  PeopleOutline,
  ServerOutline,
  SettingsOutline,
  StatsChartOutline,
  SwapHorizontalOutline,
} from '@vicons/ionicons5'

export const navIcons = {
  accounts: PeopleOutline,
  providers: ServerOutline,
  proxies: CloudUploadOutline,
  services: AppsOutline,
  domains: GlobeOutline,
  dashboard: HomeOutline,
  inventory: CubeOutline,
  logs: DocumentTextOutline,
  pipeline: FlashOutline,
  trades: SwapHorizontalOutline,
  settings: SettingsOutline,
  tasks: ListOutline,
  servers: GridOutline,
  stats: StatsChartOutline,
  mail: MailOutline,
  secrets: KeyOutline,
} as const

export type NavIconName = keyof typeof navIcons
