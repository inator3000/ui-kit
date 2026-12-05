/**
 * Every icon an application draws, by what it means: `icons.edit`,
 * `icons.storage`, `<Icon name="warning" />`. The drawings are Lucide's
 * (ISC, lucide.dev; `LICENSE-lucide.txt` beside this file), or the kit's
 * own in its hand where Lucide's does not fit the meaning (`replace`, a
 * swap and not a text's; `battery`, filled to a level), rendered here
 * with Vue from the shapes the `lucide` package publishes, so the built kit
 * still needs nothing but Vue and an application imports no icon package of
 * its own. Add a meaning here, not an import in an application.
 *
 * A glyph has no width or height of its own: like the Ionicons it replaces,
 * it fills the box its context sizes (a nav row's 18px, a button's icon slot)
 * and a layout does not move when the drawing changes.
 */
import { h, type FunctionalComponent, type VNode } from 'vue'
import {
  Activity,
  AlarmClock,
  Archive,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowRightLeft,
  ArrowUp,
  ArrowUpDown,
  Ban,
  Banknote,
  Bean,
  Bell,
  Bike,
  Blocks,
  Bluetooth,
  Book,
  BookOpen,
  Box,
  Briefcase,
  Building2,
  Calendar,
  Camera,
  Car,
  ChartColumn,
  ChartLine,
  ChartNoAxesColumn,
  Check,
  CheckCheck,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Church,
  Circle,
  CircleAlert,
  CircleCheck,
  CircleQuestionMark,
  CircleUser,
  CircleX,
  Clock,
  CloudOff,
  CloudUpload,
  Coffee,
  CookingPot,
  Copy,
  Cpu,
  Download,
  Droplet,
  Dumbbell,
  Earth,
  Ellipsis,
  EllipsisVertical,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  Film,
  Flag,
  Flame,
  FlaskConical,
  Folder,
  FolderOpen,
  Footprints,
  Forward,
  Funnel,
  GalleryVerticalEnd,
  Gauge,
  Gift,
  GitBranch,
  GitMerge,
  Globe,
  Grid3x3,
  GripVertical,
  Hammer,
  Heart,
  HeartOff,
  HeartPulse,
  History,
  House,
  Image,
  Images,
  Import,
  Info,
  KeyRound,
  Laptop,
  Layers,
  LayoutGrid,
  Leaf,
  LibraryBig,
  Link,
  List,
  ListChecks,
  ListTree,
  LocateFixed,
  Lock,
  LockOpen,
  LogOut,
  Magnet,
  Mail,
  Map,
  MapPin,
  Maximize2,
  Menu,
  Mic,
  Milk,
  Minimize2,
  Minus,
  Monitor,
  MonitorSmartphone,
  Moon,
  Network,
  Newspaper,
  NotebookPen,
  NotepadText,
  PackageOpen,
  Paperclip,
  Pause,
  Pencil,
  PersonStanding,
  Pin,
  PinOff,
  Play,
  Plug,
  Plus,
  Power,
  Puzzle,
  Radio,
  Redo2,
  RefreshCw,
  Repeat,
  ScanLine,
  Search,
  Server,
  Settings,
  Settings2,
  Shapes,
  Share,
  ShelvingUnit,
  Shield,
  ShieldCheck,
  ShieldUser,
  Shirt,
  ShoppingBasket,
  SkipForward,
  SlidersHorizontal,
  SlidersVertical,
  Smartphone,
  Square,
  SquareTerminal,
  Star,
  Stethoscope,
  Table,
  Tag,
  Tags,
  Telescope,
  TextCursorInput,
  Thermometer,
  Ticket,
  Trash,
  TrendingUp,
  TriangleExclamationPoint,
  Truck,
  Undo2,
  User,
  UserMinus,
  UserPlus,
  Users,
  Volume2,
  VolumeX,
  Wallet,
  Weight,
  Wrench,
  X,
  Zap,
  ZoomIn,
  ZoomOut,
  type IconNode,
} from 'lucide'

/**
 * Lucide draws in a 24-unit box with a 2-unit stroke; 1.75 is 1.31px at the
 * nav's 18px, the stem of Inter 14/500 beside it (2 reads heavier than the
 * label, 1.5 lighter).
 */
export const ICON_STROKE_WIDTH = 1.75

/** The `<svg>` every glyph is: Lucide's 24-unit box, stroked in the current colour. */
function svg(attrs: Record<string, unknown>, children: VNode[]): VNode {
  return h(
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
    children,
  )
}

// Unfilled on each shape too: a sheet's `svg { fill: currentColor }` (the
// kit's `Icon` has one, for Ionicons) would otherwise reach them.
const outline = (shapes: IconNode): VNode[] => shapes.map(([tag, attributes]) => h(tag, { fill: 'none', ...attributes }))

function glyph(name: string, shapes: IconNode): FunctionalComponent {
  const component: FunctionalComponent = (_props, { attrs }) => svg(attrs, outline(shapes))
  component.displayName = name
  component.inheritAttrs = false
  return component
}

// Filled: each shape painted in the current colour as well as stroked, the
// state "on" of an outline meaning (`hearted` of `heart`, `favourited` of
// `favourite`), so the two read apart at a glance and at 12px.
function filledGlyph(name: string, shapes: IconNode): FunctionalComponent {
  const component: FunctionalComponent = (_props, { attrs }) => svg(attrs, shapes.map(([tag, attributes]) => h(tag, { ...attributes, fill: 'currentColor' })))
  component.displayName = name
  component.inheritAttrs = false
  return component
}

const BATTERY_SHELL: IconNode = [
  ['rect', { x: '2', y: '7', width: '16', height: '10', rx: '2' }],
  ['path', { d: 'M22 11v2' }],
]
/** The charge's widest bar, in the 24-unit box: 1 unit clear of the body's stroke at each end. */
const BATTERY_BAR = 12

/** The charge bar's width for `level`, or 0 for none. */
function batteryFill(level: unknown): number {
  const percent = typeof level === 'string' && level.trim() !== '' ? Number(level) : level
  if (typeof percent !== 'number' || !(percent > 0)) return 0
  return Math.round(Math.max(1.2, (BATTERY_BAR * Math.min(percent, 100)) / 100) * 100) / 100
}

/**
 * A battery, drawn to its charge: `level` (0 to 100, a percentage) fills the
 * body from the left, a sliver at the least above 0, the whole of it at 100
 * and past; at 0, without a level, or with one that is not a number, the
 * body is empty (the shell alone). A flatter body than Lucide's `battery`
 * (16 by 10, its terminal 2 tall), so the charge reads at a status line's
 * 12–16px. The colour is the context's, as every glyph's: an application
 * tones a low one itself (amber, rose). `<Icon name="battery" :level="87" />`
 * or `<icons.battery :level="87" />`.
 */
function batteryGlyph(): FunctionalComponent {
  const component: FunctionalComponent = (_props, context) => {
    const { level, ...attrs } = context.attrs
    const fill = batteryFill(level)
    const shapes = outline(BATTERY_SHELL)
    // The one filled shape: the charge, a solid bar inside the body.
    if (fill) shapes.push(h('rect', { x: '4', y: '9', width: String(fill), height: '6', rx: '0.75', fill: 'currentColor', stroke: 'none' }))
    return svg(attrs, shapes)
  }
  component.displayName = 'battery'
  component.inheritAttrs = false
  return component
}

/**
 * Replace: put another one where this one is (a card on a device's slot, a
 * part in a machine). The kit's own drawing, in Lucide's hand: a card
 * between two opposing arrows, one going out above and one coming in
 * below, so it reads as a swap of that thing and not as `transactions`'
 * ⇄ (no card) or a `refresh` (a closed loop).
 */
const REPLACE: IconNode = [
  // Apart, as Lucide keeps its shapes: each arrowhead's round cap 0.75 clear of the card's stroke.
  ['rect', { x: '5', y: '9', width: '14', height: '6', rx: '1.5' }],
  ['path', { d: 'M5 4.5h13' }],
  ['path', { d: 'm16 2.5 2 2-2 2' }],
  ['path', { d: 'M19 19.5H6' }],
  ['path', { d: 'm8 17.5-2 2 2 2' }],
]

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
const funnel = glyph('funnel', Funnel)
const copy = glyph('copy', Copy)
const clock = glyph('clock', Clock)
const userPlus = glyph('user-plus', UserPlus)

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

  /* Kitchen (cookinator) */
  recipes: glyph('book-open', BookOpen),
  coffee: glyph('coffee', Coffee),
  // What was made and drunk, newest first.
  history: glyph('history', History),

  /* Misc */
  logs: fileText,
  tasks: glyph('list-checks', ListChecks),
  servers: layoutGrid,
  reports: glyph('chart-column', ChartColumn),
  /* Lists of things (thinginator): saved searches and hand-picked ones */
  lists: list,
  // The kinds of things (thinginator's Classes): not a category's tags.
  classes: glyph('shapes', Shapes),
  /* Settings sections (SettingsDialog) */
  account: user,
  // What reaches the account on its devices: push, a daily digest.
  notifications: glyph('bell', Bell),
  workspaces: glyph('layers', Layers),
  tokens: keyRound,
  invites: glyph('ticket', Ticket),
  // Where the account is signed in: its browsers and devices.
  sessions: glyph('monitor-smartphone', MonitorSmartphone),
  // How dates, times and sounds are: an entry of its own beside Settings' gear.
  preferences: glyph('sliders-vertical', SlidersVertical),
  general: glyph('settings-2', Settings2),
  members: people,
  // The instance's accounts, an admin's to manage: not a workspace's members.
  users: glyph('shield-user', ShieldUser),
  registration: userPlus,

  /* 2.67.0: the menus' entries the applications still drew with Ionicons */
  // A map of the places (familyinator's Map): the folded sheet, not a pin.
  map: glyph('map', Map),
  // A collection of photos (familyinator's Photos): two frames, not `photo`'s one.
  photos: glyph('images', Images),
  // What happened when, in order (familyinator's Timeline).
  timeline: clock,
  // A family tree, or any tree of things linked to each other (familyinator's Tree).
  tree: glyph('network', Network),
  // Things held as a stack, drawn from in turn (steaminator's farm Pools).
  pools: glyph('gallery-vertical-end', GalleryVerticalEnd),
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
  /* Send it to another place: an arrow curving on to the right, as a
     mail's Forward, not two arrows that read as a swap. Not `forward`, the
     chevron of a row's way in. */
  move: glyph('forward', Forward),
  duplicate: copy,
  // Put another one in its place: a card swapped out and in (a device's slot).
  replace: glyph('replace', REPLACE),
  filter: funnel,
  options: glyph('sliders-horizontal', SlidersHorizontal),
  more: glyph('ellipsis-vertical', EllipsisVertical),
  // The phone tab bar's More: the row's ⋮ lies on its side.
  moreTabs: glyph('ellipsis', Ellipsis),
  close: glyph('x', X),
  done: glyph('check', Check),
  upload: cloudUpload,
  download: glyph('download', Download),
  drag: glyph('grip-vertical', GripVertical),
  // A column held at a table's left edge as it scrolls (Columns' pin toggle); `unpin` lets it go.
  pin: glyph('pin', Pin),
  unpin: glyph('pin-off', PinOff),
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
  // A view of things nested in each other (a thing's contents under it).
  treeView: glyph('list-tree', ListTree),
  // Take the last step back (a drink marked by mistake).
  undo: glyph('undo-2', Undo2),
  // Take back the step undone (a designer's Redo, beside Undo).
  redo: glyph('redo-2', Redo2),
  // A designer's toggles: snap to the grid and to the other parts, show the
  // grid, zoom in and out.
  snap: glyph('magnet', Magnet),
  grid: glyph('grid-3x3', Grid3x3),
  zoomIn: glyph('zoom-in', ZoomIn),
  zoomOut: glyph('zoom-out', ZoomOut),
  // Start, stop or skip what runs: a drink, a cook's steps.
  start: glyph('play', Play),
  stop: glyph('square', Square),
  skip: glyph('skip-forward', SkipForward),
  // Again, or busy again (turning while a machine rinses).
  refresh: glyph('refresh-cw', RefreshCw),
  // Switch a machine on or off; `power` is a thing's supply, a plug.
  onOff: glyph('power', Power),
  link: glyph('link', Link),
  // A sound that plays, or one turned off (a scanner's beep): a speaker
  // with its waves, or struck through with an x.
  sound: glyph('volume-2', Volume2),
  muted: glyph('volume-x', VolumeX),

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
  // Unlocked, free to move or change (the other side of `lock`).
  unlock: glyph('lock-open', LockOpen),
  // A step's or a plan's alarm.
  timer: glyph('alarm-clock', AlarmClock),
  // An entry of what was done, written afterwards (a cook logged).
  journal: glyph('notebook-pen', NotebookPen),
  // Another version of a record, branched off it (a recipe's variation).
  variation: glyph('git-branch', GitBranch),
  // A list to buy from.
  shopping: glyph('shopping-basket', ShoppingBasket),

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
  // Cooking on heat: a recipe started.
  cook: glyph('flame', Flame),
  phone: glyph('smartphone', Smartphone),

  /* A coffee machine and what it asks for (its alarms) */
  beans: glyph('bean', Bean),
  water: glyph('droplet', Droplet),
  milk: glyph('milk', Milk),
  waterFilter: funnel,
  // A container to empty: the grounds, the drip tray. An open box, not a
  // bin: beside a row's Delete it must not read as one.
  empty: glyph('package-open', PackageOpen),

  /* States */
  success: glyph('circle-check', CircleCheck),
  info: glyph('info', Info),
  warning: glyph('triangle-exclamation-point', TriangleExclamationPoint),
  help: glyph('circle-question-mark', CircleQuestionMark),
  offline: glyph('cloud-off', CloudOff),
  // Not done yet: a to-do row's ring, `success` once it is.
  todo: glyph('circle', Circle),
  // A device's charge: the body filled to `level` (0–100), empty without one.
  battery: batteryGlyph(),

  /* 2.67.0: every meaning the applications still drew with Ionicons (@vicons/ionicons5) */
  /* Actions */
  // Take one off, the other side of `add` (a stepper's −, a count down).
  minus: glyph('minus', Minus),
  // Fold a section shut, the other side of `expand`.
  collapse: glyph('chevron-up', ChevronUp),
  // Fill the screen or the window with it; `minimize` gives the room back.
  maximize: glyph('maximize-2', Maximize2),
  minimize: glyph('minimize-2', Minimize2),
  // Open it elsewhere (another tab, another application).
  external: glyph('external-link', ExternalLink),
  // Hand it to another application (the system's share sheet).
  share: glyph('share', Share),
  // Copy it (to the clipboard, or a copy of a record): `duplicate`'s drawing.
  copy,
  // Make two records one (two people found to be the same).
  merge: glyph('git-merge', GitMerge),
  // Hold what runs, to go on later (`start` goes on).
  pause: glyph('pause', Pause),
  // Do it again on a schedule, or once more (a workout, a task that recurs).
  repeat: glyph('repeat', Repeat),
  // Go to where it, or the user, is on a map.
  locate: glyph('locate-fixed', LocateFixed),
  // Mark all of them done or read.
  doneAll: glyph('check-check', CheckCheck),
  // Back to where the page came from ("← All envelopes"): the other side of `next`. Not `back`, the chevron of the previous photo.
  previous: glyph('arrow-left', ArrowLeft),
  // Add a person (a relative, a member): `registration`'s drawing.
  addPerson: userPlus,
  // Take a person off (out of a family, a list).
  removePerson: glyph('user-minus', UserMinus),
  // Bring records in from a file or another service.
  import: glyph('import', Import),
  // Go live, listen to a stream as it comes (a live feed's start).
  live: glyph('radio', Radio),
  /* Records and their parts */
  // A time of day, how long ago: a clock (`timeline`'s drawing).
  time: clock,
  // A file attached to a record.
  attachment: glyph('paperclip', Paperclip),
  // An open folder: the one shown, or its contents.
  folderOpen: glyph('folder-open', FolderOpen),
  // A value over time, as a line.
  chart: glyph('chart-line', ChartLine),
  // Growing: an investment, a rising value.
  trend: glyph('trending-up', TrendingUp),
  // Bound records on a shelf (a church's books, an archive's volumes).
  records: glyph('library-big', LibraryBig),
  newspaper: glyph('newspaper', Newspaper),
  // Something spoken or recorded (an interview).
  mic: glyph('mic', Mic),
  /* Kinds of things */
  // Loved, close (a spouse, close family), or liked; `hearted` the same, filled.
  heart: glyph('heart', Heart),
  hearted: filledGlyph('heart-filled', Heart),
  // No longer liked, or not close.
  heartOff: glyph('heart-off', HeartOff),
  // `favourite`, filled: one starred, beside the ones that are not.
  favourited: filledGlyph('star-filled', Star),
  // A heart's rate, a pulse measured.
  heartRate: glyph('heart-pulse', HeartPulse),
  // Vital signs, a reading that moves.
  pulse: glyph('activity', Activity),
  // A lab, a lab test or its report.
  lab: glyph('flask-conical', FlaskConical),
  // A medical matter: a condition, a visit.
  medical: glyph('stethoscope', Stethoscope),
  // A weight measured, a body scale.
  weight: glyph('weight', Weight),
  // Strength training, a workout.
  workout: glyph('dumbbell', Dumbbell),
  // Walking or running (a treadmill).
  walk: glyph('footprints', Footprints),
  bluetooth: glyph('bluetooth', Bluetooth),
  // A device's board, any hardware.
  chip: glyph('cpu', Cpu),
  // A meter, a speed or a level read.
  gauge: glyph('gauge', Gauge),
  // Money in hand or in a wallet's balance.
  cash: glyph('banknote', Banknote),
  // A building, a company.
  building: glyph('building-2', Building2),
  // A country, the world.
  earth: glyph('earth', Earth),
  // A church, a parish.
  church: glyph('church', Church),
  // Protection, the military.
  shield: glyph('shield', Shield),
  // Night, sleep, a dark theme.
  night: glyph('moon', Moon),
  // Looking far, exploring.
  telescope: glyph('telescope', Telescope),
  // A console, a command line.
  terminal: glyph('square-terminal', SquareTerminal),
  // A body measured (its dimensions): a person standing (2.69.0, the measurement dialog).
  body: glyph('person-standing', PersonStanding),
  // A temperature taken.
  temperature: glyph('thermometer', Thermometer),
  /* States */
  // Failed, refused: the other side of `success`.
  failed: glyph('circle-x', CircleX),
  // Needs a look (a conflict, a record to check): milder than `warning`'s triangle.
  alert: glyph('circle-alert', CircleAlert),
  // Not allowed, blocked.
  blocked: glyph('ban', Ban),
} as const

export type IconName = keyof typeof icons
