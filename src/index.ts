// Layout
export { AppLayout } from './layout'

// Components
export {
  menuItem, menuGroup, menuDivider,
  SELECTION_COLUMN_KEY, selectionColumn,
  type SelectionColumnAction, type SelectionColumnChange, type SelectionColumnOptions,
  VersionFooter, BrandFooter,
  TimeAgo, CopyButton, CredentialBar, CredentialBarItem, CredentialStrip, CredentialStripItem,
  ActionButton, SoftButton, FileDropzone, PageHeader, DashboardHeader, ResponsivePageAction,
  FilterPopover, FilterToolbar, FilterField, FilterDateRange, SearchInput,
  PageShell, PageCard, NotFoundPage, SectionHeader,
  Eyebrow, MetricGrid, MetricCard, EmptyState, ToneChip, EntityAvatar, Sparkline,
  DateGroupHeader, RankedBarRow, InteractiveRow, LoadingState, AutoLoadMore, ToggleField,
  FormField, FormSelect, type FormSelectOption, type FormSelectValue, FormStack, InlineNotice, ModalCard, ModalFooter, SegmentedPicker, TablePagination, type SegmentedPickerOption, type SegmentedPickerValue, AppScaffold,
  ActionMenu, type ActionMenuOption, type ActionMenuTrigger,
  ResponsiveDrawer, type ResponsiveDrawerBodyMode, type ResponsiveDrawerClosePlacement,
  type ResponsiveDrawerHeightPreset, type ResponsiveDrawerPlacement,
  FloatingActionButton, PullToRefresh,
  MeasurementExplorer, MeasurementEventModal,
  type MeasurementDefinition, type MeasurementEventDraft, type MeasurementEvent, type MeasurementGroup,
  type MeasurementGroupMember, type MeasurementRepository, type MeasurementValue,
  type MeasurementDateRange, type MeasurementDateRangePreset, type MeasurementMissingTarget, type MeasurementViewLinkPayload,
  BatchActionBar, BatchRunner, BatchRunnerCore,
  type AccountBatchResult, type BatchActionBarHelper, type BatchRunnerActionOption, type BatchRunnerProgress,
  type BatchRunnerResultPresentation,
  navIcons, resolveNavIcon, type NavIconName,
  InatorLogo,
  AuthCard, AuthLayout, AuthPageTemplate, AuthBackdrop, type AuthBackdropVariant, SignInForm, SignUpForm, FloatingField, PasswordStrengthMeter,
  TokenList, CreateTokenModal, TokenRevealModal, RevokeTokenModal,
  MaskedToken, TokenStatusChip,
  InviteList, GenerateInviteModal, InviteRevealModal, RevokeInviteModal,
  InviteCodeChip, InviteStatusChip,
  type CredentialExpiryPreset,
  type InviteCreatePayload, type InviteListItem, type InviteRevealMeta, type InviteStatus,
  type TokenCreatePayload, type TokenListItem, type TokenRevealMeta, type TokenScopeOption, type TokenStatus,
  SettingsSection, SettingsRow, AccountSettingsCard, TokenSettingsPanel, InviteSettingsPanel, PasswordChangeButton,
  type CredentialSettingsNoticeTone,
  type TokenSettingsLoadResult, type TokenSettingsCreateResult, type TokenSettingsRevokeResult,
  type InviteSettingsLoadResult, type InviteSettingsCreateResult, type InviteSettingsRevokeResult,
} from './components'

export { createInatorTheme, type InatorThemeColors } from './theme'

// Composables
export {
  useTableHeight,
  TABLE_AUTO_LOAD_AHEAD_PX,
  useTableAutoLoad,
  type TableAutoLoad,
  type TableAutoLoadOptions,
  type TableAutoLoadPager,
  PAGE_AUTO_LOAD_AHEAD_PX,
  usePageAutoLoad,
  type PageAutoLoad,
  type PageAutoLoadOptions,
  type PageAutoLoadPager,
  timeAgo,
  useNowTick,
  useMediaQuery,
  usePasswordStrength,
  PASSWORD_CHANGE_PATH,
  usePasswordChange,
  type PasswordChange,
  type PasswordChangeOptions,
  type PasswordChanged,
  type PasswordChangeResult,
  useAsyncAction,
  type AsyncActionHandler,
  type AsyncActionRunner,
  type AsyncActionState,
  useConfirmAction,
  type ConfirmAction,
  type ConfirmActionOptions,
  type ConfirmActionTone,
  useRequestGate,
  type RequestGateOptions,
  type ScopedAbortableRequestGate,
  type ScopedGate,
  type ScopedLatestRequestGate,
  useScopedLoader,
  type ScopedLoader,
  type ScopedLoaderOptions,
  type ScopedLoaderRequest,
  useCursorPager,
  type CountedCursorPage,
  type CursorPage,
  type CursorPager,
  type CursorPagerOptions,
  type CursorPagerPhase,
  type CursorPagerRequestContext,
  type CursorPagerResult,
  type CursorPagerSkipReason,
  useCredentialManager,
  useInviteManager,
  useTokenManager,
  type CredentialManager,
  type CredentialManagerCreated,
  type CredentialManagerMutationResult,
  type CredentialManagerOperation,
  type CredentialManagerOptions,
  type CredentialManagerRequestContext,
  type CredentialManagerResult,
  type CredentialManagerSkipReason,
  type InviteManager,
  type InviteManagerOptions,
  type InviteManagerReveal,
  type TokenManager,
  type TokenManagerOptions,
  type TokenManagerReveal,
  keyboardInset,
  useKeyboardInset,
  type KeyboardInsetViewport,
} from './composables'

export { INATOR_MOBILE_BREAKPOINT } from './constants'

// Directives
export { vFocusLabel } from './directives/focusLabel'

// Shared application runtime helpers
export {
  firstQueryValue,
  safeNextPath,
  createAbortableRequestGate,
  createDurableMutationGate,
  createLatestRequestGate,
  collectCursorItems,
  consumeSse,
  createSseDecoder,
  installInatorRouterLifecycle,
  downloadBlob,
  formatCount,
  formatDuration,
  type DownloadBlobOptions,
  type CountUnit,
  type FormatCountOptions,
  type FormatDurationOptions,
  type QueryValue,
  type SafeNextPathOptions,
  type AbortableRequestGate,
  type AbortableRequestToken,
  type DurableMutationGate,
  type DurableMutationLease,
  type LatestRequestGate,
  type LatestRequestToken,
  type CollectCursorItemsOptions,
  type CursorCollectionPage,
  type ServerSentEvent,
  type SseDecoder,
  type InatorRouterLifecycle,
  type InatorRouterLifecycleOptions,
} from './runtime/index'

// Auth/session helpers
export {
  createAuthSessionController,
  handleAuthExpiry,
  isAuthFailure,
  type AuthExpiryOptions,
  type AuthSessionController,
  type AuthSessionControllerOptions,
  type AuthSessionLoadResult,
} from './auth'

// API/auth client
export * from './api/index'

// Shared domain contracts
export type { EntityId } from './types'

// Styles (bundled into style.css)
import './styles'
