import { ref, shallowRef, type Ref } from 'vue'
import { useConfirmAction } from '../confirm'
import { avatarFileProblem, type AvatarUpload } from './avatars'

/**
 * What the picture's controls share (`AvatarField`, `AccountAvatarMenu`):
 * `choose` opens the hidden file input, `picked` refuses a file of another
 * type or over 10 MB (`problem`) and otherwise hands it to the crop dialog
 * (`file`, `cropping`); `remove` asks first ("Remove your avatar?", or the
 * workspace's) and removes it once confirmed, calling `changed(null)`.
 */
export function useAvatarControls(options: {
  upload: () => AvatarUpload
  kind: () => 'user' | 'workspace'
  input: Ref<HTMLInputElement | null>
  changed: (url: string | null) => void
}) {
  const file = shallowRef<File | null>(null)
  const cropping = ref(false)
  const removing = ref(false)
  const problem = ref('')
  const confirm = useConfirmAction()

  function choose() {
    problem.value = ''
    options.input.value?.click()
  }

  function picked(event: Event) {
    const target = event.target as HTMLInputElement
    const chosen = target.files?.[0] ?? null
    // The same file chosen again must still fire `change`.
    target.value = ''
    if (!chosen) return
    const refusal = avatarFileProblem(chosen)
    if (refusal) {
      problem.value = refusal
      return
    }
    file.value = chosen
    cropping.value = true
  }

  async function remove() {
    problem.value = ''
    const workspace = options.kind() === 'workspace'
    const confirmed = await confirm({
      title: workspace ? 'Remove the workspace’s avatar?' : 'Remove your avatar?',
      content: workspace ? 'Its initial shows in its place until a new picture is uploaded.' : 'Your initials show in its place until you upload a new picture.',
      confirmLabel: 'Remove',
      tone: 'danger',
    })
    if (!confirmed) return
    removing.value = true
    try {
      const upload = options.upload()
      if (await upload.remove()) options.changed(null)
      else problem.value = upload.error.value ?? ''
    } finally {
      removing.value = false
    }
  }

  return { file, cropping, removing, problem, choose, picked, remove }
}
