import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'

const read = path => readFile(new URL(path, import.meta.url), 'utf8')

test('credential contracts are centralized outside component implementations', async () => {
  const [types, tokenList, inviteList] = await Promise.all([
    read('../src/components/credentialTypes.ts'),
    read('../src/components/tokens/TokenList.vue'),
    read('../src/components/invites/InviteList.vue'),
  ])

  for (const contract of [
    'TokenStatus',
    'TokenListItem',
    'InviteStatus',
    'InviteListItem',
    'TokenCreatePayload',
    'InviteCreatePayload',
    'TokenRevealMeta',
    'InviteRevealMeta',
  ]) {
    assert.match(types, new RegExp(`export (?:type|interface) ${contract}\\b`))
  }

  assert.match(types, /id: EntityId/)
  assert.match(tokenList, /import type \{ TokenListItem \} from '\.\.\/credentialTypes'/)
  assert.match(inviteList, /import type \{ InviteListItem, InviteStatus \} from '\.\.\/credentialTypes'/)
})

test('credential lists accept readonly manager projections', async () => {
  const [tokens, invites] = await Promise.all([
    read('../src/components/tokens/TokenList.vue'),
    read('../src/components/invites/InviteList.vue'),
  ])

  assert.match(tokens, /tokens: readonly TokenListItem\[\]/)
  assert.match(invites, /invites: readonly InviteListItem\[\]/)
})

test('credential strip owns compact responsive and inline copy presentation', async () => {
  const [strip, item, copy] = await Promise.all([
    read('../src/components/CredentialStrip.vue'),
    read('../src/components/CredentialStripItem.vue'),
    read('../src/components/CopyButton.vue'),
  ])

  assert.match(strip, /columns\?: 2 \| 3 \| 4 \| 5/)
  assert.match(strip, /Click a value to copy/)
  assert.match(strip, /grid-template-columns: repeat\(var\(--inator-credential-strip-columns\)/)
  assert.match(strip, /inline\?: boolean/)
  assert.match(strip, /inator-credential-strip--inline/)
  assert.match(strip, /<header v-if="!inline"/)
  assert.match(strip, /flex-wrap: wrap/)
  assert.match(strip, /gap: 4px 12px/)
  assert.match(strip, /@media \(max-width: 900px\)/)
  assert.match(strip, /@media \(max-width: 340px\)/)
  assert.doesNotMatch(strip, /@media \(max-width: 420px\)/)
  assert.match(strip, /:aria-label="ariaLabel \|\| \(inline \? title : undefined\)"/)
  assert.match(strip, /:aria-labelledby="ariaLabel \|\| inline \? undefined : titleId"/)
  assert.match(strip, /<h2 :id="titleId"/)
  assert.match(strip, /<slot name="footer"/)

  assert.match(item, /<CopyButton/)
  assert.match(item, /:mask="secret"/)
  assert.match(item, /v-if="value"/)
  assert.match(item, /Not configured/)
  assert.doesNotMatch(item, /:deep/)
  assert.match(item, /inator-credential-strip--inline \.inator-credential-strip-item/)
  assert.match(item, /flex-direction: row/)
  assert.match(item, /inator-credential-strip-item__label::after/)
  assert.match(copy, /const displayText = computed/)
  assert.match(copy, /props\.mask \? '\*\*\*\*'/)
  assert.match(copy, /const accessibleLabel = computed/)
  assert.match(copy, /`Copy \$\{props\.label\}: masked`/)
  assert.match(copy, /`Copy \$\{props\.label\}: \$\{displayText\.value\}`/)
  assert.match(copy, /:aria-label="accessibleLabel"/)
  assert.match(copy, /:title="accessibleLabel"/)
  assert.match(copy, /\.inator-copy-button \{[^}]*min-width: 0;[^}]*max-width: 100%;[^}]*flex-shrink: 1;[^}]*overflow: hidden;/s)
  assert.match(copy, /\.inator-copy-button__value \{[^}]*text-overflow: ellipsis;[^}]*white-space: nowrap;/s)
})

test('credential bar reproduces the Steaminator compact account strip exactly', async () => {
  const [bar, item] = await Promise.all([
    read('../src/components/CredentialBar.vue'),
    read('../src/components/CredentialBarItem.vue'),
  ])

  assert.match(bar, /trailingLabel\?: string/)
  assert.match(bar, /<slot name="trailing"/)
  assert.match(bar, /justify-content: space-between/)
  assert.match(bar, /flex-wrap: wrap/)
  assert.match(bar, /gap: 4px 8px/)
  assert.match(bar, /padding: 8px 12px/)
  assert.match(bar, /border: 1px solid #333/)
  assert.match(bar, /border-radius: 6px/)
  assert.match(bar, /background: rgba\(255, 255, 255, \.02\)/)
  assert.match(bar, /font-size: 12px/)
  assert.match(bar, /font-weight: 400/)
  assert.match(bar, /color: #999/)
  assert.match(bar, /\.inator-credential-bar__items \{[^}]*flex: 1 1 auto;/s)
  assert.doesNotMatch(bar, /min-height/)
  assert.doesNotMatch(bar, /@media/)

  assert.match(item, /display: contents/)
  assert.match(item, /size="tiny"/)
  assert.match(item, /:mask="secret"/)
  assert.match(item, /:mono="mono"/)
  assert.match(item, /\.inator-credential-bar-item__copy \{[^}]*min-width: 0;[^}]*max-width: 100%;[^}]*flex: 0 1 auto;/s)
  assert.doesNotMatch(item, /mono \|\| secret/)
  assert.match(item, /v-if="value \|\| display"/)
  assert.match(item, /Not configured/)
})

test('token and invite lists share card and responsive table geometry', async () => {
  const [shell, tokenList, inviteList] = await Promise.all([
    read('../src/components/credentials/CredentialListShell.vue'),
    read('../src/components/tokens/TokenList.vue'),
    read('../src/components/invites/InviteList.vue'),
  ])

  for (const source of [tokenList, inviteList]) {
    assert.match(source, /<CredentialListShell/)
    assert.match(source, /class="ak-table"/)
    assert.doesNotMatch(source, /\.ak-list-card\s*\{/)
    assert.doesNotMatch(source, /\.ak-list-head\s*\{/)
    assert.doesNotMatch(source, /\.ak-empty\s*\{/)
    assert.doesNotMatch(source, /\.ak-table thead th\s*\{/)
  }

  assert.match(shell, /padding: 18px var\(--inator-page-card-padding, 20px\)/)
  assert.match(shell, /@media \(max-width: 1180px\)/)
  assert.match(shell, /@media \(max-width: 640px\)/)
  assert.match(shell, /grid-template-columns: minmax\(0, 1fr\) auto auto/)
  assert.match(shell, /role="status"/)
  assert.match(shell, /:aria-busy="loading \|\| undefined"/)

  assert.match(tokenList, /max-width: 480px/)
  assert.match(inviteList, /max-width: 480px/)
  assert.match(tokenList, /@media \(max-width: 900px\)/)
  assert.match(inviteList, /@media \(max-width: 900px\)/)
})

test('credential modals compose the shared modal primitives', async () => {
  const paths = [
    '../src/components/tokens/CreateTokenModal.vue',
    '../src/components/tokens/TokenRevealModal.vue',
    '../src/components/tokens/RevokeTokenModal.vue',
    '../src/components/invites/GenerateInviteModal.vue',
    '../src/components/invites/InviteRevealModal.vue',
    '../src/components/invites/RevokeInviteModal.vue',
  ]
  const sources = await Promise.all(paths.map(read))

  for (const source of sources) {
    assert.match(source, /<ModalCard/)
    assert.match(source, /<ModalFooter/)
    assert.doesNotMatch(source, /<n-modal/)
    assert.doesNotMatch(source, /class="ak-modal(?:\s+ak-modal-narrow)?"/)
    assert.doesNotMatch(source, /\.ak-modal\s*\{/)
  }

  assert.match(sources[0], /<FormField label="Name">/)
  assert.match(sources[0], /:maxlength="128"/)
  assert.match(sources[0], /<FormField label="Expires in" group>/)
  assert.match(sources[2], /<FormField :label="`Type \$\{confirmWord\} to confirm`">/)
  assert.match(sources[3], /<FormField label="For" optional>/)
  assert.match(sources[3], /:maxlength="128"/)
  assert.match(sources[3], /<FormField label="Expires in" group>/)
  assert.match(sources[1], /<slot name="quickStart">/)
  assert.match(sources[1], /:mask-closable="false"/)
})

test('credential mutation modals lock dismissal and controls while loading', async () => {
  const [createToken, generateInvite, revokeToken, revokeInvite] = await Promise.all([
    read('../src/components/tokens/CreateTokenModal.vue'),
    read('../src/components/invites/GenerateInviteModal.vue'),
    read('../src/components/tokens/RevokeTokenModal.vue'),
    read('../src/components/invites/RevokeInviteModal.vue'),
  ])

  for (const source of [createToken, generateInvite, revokeToken, revokeInvite]) {
    assert.match(source, /<ModalCard[\s\S]*:busy="loading"/)
    assert.match(
      source,
      /<SoftButton :disabled="loading" @click="\$emit\('close'\)">Cancel<\/SoftButton>/,
    )
  }

  for (const source of [createToken, generateInvite]) {
    assert.match(source, /<n-input[\s\S]*:disabled="loading"/)
    assert.match(source, /<SegmentedPicker[\s\S]*:disabled="loading"/)
  }
  assert.match(revokeToken, /<n-input[\s\S]*:disabled="loading"/)
})

test('credential time, URL and clipboard behavior share one helper', async () => {
  const [helper, tokenList, inviteList, tokenReveal, inviteReveal, revokeToken, revokeInvite] = await Promise.all([
    read('../src/components/credentials/credentialUtils.ts'),
    read('../src/components/tokens/TokenList.vue'),
    read('../src/components/invites/InviteList.vue'),
    read('../src/components/tokens/TokenRevealModal.vue'),
    read('../src/components/invites/InviteRevealModal.vue'),
    read('../src/components/tokens/RevokeTokenModal.vue'),
    read('../src/components/invites/RevokeInviteModal.vue'),
  ])

  assert.match(helper, /export function formatCredentialTime/)
  assert.match(helper, /\(\?:Z\|\[\+-\]\\d\{2\}:\?\\d\{2\}\)\$/)
  assert.match(helper, /return 'expired'/)
  assert.match(helper, /return 'soon'/)
  assert.match(helper, /replace\(\/\\\/\+\$\/, ''\)/)
  assert.match(helper, /encodeURIComponent\(code\)/)
  assert.match(helper, /export function useCredentialClipboard/)
  assert.match(helper, /clearTimeout\(resetTimer\)/)
  assert.match(helper, /onScopeDispose\(reset\)/)

  for (const source of [tokenList, inviteList, revokeToken, revokeInvite]) {
    assert.match(source, /formatCredentialTime/)
  }
  for (const source of [inviteList, tokenReveal, inviteReveal]) {
    assert.match(source, /useCredentialClipboard/)
    assert.doesNotMatch(source, /navigator\.clipboard\.writeText/)
  }
  assert.match(inviteList, /buildInviteShareUrl/)
  assert.match(inviteReveal, /buildInviteShareUrl/)
  assert.match(inviteList, /void copy\(inv\.code, 'code'\)\s+emit\('copy-code', inv\.code\)/)
  assert.match(inviteList, /void copy\(url, 'link'\)\s+emit\('copy-link', url\)/)
})

test('settings documentation keeps shared credential cards in canonical order', async () => {
  const docs = await read('../docs/settings.md')

  assert.match(
    docs,
    /`AccountSettingsCard`, then\s+`TokenList`, then `InviteList`[\s\S]*app-specific `SettingsSection` blocks after them/,
  )
})

test('credential controller documentation keeps endpoints and permissions injected', async () => {
  const docs = await read('../docs/data-controllers.md')

  assert.match(docs, /Every network method is injected by the application/)
  assert.match(docs, /Applications still own permission checks and rendering/)
  assert.match(docs, /successful mutation remains `applied` when its follow-up refresh fails/)
  assert.match(docs, /`clear\(\)` aborts pending work and erases list, modal, error, and reveal state/)
})
