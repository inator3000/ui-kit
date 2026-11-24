<template>
  <SettingsGroup v-if="shown" title="Single sign-on">
    <InlineNotice v-if="linkNotice" :tone="linkNotice.tone" reveal :message="linkNotice.text" class="ik-sso-methods__notice" />
    <template v-if="loadError && !methods">
      <SettingsRow label="Couldn’t load your sign-in methods" :description="loadError">
        <Button size="small" @click="reload">Try again</Button>
      </SettingsRow>
    </template>
    <template v-else-if="methods">
      <SettingsRow
        v-for="identity in methods.identities"
        :key="identity.id"
        :label="identity.label"
        :description="identityDescription(identity)"
      >
        <Button
          v-if="methods.has_password"
          size="small"
          variant="quiet"
          tone="danger"
          :disabled="!identity.can_unlink"
          :title="identity.can_unlink ? undefined : 'Your only way to sign in'"
          @click="ask({ kind: 'unlink', identity })"
        >
          Unlink
        </Button>
      </SettingsRow>
      <SettingsRow
        v-for="provider in methods.linkable"
        :key="provider.slug"
        :label="provider.label"
        description="Not linked. Link it to sign in here with your account there."
      >
        <Button v-if="methods.has_password" size="small" @click="ask({ kind: 'link', provider })">Link</Button>
      </SettingsRow>
      <SettingsRow label="Password" :description="passwordDescription">
        <Button
          v-if="methods.has_password"
          size="small"
          variant="quiet"
          tone="danger"
          :disabled="!methods.can_remove_password"
          @click="ask({ kind: 'remove-password' })"
        >
          Remove
        </Button>
      </SettingsRow>
    </template>
  </SettingsGroup>

  <Modal :show="pending !== null" :title="dialogTitle" size="compact" :busy="submitting" @update:show="show => { if (!show) close() }">
    <form :id="formId" class="ik-sso-methods__form" novalidate @submit.prevent="confirm">
      <FormStack>
        <p class="ik-sso-methods__lead">{{ dialogLead }}</p>
        <Field label="Current password">
          <TextInput v-model="password" type="password" autocomplete="current-password" name="current-password" :disabled="submitting" revealable />
        </Field>
        <InlineNotice v-if="actionError" tone="error" reveal :message="actionError" />
      </FormStack>
    </form>
    <template #footer="{ requestClose }">
      <ModalFooter>
        <Button size="large" :disabled="submitting" @click="requestClose">Cancel</Button>
        <Button size="large" variant="primary" type="submit" :form="formId" :disabled="!password" :loading="submitting" :tone="pending?.kind === 'link' ? 'neutral' : 'danger'">
          {{ confirmLabel }}
        </Button>
      </ModalFooter>
    </template>
  </Modal>
</template>

<script setup lang="ts">
// Settings → Account → Single sign-on, over backend-kit's
// `/auth/sign-in-methods` (`createSsoRoutes`): a row per linked identity
// ("Authentik — linked as m@example.org · last used 21 Nov") with Unlink, a
// row per provider one may link with Link, and the Password row whose Remove
// leaves single sign-on as the account's way in (an admin's reset code gives
// it a password again). Each asks for the current password in a dialog first; the
// server's refusal stays in the dialog. Link leaves for the provider and
// comes back to this page with `?sso_link=` (`ssoLinkMessage`), shown on top.
// The lockout guard is the server's: Unlink and Remove are greyed out
// while they would leave the account without a way in, and the row says why.
// An account without a password (made by single sign-on) cannot confirm, so
// it sees the rows without the buttons. While no provider is enabled and
// nothing is linked (backend-kit mounts the route either way) the group is
// not shown at all.
import { computed, onMounted, ref, useId } from 'vue'
import { useRoute } from 'vue-router'
import { ssoFailureMessage, ssoLinkMessage, type SsoIdentity, type SsoProvider, type SsoRoutes, type SsoSignInMethods } from '../credentials/sso'
import Button from './Button.vue'
import Field from './Field.vue'
import FormStack from './FormStack.vue'
import InlineNotice from './InlineNotice.vue'
import Modal from './Modal.vue'
import ModalFooter from './ModalFooter.vue'
import SettingsGroup from './SettingsGroup.vue'
import SettingsRow from './SettingsRow.vue'
import TextInput from './TextInput.vue'

type Pending =
  | { kind: 'link', provider: SsoProvider }
  | { kind: 'unlink', identity: SsoIdentity }
  | { kind: 'remove-password' }

const props = defineProps<{ routes: SsoRoutes }>()
const emit = defineEmits<{ changed: [methods: SsoSignInMethods] }>()

const uid = useId()
const formId = `${uid}-confirm`
const route = useRoute()
const methods = ref<SsoSignInMethods | null>(null)
const loadError = ref('')
const pending = ref<Pending | null>(null)
const password = ref('')
const submitting = ref(false)
const actionError = ref('')

// The group waits for its answer; then it shows a load error, the
// notice of a link that just came back, or something to link or unlink.
const shown = computed(() => Boolean(
  (loadError.value && !methods.value) || linkNotice.value
  || methods.value?.identities.length || methods.value?.linkable.length,
))
const providerName = computed(() => methods.value?.identities[0]?.label ?? methods.value?.linkable[0]?.label)
const linkNotice = computed(() => {
  const code = route.query.sso_link
  return typeof code === 'string' && code ? ssoLinkMessage(code, providerName.value) : null
})

const passwordDescription = computed(() => {
  const m = methods.value
  if (!m) return ''
  const sso = providerName.value ?? 'single sign-on'
  if (!m.has_password) return `No password: you sign in with ${sso}. An admin’s reset code gives you one.`
  if (!m.password_login_instance) return 'Password sign-in is off for everyone here.'
  if (!m.can_remove_password) return 'Your username and password sign you in. Link single sign-on to be able to remove the password.'
  return `Your username and password sign you in, as does ${sso}.`
})

function dateLabel(value: string | null): string {
  return value ? new Date(value).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : ''
}

function identityDescription(identity: SsoIdentity): string {
  const who = identity.email ? `Linked as ${identity.email}` : 'Linked'
  const used = identity.last_login_at ? ` · last used ${dateLabel(identity.last_login_at)}` : ' · not used to sign in yet'
  return who + used + (identity.can_unlink ? '' : ' · your only way in')
}

const dialogTitle = computed(() => {
  const p = pending.value
  if (!p) return ''
  if (p.kind === 'link') return `Link ${p.provider.label}`
  if (p.kind === 'unlink') return `Unlink ${p.identity.label}`
  return 'Remove your password'
})

const dialogLead = computed(() => {
  const p = pending.value
  if (!p) return ''
  if (p.kind === 'link') return `You will go to ${p.provider.label} to sign in, then come back here.`
  if (p.kind === 'unlink') return `${p.identity.label} will no longer sign you in here.`
  return `Only ${providerName.value ?? 'single sign-on'} will sign you in. To have a password again, ask an admin for a reset code.`
})

const confirmLabel = computed(() => {
  const p = pending.value
  if (!p) return ''
  if (p.kind === 'link') return `Continue to ${p.provider.label}`
  if (p.kind === 'unlink') return 'Unlink'
  return 'Remove password'
})

function ask(next: Pending) {
  pending.value = next
  password.value = ''
  actionError.value = ''
}

function close() {
  if (submitting.value) return
  pending.value = null
  password.value = ''
}

async function confirm() {
  const p = pending.value
  if (!p || !password.value) return
  submitting.value = true
  actionError.value = ''
  try {
    if (p.kind === 'link') {
      const { authorize_url: url } = await props.routes.link(p.provider.slug, password.value)
      globalThis.location.assign(url)
      return
    }
    methods.value = p.kind === 'unlink'
      ? await props.routes.unlink(p.identity, password.value)
      : await props.routes.removePassword(password.value)
    emit('changed', methods.value)
    submitting.value = false
    close()
  } catch (error) {
    actionError.value = ssoFailureMessage(error, 'That did not work')
  } finally {
    submitting.value = false
  }
}

async function reload() {
  loadError.value = ''
  try {
    methods.value = await props.routes.methods()
  } catch (error) {
    loadError.value = ssoFailureMessage(error, 'Couldn’t load your sign-in methods', 'The server answered, but not with your sign-in methods.')
  }
}

onMounted(reload)
defineExpose({ reload })
</script>

<style>
.ik-sso-methods__notice {
  margin: 0 0 8px;
}

.ik-sso-methods__lead {
  margin: 0;
  color: var(--color-text-muted);
}
</style>
