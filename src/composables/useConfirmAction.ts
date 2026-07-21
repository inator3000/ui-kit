import { useDialog } from 'naive-ui'

export type ConfirmActionTone = 'warning' | 'danger'

export type ConfirmActionOptions = {
  title: string
  content: string
  confirmLabel?: string
  cancelLabel?: string
  tone?: ConfirmActionTone
}

export type ConfirmAction = (options: ConfirmActionOptions) => Promise<boolean>

export function useConfirmAction(): ConfirmAction {
  const dialog = useDialog()

  return (options) => new Promise<boolean>((resolve) => {
    let settled = false
    const settle = (result: boolean) => {
      if (settled) return
      settled = true
      resolve(result)
    }

    const tone = options.tone ?? 'warning'
    const openDialog = tone === 'danger' ? dialog.error : dialog.warning
    openDialog({
      title: options.title,
      content: options.content,
      positiveText: options.confirmLabel ?? 'Confirm',
      negativeText: options.cancelLabel ?? 'Cancel',
      closable: true,
      maskClosable: true,
      positiveButtonProps: { type: tone === 'danger' ? 'error' : 'warning' },
      onPositiveClick: () => settle(true),
      onNegativeClick: () => settle(false),
      onClose: () => settle(false),
      onMaskClick: () => settle(false),
    })
  })
}
