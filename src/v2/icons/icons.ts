/**
 * Every icon an application draws, by what it means: `icons.edit`,
 * `icons.storage`, `<Icon name="warning" />`. The drawings are Lucide's
 * (ISC, lucide.dev; `LICENSE-lucide.txt` beside this file), rendered here
 * with Vue from the shapes the `lucide` package publishes, so the built kit
 * still needs nothing but Vue and an application imports no icon package of
 * its own. Add a meaning here, not an import in an application.
 *
 * A glyph has no width or height of its own: like the Ionicons it replaces,
 * it fills the box its context sizes (a nav row's 18px, a button's icon slot)
 * and a layout does not move when the drawing changes.
 */
import { h, type FunctionalComponent } from 'vue'
import {
  Archive,
  ArrowDown,
  ArrowRight,
  ArrowRightLeft,
  ArrowUp,
  ArrowUpDown,
  Bell,
  Bike,
  Blocks,
  Book,
  Box,
  Briefcase,
  Calendar,
  Camera,
  Car,
  ChartColumn,
  ChartNoAxesColumn,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleCheck,
  CircleQuestionMark,
  CircleUser,
  CloudUpload,
  CookingPot,
  Copy,
  Download,
  Ellipsis,
  EllipsisVertical,
  Eye,
  EyeOff,
  FileText,
  Film,
  Flag,
  Folder,
  FolderInput,
  Funnel,
  Gift,
  Globe,
  GripVertical,
  Hammer,
  House,
  Image,
  Info,
  KeyRound,
  Laptop,
  Layers,
  LayoutGrid,
  Leaf,
  List,
  ListChecks,
  Lock,
  LogOut,
  Mail,
  MapPin,
  Menu,
  Monitor,
  NotepadText,
  Pencil,
  Plug,
  Plus,
  Puzzle,
  ScanLine,
  Search,
  Server,
  Settings,
  Settings2,
  ShelvingUnit,
  ShieldUser,
  ShieldCheck,
  Shirt,
  SlidersHorizontal,
  Table,
  Star,
  Tag,
  Tags,
  TextCursorInput,
  Ticket,
  Trash,
  TriangleExclamationPoint,
  Truck,
  User,
  UserPlus,
  Users,
  Wallet,
  Wrench,
  X,
  Zap,
  type IconNode,
} from 'lucide'

/**
 * Lucide draws in a 24-unit box with a 2-unit stroke; 1.75 is 1.31px at the
 * nav's 18px, the stem of Inter 14/500 beside it (2 reads heavier than the
 * label, 1.5 lighter).
 */
export const ICON_STROKE_WIDTH = 1.75

function glyph(name: string, shapes: IconNode): FunctionalComponent {
  const component: FunctionalComponent = (_props, { attrs }) => h(
    'svg',
    {
      xmlns: 'http://www.w3.org/2000/svg',
      viewBox: '0 0 24 24',
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': ICON_STROKE_WIDTH,
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
      // Decorative unless named: the label beside it, or the button's own
      // name, says what it is.
      ...(attrs['aria-label'] || attrs['aria-labelledby'] ? { role: 'img' } : { 'aria-hidden': 'true' }),
      ...attrs,
    },
    // Unfilled on each shape too: a sheet's `svg { fill: currentColor }` (the
    // kit's `Icon` has one, for Ionicons) would otherwise reach them.
    shapes.map(([tag, attributes]) => h(tag, { fill: 'none', ...attributes })),
  )
  component.displayName = name
  component.inheritAttrs = false
  return component
}

const house = glyph('house', House)
const plus = glyph('plus', Plus)
const settings = glyph('settings', Settings)
const user = glyph('user', User)
const people = glyph('users', Users)
const keyRound = glyph('key-round', KeyRound)
const wallet = glyph('wallet', Wallet)
const arrowRightLeft = glyph('arrow-right-left', ArrowRightLeft)
const film = glyph('film', Film)
const list = glyph('list', List)
const layoutGrid = glyph('layout-grid', LayoutGrid)
const fileText = glyph('file-text', FileText)
const calendar = glyph('calendar', Calendar)
const folder = glyph('folder', Folder)
const eye = glyph('eye', Eye)
const star = glyph('star', Star)
const globe = glyph('globe', Globe)
const archive = glyph('archive', Archive)
const cloudUpload = glyph('cloud-upload', CloudUpload)
const chevronDown = glyph('chevron-down', ChevronDown)

/**
 * The entries a navigation menu draws from (`menuItem`, `resolveNavIcon`):
 * no two of them look alike unless they name one concept
 * (`navIconSynonyms`), so no two items of one menu do.
 */
export const navIcons = {
  /* Generic */
  dashboard: house,
  home: house,
  // A spot on a map (familyinator's Places).
  places: glyph('map-pin', MapPin),
  // The rooms, shelves and boxes things are kept in (thinginator's Places).
  storage: glyph('shelving-unit', ShelvingUnit),
  settings,
  stats: glyph('chart-no-axes-column', ChartNoAxesColumn),
  logout: glyph('log-out', LogOut),
  search: glyph('search', Search),
  add: plus,
  profile: user,
  newWorkspace: plus,

  /* Mail / accounts ops (mailinator) */
  accounts: glyph('circle-user', CircleUser),
  providers: glyph('server', Server),
  proxies: cloudUpload,
  services: glyph('blocks', Blocks),
  domains: globe,
  mail: glyph('mail', Mail),
  secrets: keyRound,

  /* Money / budget (moneyinator) */
  envelopes: wallet,
  wallets: wallet,
  transactions: arrowRightLeft,
  categories: glyph('tags', Tags),
  buckets: folder,
  projects: glyph('briefcase', Briefcase),
  year: calendar,
  people,

  /* Movie (movieinator) */
  library: film,
  movies: film,
  watchlist: eye,
  reviews: star,

  /* Trading / inventory (steaminator); thinginator's Things */
  inventory: glyph('box', Box),
  trades: arrowRightLeft,
  pipeline: glyph('zap', Zap),
  farm: glyph('leaf', Leaf),

  /* Records (familyinator's Sources) */
  sources: archive,

  /* Misc */
  logs: fileText,
  tasks: glyph('list-checks', ListChecks),
  servers: layoutGrid,
  reports: glyph('chart-column', ChartColumn),
  /* Lists of things (thinginator): saved searches and hand-picked ones */
  lists: list,
  /* Settings sections (SettingsDialog) */
  account: user,
  // What reaches the account on its devices: push, a daily digest.
  notifications: glyph('bell', Bell),
  workspaces: glyph('layers', Layers),
  tokens: keyRound,
  invites: glyph('ticket', Ticket),
  preferences: settings,
  general: glyph('settings-2', Settings2),
  members: people,
  // The instance's accounts, an admin's to manage: not a workspace's members.
  users: glyph('shield-user', ShieldUser),
  registration: glyph('user-plus', UserPlus),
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
  ['settings', 'preferences'],
  ['profile', 'account'],
  ['secrets', 'tokens'],
  ['people', 'members'],
]

/**
 * Everything else an application draws: actions on buttons and rows, the
 * state of a thing, the parts of a record. An action may share a drawing
 * with a menu entry (`upload` and `proxies`); it never stands in a menu.
 */
export const icons = {
  ...navIcons,

  /* Actions */
  edit: glyph('pencil', Pencil),
  /* A page's fields open for typing in place: an Edit-mode switch's glyph,
     drawn unlike the pencil of the Edit action beside it. */
  editMode: glyph('text-cursor-input', TextCursorInput),
  delete: glyph('trash', Trash),
  /* Into another place: a folder with an arrow going in, not two arrows
     that read as a swap. */
  move: glyph('folder-input', FolderInput),
  duplicate: glyph('copy', Copy),
  filter: glyph('funnel', Funnel),
  options: glyph('sliders-horizontal', SlidersHorizontal),
  more: glyph('ellipsis-vertical', EllipsisVertical),
  // The phone tab bar's More: the row's ⋮ lies on its side.
  moreTabs: glyph('ellipsis', Ellipsis),
  close: glyph('x', X),
  done: glyph('check', Check),
  upload: cloudUpload,
  download: glyph('download', Download),
  drag: glyph('grip-vertical', GripVertical),
  // Upward and downward: sort ascending or descending, move a row up or
  // down, go up to the parent place.
  up: glyph('arrow-up', ArrowUp),
  down: glyph('arrow-down', ArrowDown),
  // A sort as such, before its field (SortChip).
  sort: glyph('arrow-up-down', ArrowUpDown),
  // Go on to more of it ("All things →").
  next: glyph('arrow-right', ArrowRight),
  // A row's way in, a crumb's separator, the next photo; `back` the previous.
  forward: glyph('chevron-right', ChevronRight),
  back: glyph('chevron-left', ChevronLeft),
  expand: chevronDown,
  show: eye,
  hide: glyph('eye-off', EyeOff),
  scan: glyph('scan-line', ScanLine),
  menu: glyph('menu', Menu),
  rowsView: list,
  cardsView: layoutGrid,
  tableView: glyph('table', Table),

  /* Records and their parts */
  camera: glyph('camera', Camera),
  photo: glyph('image', Image),
  document: fileText,
  note: glyph('notepad-text', NotepadText),
  tag: glyph('tag', Tag),
  date: calendar,
  price: wallet,
  maintenance: glyph('wrench', Wrench),
  warranty: glyph('shield-check', ShieldCheck),
  part: glyph('puzzle', Puzzle),
  folder,
  archive,
  language: globe,
  token: keyRound,
  // Starred, chosen: a favourite, a thing's cover photo.
  favourite: star,
  flag: glyph('flag', Flag),
  lock: glyph('lock', Lock),

  /* Kinds of things (a dashboard card's, a category's own icon) */
  car: glyph('car', Car),
  bike: glyph('bike', Bike),
  tools: glyph('hammer', Hammer),
  power: glyph('plug', Plug),
  laptop: glyph('laptop', Laptop),
  monitor: glyph('monitor', Monitor),
  book: glyph('book', Book),
  clothes: glyph('shirt', Shirt),
  gift: glyph('gift', Gift),
  kitchen: glyph('cooking-pot', CookingPot),
  shipping: glyph('truck', Truck),

  /* States */
  success: glyph('circle-check', CircleCheck),
  info: glyph('info', Info),
  warning: glyph('triangle-exclamation-point', TriangleExclamationPoint),
  help: glyph('circle-question-mark', CircleQuestionMark),
} as const

export type IconName = keyof typeof icons
