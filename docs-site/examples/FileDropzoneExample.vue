<script setup lang="ts">
import { ref } from 'vue'
import { Field, FileDropzone, FormStack, PHOTO_ACCEPT } from '@inator3000/ui-kit/v2'

// Two dropzones as the forms use them: one file (an export ZIP, thinginator's
// import) and many (the documents of a record, with the picked files listed
// under the target). On a phone the second says its `phone-title` and has a
// camera beside it (`camera`); the first says "Choose a file".
const archive = ref<File[]>([])
const documents = ref<File[]>([])
</script>

<template>
  <FormStack>
    <Field label="Export">
      <FileDropzone
        v-model="archive"
        accept=".zip,application/zip"
        title="Choose the export ZIP or drop it here"
        hint="In another Thinginator: ⋮ → Export · up to 1 GB"
      />
    </Field>
    <Field label="Documents">
      <FileDropzone
        v-model="documents"
        :accept="`application/pdf,text/plain,${PHOTO_ACCEPT}`"
        multiple
        title="Choose files or drop them here"
        phone-title="Choose files"
        active-title="Drop to attach"
        camera
        hint="PDF, photo or text · up to 25 MB each"
      />
    </Field>
  </FormStack>
</template>
