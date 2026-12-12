<script setup lang="ts">
import { computed, ref } from 'vue'
import { Field, FormStack, TextInput } from '@inator3000/ui-kit/v2'

// The floating shape, as the auth forms use it: the caption inside the
// empty box, rising to its top edge on focus or once there is a value. The
// invite's own placeholder shows only once the caption is up. A password
// of 3 characters or fewer shows the error under the box.
const username = ref('')
const password = ref('')
const invite = ref('')
const email = ref('')
const passwordError = computed(() => (password.value && password.value.length <= 3 ? 'Wrong password. Try again.' : ''))
</script>

<template>
  <FormStack style="max-width: 288px">
    <Field floating label="Username">
      <TextInput v-model="username" autocomplete="off" spellcheck="false" />
    </Field>
    <Field floating label="Password" :error="passwordError">
      <TextInput v-model="password" type="password" autocomplete="new-password" revealable />
    </Field>
    <Field floating label="Invite code">
      <TextInput v-model="invite" mono placeholder="WI-XXXX-XXXX-XXXX" autocomplete="off" />
    </Field>
    <Field floating label="Email">
      <TextInput v-model="email" type="email" autocomplete="off" />
    </Field>
  </FormStack>
</template>
