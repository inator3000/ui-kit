import { useToast } from '../toast'

/**
 * Copies `value` and says so as a toast: `copiedText` as a success, or an
 * error when the browser has no clipboard or refuses the write (no
 * permission, no secure context). Resolves whether the value was copied.
 * The root flipped the button's label to "Copied" for two seconds; in v2
 * the word is a toast, as every word after an action.
 */
export async function copyWithToast(
  value: string,
  copiedText: string,
  failedText = 'Copy failed. Select the text and copy it yourself.',
): Promise<boolean> {
  const toast = useToast()
  if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) {
    toast.error(failedText)
    return false
  }
  try {
    await navigator.clipboard.writeText(value)
  } catch {
    toast.error(failedText)
    return false
  }
  toast.success(copiedText)
  return true
}
