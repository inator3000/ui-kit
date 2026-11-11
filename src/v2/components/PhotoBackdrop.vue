<script lang="ts">
// Deprecated since 1.51.0, and draws nothing. It filled the room a whole
// photo left in its frame with a blurred, darkened copy of the photo; over
// a transparent PNG that copy showed through as a grey smudge round the
// object, and beside a photo of nearly the frame's shape as a dirty
// vignette. A whole photo now sits on the frame's own surface. Still
// exported, so an application that places it keeps building, and gets the
// plain surface too; drop it from the template.
import { defineComponent } from 'vue'

export default defineComponent({
  name: 'PhotoBackdrop',
  props: {
    src: { type: String, required: true },
  },
  render: () => null,
})
</script>
