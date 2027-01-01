// The kit's clean layer: components that own their geometry and depend on
// nothing in the legacy root (`src/index.ts`). The root may use these; these
// never use the root (tests/v2-boundary.test.mjs holds the line). Their CSS
// classes are `ik-*`, their tokens `--ik-*` (declared by the component that
// owns them, so they travel with it); the colour tokens (`--color-*`) are the
// kit's shared ones. See docs/v2.md for what has moved and what has not.
export { default as Card } from './components/Card.vue'
export { default as CardHeader } from './components/CardHeader.vue'
export { default as CardContent } from './components/CardContent.vue'
export { default as CardRows } from './components/CardRows.vue'
export { default as CardEmpty } from './components/CardEmpty.vue'
export { default as DateGroupHeader } from './components/DateGroupHeader.vue'
export { default as SectionHeader } from './components/SectionHeader.vue'
export { default as CardAction } from './components/CardAction.vue'
export { default as Row } from './components/Row.vue'
export { default as RowTile } from './components/RowTile.vue'
export { default as Modal } from './components/Modal.vue'
export { default as ModalFooter } from './components/ModalFooter.vue'
export { default as FloatingPanel } from './components/FloatingPanel.vue'
export type { FloatingPanelPhone, FloatingPanelPosition, FloatingPanelSize } from './components/floatingPanel'
export { default as ConfirmDialog } from './components/ConfirmDialog.vue'
export { default as ConfirmHost } from './components/ConfirmHost.vue'
export { useConfirmAction } from './confirm'
export type { ConfirmAction, ConfirmActionOptions, ConfirmActionTone } from './confirm'
export { revealElement } from './reveal'
export { DEFAULT_DISCARD_PROMPT, useDiscardGuard } from './composables/useDiscardGuard'
export type { DiscardGuard, DiscardGuardOptions, DiscardPrompt } from './composables/useDiscardGuard'
export { default as Button } from './components/Button.vue'
export { default as Field } from './components/Field.vue'
export { default as FormStack } from './components/FormStack.vue'
export { default as FormGrid } from './components/FormGrid.vue'
export { default as TextInput } from './components/TextInput.vue'
export { default as TextArea } from './components/TextArea.vue'
export { default as NumberInput } from './components/NumberInput.vue'
export { default as DateInput } from './components/DateInput.vue'
export { default as Select } from './components/Select.vue'
export type { SelectOption } from './components/select'
export { default as Toggle } from './components/Toggle.vue'
export { default as ToggleField } from './components/ToggleField.vue'
export { default as Checkbox } from './components/Checkbox.vue'
export { default as RadioGroup } from './components/RadioGroup.vue'
export { default as Radio } from './components/Radio.vue'
export { default as SegmentedPicker } from './components/SegmentedPicker.vue'
export { default as SortChip } from './components/SortChip.vue'
export { default as QuickChips } from './components/QuickChips.vue'
export type { QuickChipOption } from './components/quickChips'
export { default as ScrollRow } from './components/ScrollRow.vue'
export { default as SortDirectionButton } from './components/SortDirectionButton.vue'
export { default as SelectionBar } from './components/SelectionBar.vue'
export type { SegmentOption } from './components/segmentedPicker'
export { default as PageTabs } from './components/PageTabs.vue'
export type { PageTab } from './components/pageTabs'
export { default as TextTabs } from './components/TextTabs.vue'
export type { TextTab } from './components/textTabs'
export { parseNumber } from './number'
export { default as FormSection } from './components/FormSection.vue'
export { default as SearchInput } from './components/SearchInput.vue'
export { default as GlobalSearch } from './components/GlobalSearch.vue'
export {
  GlobalSearchRateLimited,
  createApiSearchSource,
  highlightParts,
  isAppPath,
  navSearchSource,
  parseScope,
  recentSearches,
  searchShortcut,
  titleScore,
  type ApiSearchSourceOptions,
  type GlobalSearchContext,
  type GlobalSearchGroup,
  type GlobalSearchHintContext,
  type GlobalSearchHints,
  type GlobalSearchHit,
  type GlobalSearchScope,
  type GlobalSearchSource,
  type GlobalSearchSuggestion,
  type GlobalSearchToken,
  type NavSearchSourceOptions,
} from './globalSearch'
export { default as FilterToolbar } from './components/FilterToolbar.vue'
export { default as FilterButton } from './components/FilterButton.vue'
export { default as Slider } from './components/Slider.vue'
export { default as ColorInput } from './components/ColorInput.vue'
export { default as TimeInput } from './components/TimeInput.vue'
export type { SliderMark } from './components/slider'
export { default as BatchRunner } from './components/BatchRunner.vue'
export { batchRunnerOptions } from './components/batchRunner'
export type { BatchRunnerAction, BatchRunnerProgress, BatchRunnerResult } from './components/batchRunner'
export { default as FilterField } from './components/FilterField.vue'
export { default as FilterColumn } from './components/FilterColumn.vue'
export { default as SelectChip } from './components/SelectChip.vue'
export type { SelectChipOption } from './components/selectChip'
export { default as DataTable } from './components/DataTable.vue'
export type { DataTableColumn, DataTableLoadMore, DataTableSort, DataTableSortDirection } from './components/dataTable'
export { default as ColumnPicker } from './components/ColumnPicker.vue'
export type { ColumnPickerOption } from './components/columnPicker'
export { pinnedOrder } from './components/columnPicker'
export { default as AutoLoadMore } from './components/AutoLoadMore.vue'
export { default as InfoTip } from './components/InfoTip.vue'
export { default as PhotoViewer } from './components/PhotoViewer.vue'
export { default as PhotoGallery } from './components/PhotoGallery.vue'
export { default as PhotoThumb } from './components/PhotoThumb.vue'
export { default as PhotoBackdrop } from './components/PhotoBackdrop.vue'
export { default as FileDropzone } from './components/FileDropzone.vue'
export { default as FileList } from './components/FileList.vue'
export type { FileListItem } from './components/fileList'
export { default as EntityAvatar } from './components/EntityAvatar.vue'
export { default as AccountAvatar } from './avatars/AccountAvatar.vue'
export { default as AccountIdentity } from './avatars/AccountIdentity.vue'
export { default as AvatarCropDialog } from './avatars/AvatarCropDialog.vue'
export { default as AccountAvatarMenu } from './avatars/AccountAvatarMenu.vue'
export { default as AvatarField } from './avatars/AvatarField.vue'
export { default as WorkspaceAvatar } from './avatars/WorkspaceAvatar.vue'
export {
  AVATAR_ACCEPT,
  AVATAR_MAX_BYTES,
  AVATAR_MIN_SIDE,
  AVATAR_PATH,
  avatarFileProblem,
  fitSquare as fitAvatarSquare,
  initialSquare as initialAvatarSquare,
  provideAccountAvatars,
  resizeSquare as resizeAvatarSquare,
  squareToCrop as avatarSquareToCrop,
  useAccountAvatarImages,
  useAvatarUpload,
  workspaceAvatarPath,
} from './avatars/avatars'
export type { AccountIdentityState, AvatarCrop, AvatarSquare, AvatarTransport, AvatarUpload, AvatarUploadOptions } from './avatars/avatars'
export type {
  PhotoGalleryPhoto,
  PhotoGalleryUpload,
  PhotoGalleryUploadState,
  PhotoViewerAction,
  PhotoViewerConfirm,
  PhotoViewerItem,
} from './photos/types'
export { refusedFilesMessage } from './photos/refused'
export type { RefusedFile } from './photos/refused'
export { PHOTO_ACCEPT, matchesAccept, isOutsideFileDrag, trackInPageDrags } from './photos/files'
export { PHOTO_ZOOM_MAX, usePhotoZoom } from './photos/photoZoom'
export type { PhotoZoom } from './photos/photoZoom'
export { decodePhoto } from './photos/photoDecode'
export { createAuthedImages, useAuthedImage, useOwnedObjectUrl } from './composables/useAuthedImage'
export type { AuthedImages, AuthedImagesOptions, ImageTransport } from './composables/useAuthedImage'
export { formatBytes } from './format'
export type { FormatBytesOptions } from './format'
// Dates and times: one formatter, in the page's preference (Settings →
// Account → Preferences; the account's when signed in, backend-kit 2.8.0+).
export {
  calendarParts,
  formatDate,
  formatDateTime,
  formatDayHeading,
  formatMonth,
  formatRelative,
  formatShortDay,
  formatTime,
  dayRange,
  timeKey,
  todayKey,
  zoneInstant,
} from './datetime/format'
export type {
  CalendarParts,
  DateTimeFormatBaseOptions,
  DateTimeInput,
  FormatDateOptions,
  FormatDateTimeOptions,
  FormatDayHeadingOptions,
  FormatRelativeOptions,
  FormatShortDayOptions,
  FormatTimeOptions,
  ZoneDayRange,
} from './datetime/format'
export {
  ACCOUNT_PREFERENCES_PATH,
  DATE_FORMAT_STORAGE_KEY,
  DATE_FORMATS,
  DATE_TIME_MIGRATED_STORAGE_KEY,
  TIME_FORMAT_STORAGE_KEY,
  TIME_FORMATS,
  TIME_ZONE_STORAGE_KEY,
  WEEK_START_STORAGE_KEY,
  WEEK_STARTS,
  browserLocale,
  browserTimeZone,
  connectAccountPreferences,
  dateTimeFormatPreference,
  dateTimePreferences,
  disconnectAccountPreferences,
  firstDayOfWeek,
  knownTimeZone,
  sameTimeZone,
  localeFirstDayOfWeek,
  preferredTimeZone,
  requestTimeZone,
  TIME_ZONE_HEADER,
  useDateTimePreferences,
} from './datetime/preferences'
export type {
  AccountDateTimePreferences,
  AccountDateTimePreferencesPatch,
  ConnectAccountPreferencesOptions,
  DateFormat,
  DateTimeFormatPreference,
  DateTimePreferenceRefs,
  DateTimePreferences,
  TimeFormat,
  WeekStart,
} from './datetime/preferences'
export { default as DateTimePreferencesGroup } from './datetime/DateTimePreferencesGroup.vue'
export { default as DateCalendar } from './datetime/DateCalendar.vue'
export { usePageAutoLoad, PAGE_AUTO_LOAD_AHEAD_PX } from './composables/usePageAutoLoad'
export type { PageAutoLoad, PageAutoLoadOptions, PageAutoLoadPager } from './composables/usePageAutoLoad'
export { useAnchoredPopover } from './composables/useAnchoredPopover'
export { useListKeys } from './composables/useListKeys'
export type { ListKeys, ListKeysLayout, ListKeysOptions, ListKeysPage } from './composables/useListKeys'
export type { AnchoredPopover, AnchoredPopoverOptions, PopoverAlign } from './composables/useAnchoredPopover'
export { default as ListSection } from './components/ListSection.vue'
export { default as Loading } from './components/Loading.vue'
export { default as InlineNotice } from './components/InlineNotice.vue'
export { default as RecordChangedNotice } from './components/RecordChangedNotice.vue'
export { changedFields } from './api/changed-fields'
export { RECORD_CHANGED_CODE, recordChange } from './api/record-change'
export type { RecordChange } from './api/record-change'
export { default as SessionEndedNotice } from './components/SessionEndedNotice.vue'
export { default as ToneChip } from './components/ToneChip.vue'
export { default as EmptyState } from './components/EmptyState.vue'
export { default as PageShell } from './components/PageShell.vue'
export { default as PageHeader } from './components/PageHeader.vue'
export { default as PageAction } from './components/PageAction.vue'
export { default as ActionMenu } from './components/ActionMenu.vue'
export type { ActionMenuOption, ActionMenuItem, ActionMenuDivider, ActionMenuGroup } from './components/actionMenu'
export { default as DashboardHeader } from './components/DashboardHeader.vue'
export { default as MetricCard } from './components/MetricCard.vue'
export { default as Eyebrow } from './components/Eyebrow.vue'
export { default as KeyboardHint } from './components/KeyboardHint.vue'
export { default as TimeAgo } from './components/TimeAgo.vue'
export { default as Sparkline } from './components/Sparkline.vue'
export { default as CopyButton } from './components/CopyButton.vue'
export { default as CredentialBar } from './components/CredentialBar.vue'
export { default as CredentialBarItem } from './components/CredentialBarItem.vue'
export { default as LoadFailure } from './components/LoadFailure.vue'
export { default as FilterDateRange } from './components/FilterDateRange.vue'
export { default as RangePicker } from './components/RangePicker.vue'
export { default as MetricGrid } from './components/MetricGrid.vue'
export { default as RankedBarRow } from './components/RankedBarRow.vue'
export type { MetricTone, MetricValueSize } from './components/metric'
export { dashboardGreeting, dashboardDateLabel, dashboardIsoWeek } from './components/dashboardHeader'
export { default as ComboBox } from './components/ComboBox.vue'
export { default as AutoComplete } from './components/AutoComplete.vue'
export type { AutoCompleteOption } from './components/autoComplete'
export { default as Icon } from './components/Icon.vue'
export { default as IconGlyph } from './components/IconGlyph.vue'
export { default as IconPicker } from './components/IconPicker.vue'
export { default as Progress } from './components/Progress.vue'
export { default as Toaster } from './components/Toaster.vue'
export { useToast, showToast, dismissToast, updateToast, clearToasts, toasts, TOAST_DURATION, TOAST_ACTION_DURATION } from './toast'
export type { Toast, ToastAction, ToastApi, ToastHandle, ToastOptions, ToastTone, ToastUpdate } from './toast'
export { IK_MOBILE_BREAKPOINT } from './constants'
export { useMediaQuery } from './composables/useMediaQuery'
export { useDialog } from './composables/useDialog'
export type { DialogOptions } from './composables/useDialog'
export { installInputModality, MODALITY_ATTRIBUTE } from './modality'
export { installSubmitShortcut, submitShortcutAction } from './submitShortcut'
export type { InputModality } from './modality'
export { default as PushNotificationsRow } from './components/PushNotificationsRow.vue'
export type { PushNotificationsRowLabels } from './components/PushNotificationsRow.vue'
export { default as PushDeviceList } from './components/PushDeviceList.vue'
export type { PushDeviceListLabels } from './components/PushDeviceList.vue'
export { usePushNotifications, registerPushServiceWorker, pushSupport, pushDeviceName } from './composables/usePushNotifications'
export { default as NotificationBell } from './notifications/NotificationBell.vue'
export { default as NotificationList } from './notifications/NotificationList.vue'
export type { NotificationListLabels } from './notifications/NotificationList.vue'
export { default as NotificationPreferences } from './notifications/NotificationPreferences.vue'
export type { NotificationPreferencesApi, NotificationPrefs } from './notifications/NotificationPreferences.vue'
export { useNotificationInbox, notificationAge, unreadBadge } from './notifications/inbox'
export type { InboxNotification, NotificationInbox, NotificationInboxApi, NotificationInboxError, UseNotificationInboxOptions } from './notifications/inbox'
export { NTFY_TOKEN_MAX_LENGTH, NTFY_URL_MAX_LENGTH, generateNtfyTopicUrl } from './notifications/ntfy'
export type {
  PushDevice,
  PushNotifications,
  PushNotificationsApi,
  PushPermission,
  PushTestReport,
  PushSupport,
  RegisterPushServiceWorkerOptions,
  UsePushNotificationsOptions,
} from './composables/usePushNotifications'

// Equipment: the page over backend-kit's equipment routes (docs/equipment.md).
export { default as EquipmentPage } from './components/EquipmentPage.vue'
export { default as EquipmentCards } from './components/EquipmentCards.vue'
export { default as EquipmentEmptyState } from './components/EquipmentEmptyState.vue'
export { default as EquipmentWizard } from './components/EquipmentWizard.vue'
export { default as EquipmentConfigForm } from './components/EquipmentConfigForm.vue'
export { default as EquipmentDiagnosticsModal } from './components/EquipmentDiagnosticsModal.vue'
export { default as EquipmentStatus } from './components/EquipmentStatus.vue'
export { useEquipment } from './equipment/useEquipment'
export type { EquipmentController, UseEquipmentOptions } from './equipment/useEquipment'
export { useEquipmentDiagnostics } from './equipment/useEquipmentDiagnostics'
export type { EquipmentStreamState, UseEquipmentDiagnosticsOptions } from './equipment/useEquipmentDiagnostics'
export {
  capabilityLabel,
  equipmentClearedSecrets,
  equipmentConfigPayload,
  equipmentDraft,
  equipmentDraftProblems,
  equipmentErrorFields,
  equipmentTone,
  humanize as equipmentHumanize,
} from './equipment/form'
export type { EquipmentDraft, EquipmentErrorFields, EquipmentTone } from './equipment/form'
export { equipmentGlyph } from './equipment/icons'
export type * from './equipment/types'

// Settings: the account card, the sections and rows of a Settings page, the
// token and invite lifecycle over backend-kit's routes (docs/settings.md).
export { default as SettingsSection } from './components/SettingsSection.vue'
export { default as SettingsRow } from './components/SettingsRow.vue'
// The settings as a routed dialog over the page (docs/settings-dialog.md).
export { default as SettingsDialog } from './components/SettingsDialog.vue'
export { default as SettingsGroup } from './components/SettingsGroup.vue'
export { default as SettingsDangerZone } from './components/SettingsDangerZone.vue'
export { default as SettingsGroupAction } from './components/SettingsGroupAction.vue'
export { default as SettingsPageHead } from './components/SettingsPageHead.vue'
// The kit's settings pages (docs/settings-dialog.md): each over an adapter of the application's routes.
export { default as SettingsAccountPage } from './components/SettingsAccountPage.vue'
export { default as PreferencesPage } from './components/PreferencesPage.vue'
export { default as SettingsPreferencesPage } from './components/SettingsPreferencesPage.vue'
export { default as SettingsGeneralPage } from './components/SettingsGeneralPage.vue'
export { default as SettingsMembersPage } from './components/SettingsMembersPage.vue'
export { default as SettingsUsersPage } from './components/SettingsUsersPage.vue'
export { default as SettingsRegistrationPage } from './components/SettingsRegistrationPage.vue'
export { default as SettingsTokensPage } from './components/SettingsTokensPage.vue'
export { default as SettingsInvitesPage } from './components/SettingsInvitesPage.vue'
export { default as SettingsSessionsPage } from './components/SettingsSessionsPage.vue'
export type { KitBrowserSession, KitSessionRoutes } from './credentials/sessions'
export { default as SettingsHeadParts } from './components/SettingsHeadParts.vue'
export { default as SettingsListTools } from './components/SettingsListTools.vue'
export { useRowSelection } from './settings/useRowSelection'
export type { RowSelection, RowSelectionOptions, SelectionScope } from './settings/useRowSelection'
export { SELECTION_CHECK_SELECTOR, useSelectionMode } from './settings/useSelectionMode'
export type { SelectionModeOptions } from './settings/useSelectionMode'
export { useSettingsList } from './settings/useSettingsList'
export { DEFAULT_SETTINGS_ROLES } from './settings/types'
export type { SettingsMember, SettingsMemberRoutes, SettingsRole, SettingsRowReasons, SettingsUserFlags } from './settings/types'
export { IK_SETTINGS_PAGE_HEAD } from './components/settingsDialog'
export { filterSettingsAnchors, filterSettingsSections, groupSettingsSections, PREFERENCES_ANCHORS, SETTINGS_DIALOG_GROUPS, settingsLink, settingsLocation, settingsPath, settingsSections } from './components/settingsDialog'
export type { SettingsAnchor, SettingsAnchorMatch, SettingsDialogGroup, SettingsDialogSection, SettingsLocation, SettingsNavGroup, SettingsSlotProps, SettingsWorkspace } from './components/settingsDialog'
export { default as AccountSettingsCard } from './components/AccountSettingsCard.vue'
export { default as PasswordChangeButton } from './components/PasswordChangeButton.vue'
export { default as TokenSettingsPanel } from './components/TokenSettingsPanel.vue'
export { default as InviteSettingsPanel } from './components/InviteSettingsPanel.vue'
export { default as AdminUsersPanel } from './components/AdminUsersPanel.vue'
export { default as AdminInviteSettings } from './components/AdminInviteSettings.vue'
// The users panel's row menu and reset reveal, for an application's own users list.
export { default as PasswordResetAskModal } from './components/PasswordResetAskModal.vue'
export { default as PasswordResetRevealModal } from './components/PasswordResetRevealModal.vue'
export { useAdminUserActions } from './composables/useAdminUserActions'
export type { AdminPasswordReveal, AdminUserActions, AdminUserActionsOptions } from './composables/useAdminUserActions'
export { default as TokenList } from './components/TokenList.vue'
export { default as CreateTokenModal } from './components/CreateTokenModal.vue'
export { default as TokenRevealModal } from './components/TokenRevealModal.vue'
export { default as RevokeTokenModal } from './components/RevokeTokenModal.vue'
export { default as MaskedToken } from './components/MaskedToken.vue'
export { default as TokenStatusChip } from './components/TokenStatusChip.vue'
export { default as InviteList } from './components/InviteList.vue'
export { default as GenerateInviteModal } from './components/GenerateInviteModal.vue'
export { default as InviteRevealModal } from './components/InviteRevealModal.vue'
export { default as JoinWorkspaceDialog } from './components/JoinWorkspaceDialog.vue'
export type { JoinWorkspaceStatus } from './components/JoinWorkspaceDialog.vue'
// Workspace management (backend-kit 2.16.0 workspace_management): the dialogs,
// Member invites, the join link's dialog and switching in place.
export { default as NewWorkspaceDialog } from './workspaces/NewWorkspaceDialog.vue'
export type { NewWorkspaceMade } from './workspaces/NewWorkspaceDialog.vue'
export { default as DeleteWorkspaceDialog } from './workspaces/DeleteWorkspaceDialog.vue'
export { default as WorkspaceInviteDialog } from './workspaces/WorkspaceInviteDialog.vue'
export { default as SettingsMemberInvitesPage } from './workspaces/SettingsMemberInvitesPage.vue'
export { default as JoinWorkspaceRoute } from './workspaces/JoinWorkspaceRoute.vue'
export {
  newWorkspaceDialogOpen,
  switchWorkspace,
  WORKSPACE_INVITE_DAYS,
  WORKSPACE_INVITE_ROLES,
  WORKSPACE_ROLE_HINTS,
  WORKSPACE_ROLE_LABELS,
  workspaceInviteLink,
  workspaceMemberRoutes,
  workspaceSettingsMember,
} from './workspaces/workspaces'
export type {
  KitWorkspaceDetail,
  KitWorkspaceInvite,
  KitWorkspaceInviteInput,
  KitWorkspaceInvitePreview,
  KitWorkspaceInviteRole,
  KitWorkspaceMember,
  KitWorkspaceRole,
  KitWorkspaceRoutes,
  KitWorkspaceSummary,
} from './workspaces/types'
export { default as RevokeInviteModal } from './components/RevokeInviteModal.vue'
export { default as InviteCodeChip } from './components/InviteCodeChip.vue'
export { default as InviteStatusChip } from './components/InviteStatusChip.vue'
export {
  useCredentialManager,
  useInviteManager,
  useTokenManager,
} from './composables/useCredentialManager'
export type {
  CredentialManager,
  CredentialManagerCreated,
  CredentialManagerMutationResult,
  CredentialManagerOperation,
  CredentialManagerOptions,
  CredentialManagerRequestContext,
  CredentialManagerResult,
  CredentialManagerSkipReason,
  InviteManager,
  InviteManagerOptions,
  InviteManagerReveal,
  TokenManager,
  TokenManagerOptions,
  TokenManagerReveal,
} from './composables/useCredentialManager'
export { PASSWORD_CHANGE_PATH, usePasswordChange } from './composables/usePasswordChange'
export type {
  PasswordChange,
  PasswordChangeOptions,
  PasswordChangeResult,
  PasswordChanged,
  PasswordTransport,
} from './composables/usePasswordChange'
export type {
  CredentialSettingsNoticeTone,
  InviteSettingsCreateResult,
  InviteSettingsLoadResult,
  InviteSettingsRevokeResult,
  TokenSettingsCreateResult,
  TokenSettingsLoadResult,
  TokenSettingsRevokeResult,
} from './credentials/settings'
export type {
  CredentialExpiryPreset,
  InviteCreatePayload,
  InviteListItem,
  InviteRevealMeta,
  InviteStatus,
  TokenCreatePayload,
  TokenListItem,
  TokenRevealMeta,
  TokenScopeOption,
  TokenStatus,
  TokenWorkspaceOption,
} from './credentials/types'
export type {
  AdminSettingsRoutes,
  AdminUserRoutes,
  KitAdminSettings,
  KitAdminUser,
  KitInviteSettings,
  KitPasswordReset,
  KitRegistration,
} from './credentials/admin'
export { formatCredentialTime, buildInviteShareUrl } from './credentials/format'
// Single sign-on (backend-kit `inator_backend_kit.oidc`): routes, words, and
// the parts the login, account and registration pages show with `sso`.
export { createSsoRoutes, ssoLinkMessage, ssoSignInErrorMessage } from './credentials/sso'
export type {
  SsoAdminSettings,
  SsoAdminTest,
  SsoIdentity,
  SsoProvider,
  SsoRoutes,
  SsoSignInMethods,
  SsoSignInOptions,
} from './credentials/sso'
export { default as SsoSignIn } from './components/auth/SsoSignIn.vue'
export { default as AccountSignInMethods } from './components/AccountSignInMethods.vue'
export { default as AdminSsoSettings } from './components/AdminSsoSettings.vue'

// Auth: the public sign-in and create-account pages, their parts, and the
// controller and error words under them (the root re-exports the modules).
export { default as AuthPageTemplate } from './components/auth/AuthPageTemplate.vue'
export { default as AuthBackdrop } from './components/auth/AuthBackdrop.vue'
export type { AuthBackdropArt } from './components/auth/AuthBackdrop.vue'
export { default as SignInPage } from './components/auth/SignInPage.vue'
export { default as SignUpPage } from './components/auth/SignUpPage.vue'
export { default as ResetPasswordPage } from './components/auth/ResetPasswordPage.vue'
export { default as SignInForm } from './components/auth/SignInForm.vue'
export { default as SignUpForm } from './components/auth/SignUpForm.vue'
export { default as PasswordStrengthMeter } from './components/auth/PasswordStrengthMeter.vue'
export type { SignInCredentials, SignUpDetails } from './components/auth/authPages'
export { default as InatorLogo } from './components/InatorLogo.vue'
export { default as BrandFooter } from './components/BrandFooter.vue'
export { PASSWORD_MIN_LENGTH, passwordStrength, usePasswordStrength } from './composables/usePasswordStrength'
export type { PasswordStrength, PasswordStrengthTone } from './composables/usePasswordStrength'
export { useAuthPageController } from './api/auth-page'
export type {
  AuthPageActionResult,
  AuthPageAuthenticationCallbacks,
  AuthPageAuthenticationResult,
  AuthPageCallback,
  AuthPageController,
  AuthPageControllerOptions,
  AuthPageErrorCallback,
  AuthPageFailureCallbacks,
  AuthPageMessageCallback,
  AuthPageRegistrationCallbacks,
  AuthPageRegistrationResult,
  AuthPageSessionRequest,
} from './api/auth-page'
export { registrationError, retryAfterSeconds, signInError } from './api/auth-errors'
export {
  DEFAULT_ORIGIN_REFUSAL_MESSAGES,
  ORIGIN_NOT_ALLOWED,
  originRefusal,
  originRefusalMessage,
  originRefusalTarget,
  type OriginRefusal,
  type OriginRefusalMessages,
} from './api/origin-refusal'
export type { AuthFormErrorOptions } from './api/auth-errors'
export { firstQueryValue, safeNextPath } from './runtime/navigation'
export type { QueryValue, SafeNextPathOptions } from './runtime/navigation'

// The shell: the application's frame and its nav, the not-found page, and
// the router lifecycle under them (the root re-exports the moved modules).
export { default as AppScaffold } from './components/AppScaffold.vue'
export { default as NotFoundPage } from './components/NotFoundPage.vue'
export { menuItem, menuGroup, menuDivider } from './shell/nav'
export { phoneTabs, PHONE_TAB_SLOTS, type PhoneTabs, type PhoneTabsOptions } from './shell/phoneTabs'
export { default as AppTabBar } from './components/AppTabBar.vue'
export type { MenuBadge, MenuItemOptions, NavDivider, NavEntry, NavItem } from './shell/nav'
export { navIcons, resolveNavIcon } from './shell/navIcons'
export type { NavIconName } from './shell/navIcons'
export { icons } from './icons/icons'
export type { IconName } from './icons/icons'
export { ICON_VALUE_MAX, iconControls, iconLabel, isEmoji, isIconName, pickerIcons, resolveIcon, searchIcons } from './icons/pick'
export type { ResolvedIcon } from './icons/pick'
export { activeMenuKey } from './shell/activeMenuKey'
export type { MenuKeyed } from './shell/activeMenuKey'
export type { AppBrandColors } from './shell/brand'
export type { AppAccount, AppWorkspace } from './shell/account'
export {
  installModalRoutes,
  isModalRoute,
  modalRoute,
  ModalRouteOutlet,
  MODAL_ROUTE_META,
  MODAL_STATE_KEY,
  PageRouterView,
  useModalRoute,
} from './shell/modalRoute'
export type { ModalRoute, ModalRouteMeta } from './shell/modalRoute'
export { provideWorkspaceScope, useWorkspaceScope, WorkspaceScoped } from './shell/workspaceScope'
export { installInatorRouterLifecycle } from './runtime/router'
export type { InatorRouterLifecycle, InatorRouterLifecycleOptions, InatorRouterWindow } from './runtime/router'
export { INATOR_SCROLL_ROOT_SELECTOR, installScrollRestoration } from './runtime/scrollRestoration'
export type { ScrollRestorationOptions, ScrollRestorationWindow } from './runtime/scrollRestoration'
export { createAbortableRequestGate, createLatestRequestGate } from './runtime/requests'
export type {
  AbortableRequestGate,
  AbortableRequestToken,
  LatestRequestGate,
  LatestRequestToken,
} from './runtime/requests'

// The data helpers a page runs on, with no component of their own: loading
// what belongs to a scope, paging a cursor list, polling, a remembered choice,
// a calendar day. Moved from the root unchanged (the root re-exports them).
export { useRequestGate } from './composables/useRequestGate'
export type {
  RequestGateOptions,
  ScopedAbortableRequestGate,
  ScopedGate,
  ScopedLatestRequestGate,
} from './composables/useRequestGate'
export { useRecordSearch } from './composables/useRecordSearch'
export type {
  RecordSearch,
  RecordSearchAnswer,
  RecordSearchOptions,
  RecordSearchRequest,
  RecordSearchStatus,
} from './composables/useRecordSearch'
export { useScopedLoader } from './composables/useScopedLoader'
export type { ScopedLoader, ScopedLoaderOptions, ScopedLoaderRequest } from './composables/useScopedLoader'
export { useCursorPager } from './composables/useCursorPager'
export type {
  CountedCursorPage,
  CursorPage,
  CursorPager,
  CursorPagerOptions,
  CursorPagerPhase,
  CursorPagerRequestContext,
  CursorPagerResult,
  CursorPagerSkipReason,
} from './composables/useCursorPager'
export { usePolling } from './composables/usePolling'
export type { Polling, PollingOptions } from './composables/usePolling'
export { useAsyncAction } from './composables/useAsyncAction'
export type { AsyncActionHandler, AsyncActionRunner, AsyncActionState } from './composables/useAsyncAction'
export { useNowTick } from './composables/useNowTick'
export { timeAgo } from './composables/useTimeAgo'
export { rangeOption, useRangePicker } from './composables/useRangePicker'
export type { RangeOption, RangePickerSource, RangePickerState } from './composables/useRangePicker'
export {
  REORDER_DEAD_ZONE_PX,
  REORDER_DURATION_MS,
  REORDER_LONG_PRESS_MS,
  REORDER_SCROLL_EDGE_PX,
  REORDER_SCROLL_STEP_PX,
  reorderEdgeScroll,
  setLiftedDragImage,
  useReorder,
  useReorderLists,
} from './composables/useReorder'
export type { Reorder, ReorderLists, ReorderListsOptions, ReorderOptions, ReorderPlace } from './composables/useReorder'
export { useStoredChoice } from './composables/useStoredChoice'
export { readStoredChoice, writeStoredChoice } from './runtime/storedChoice'
export type { StoredChoiceValue } from './runtime/storedChoice'
export { addLocalDays, addLocalYears, localDateKey, localDayRange, parseLocalDate } from './runtime/dates'
export type { LocalDateKey, LocalDayRange } from './runtime/dates'

// The API client's error and the words for a failed request, one module for
// both layers (the root's `src/api` re-exports them).
export { ApiError } from './api/error'
export {
  ROLE_REFUSAL_MESSAGE,
  UNREACHABLE_MESSAGE,
  apiErrorCode,
  errorMessage,
  hasApiStatus,
  isAbortFailure,
  isAuthenticationFailure,
  isAuthorizationFailure,
  isClientFailure,
  isConflictFailure,
  isNetworkFailure,
  isNotFoundFailure,
  isServerFailure,
  isTimeoutFailure,
  isWorkspaceRoleRefusal,
  requestFailureMessage,
} from './api/errors'
export type { RequestFailureMessageOptions } from './api/errors'
