import { Fragment, h, type VNode } from 'vue'
import { useDialog, type DialogApi, type DialogOptions, type DialogReactive } from 'naive-ui'
import ActionButton from '../components/ActionButton.vue'
import SoftButton from '../components/SoftButton.vue'
import { INATOR_MOBILE_BREAKPOINT } from '../constants'

export type ConfirmActionTone = 'warning' | 'danger'

export type ConfirmActionOptions = {
  title: string
  content: string
  confirmLabel?: string
  cancelLabel?: string
  tone?: ConfirmActionTone
  /**
   * Below the kit's mobile breakpoint the dialog is a compact bottom sheet.
   * `false` keeps this one a centred dialog on phones too.
   */
  mobileSheet?: boolean
}

export type ConfirmAction = (options: ConfirmActionOptions) => Promise<boolean>

type ConfirmDialogApi = Pick<DialogApi, 'create'>

type ConfirmDialogHandlers = {
  cancel: () => void
  confirm: () => void
  dismiss: () => void
}

type FocusTarget = {
  focus: (options?: FocusOptions) => void
}

let titleSequence = 0

function isMobileViewport(): boolean {
  return typeof window !== 'undefined'
    && typeof window.matchMedia === 'function'
    && window.matchMedia(`(max-width: ${INATOR_MOBILE_BREAKPOINT}px)`).matches
}

export function createConfirmDialogOptions(
  options: ConfirmActionOptions,
  handlers: ConfirmDialogHandlers,
): DialogOptions {
  const tone = options.tone ?? 'warning'
  const sheet = options.mobileSheet !== false && isMobileViewport()
  let cancelButton: FocusTarget | undefined

  // naive-ui renders role="dialog" without a name and takes none: the title
  // names the dialog once both are in the document, as ModalCard's does.
  titleSequence += 1
  const titleId = `inator-confirm-dialog-title-${titleSequence}`
  const nameDialog = (title: VNode) => {
    (title.el as Element | null)?.closest('[role="dialog"]')?.setAttribute('aria-labelledby', titleId)
  }

  const captureCancelButton = (component: unknown) => {
    const element = (component as { $el?: unknown } | null)?.$el ?? component
    cancelButton = element && typeof (element as FocusTarget).focus === 'function'
      ? element as FocusTarget
      : undefined
  }

  const confirmButton = tone === 'danger'
    ? h(SoftButton, {
        class: 'inator-confirm-dialog__confirm',
        size: 'medium',
        tone: 'danger',
        onClick: handlers.confirm,
      }, () => options.confirmLabel ?? 'Confirm')
    : h(ActionButton, {
        class: 'inator-confirm-dialog__confirm',
        size: 'medium',
        onClick: handlers.confirm,
      }, () => options.confirmLabel ?? 'Confirm')

  return {
    type: 'default',
    class: ['inator-confirm-dialog', `inator-confirm-dialog--${tone}`, ...(sheet ? ['inator-confirm-dialog--sheet'] : [])],
    titleClass: 'inator-confirm-dialog__title',
    contentClass: 'inator-confirm-dialog__content',
    actionClass: 'inator-confirm-dialog__actions',
    title: () => h('span', { id: titleId, onVnodeMounted: nameDialog }, options.title),
    content: options.content,
    showIcon: false,
    closable: true,
    closeFocusable: true,
    autoFocus: false,
    maskClosable: true,
    closeOnEsc: true,
    action: () => {
      const cancelButton = h(SoftButton, {
        ref: captureCancelButton,
        class: 'inator-confirm-dialog__cancel',
        size: 'medium',
        onClick: handlers.cancel,
      }, () => options.cancelLabel ?? 'Cancel')
      // A sheet stacks its buttons with Cancel last, nearest the thumb's
      // resting place; the document order follows what is seen.
      return h(Fragment, null, sheet ? [confirmButton, cancelButton] : [cancelButton, confirmButton])
    },
    onClose: handlers.dismiss,
    onMaskClick: handlers.dismiss,
    onEsc: handlers.dismiss,
    onAfterEnter: () => cancelButton?.focus({ preventScroll: true }),
    onAfterLeave: handlers.dismiss,
  }
}

export function createConfirmAction(dialog: ConfirmDialogApi): ConfirmAction {
  return (options) => new Promise<boolean>((resolve) => {
    let settled = false
    let activeDialog: DialogReactive | undefined

    const settle = (result: boolean) => {
      if (settled) return
      settled = true
      resolve(result)
    }

    const choose = (result: boolean) => {
      settle(result)
      activeDialog?.destroy()
    }

    activeDialog = dialog.create(createConfirmDialogOptions(options, {
      cancel: () => choose(false),
      confirm: () => choose(true),
      dismiss: () => settle(false),
    }))
  })
}

export function useConfirmAction(): ConfirmAction {
  return createConfirmAction(useDialog())
}
