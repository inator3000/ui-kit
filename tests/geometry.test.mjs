import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'

test('shared page cards own responsive padding and header-to-body rhythm', async () => {
  const css = await readFile(new URL('../dist/index.css', import.meta.url), 'utf8')

  assert.match(css, /--inator-page-card-padding:20px/)
  assert.match(css, /@media \((?:max-width:767px|width<=767px)\)\{:root\{[^}]*--inator-page-card-padding:16px/)
  assert.match(css, /--inator-page-card-content-gap:14px/)
  assert.match(css, /\.inator-page-card\{[^}]*padding:var\(--inator-page-card-padding,20px\)/)
  assert.match(css, /\.inator-page-card__body\{[^}]*margin-top:var\(--inator-page-card-content-gap,14px\)/)
  assert.match(
    css,
    /\.inator-section-header:not\(\.inator-section-header--flush\)\{[^}]*padding:14px var\(--inator-page-card-padding,20px\)/,
  )
  assert.match(css, /\.inator-page-card--overflow-visible\{overflow:visible\}/)
})

test('page headers reserve the canonical desktop rhythm and collapse it on mobile', async () => {
  const [css, source] = await Promise.all([
    readFile(new URL('../dist/index.css', import.meta.url), 'utf8'),
    readFile(new URL('../src/components/PageHeader.vue', import.meta.url), 'utf8'),
  ])

  assert.match(css, /--inator-page-header-min-height:56\.7px/)
  assert.match(
    css,
    /\.ak-page-header__copy[^,{]*\{[^}]*min-height:var\(--inator-page-header-min-height,56\.7px\)/,
  )
  assert.match(
    css,
    /@media \((?:max-width:767px|width<=767px)\)\{[\s\S]*?\.ak-page-header__copy[^}]*\{[^}]*min-height:0/,
  )
  assert.match(source, /v-if="subtitle\.trim\(\) \|\| \$slots\.subtitle"/)
})

test('shared settings surfaces consume the canonical card inset', async () => {
  const css = await readFile(new URL('../dist/index.css', import.meta.url), 'utf8')

  assert.match(css, /\.ak-account-settings\[[^\]]+\]\{[^}]*padding:18px var\(--inator-page-card-padding,20px\)/)
  assert.match(css, /\.ak-settings-section__header\[[^\]]+\]\{[^}]*padding:17px var\(--inator-page-card-padding,20px\)/)
  assert.match(css, /\.ak-settings-section__body--padded\[[^\]]+\]\{[^}]*padding:18px var\(--inator-page-card-padding,20px\)/)
  assert.match(css, /\.ak-settings-row\[[^\]]+\]\{[^}]*padding:14px var\(--inator-page-card-padding,20px\)/)
  assert.match(css, /\.ak-list-head\[[^\]]+\]\{[^}]*padding:18px var\(--inator-page-card-padding,20px\)/)
  assert.match(css, /\.ak-empty\[[^\]]+\]\{[^}]*padding:14px var\(--inator-page-card-padding,20px\)/)
  assert.match(css, /\.ak-list-card\[[^\]]+\] \.ak-table thead th\{[^}]*padding:10px var\(--inator-page-card-padding,20px\)/)
  assert.match(css, /\.ak-list-card\[[^\]]+\] \.ak-table tbody td\{[^}]*padding:12px var\(--inator-page-card-padding,20px\)/)

  // Token/invite tables retain their independent compaction breakpoints.
  assert.match(css, /@media \((?:max-width:1180px|width<=1180px)\)/)
  assert.match(css, /@media \((?:max-width:640px|width<=640px)\)/)
  assert.match(css, /grid-template-columns:minmax\(0,1fr\) auto auto/)
})

test('token and invite list sources both use the shared card inset', async () => {
  const shell = await readFile(
    new URL('../src/components/credentials/CredentialListShell.vue', import.meta.url),
    'utf8',
  )
  const lists = await Promise.all([
    readFile(new URL('../src/components/tokens/TokenList.vue', import.meta.url), 'utf8'),
    readFile(new URL('../src/components/invites/InviteList.vue', import.meta.url), 'utf8'),
  ])

  assert.match(shell, /padding: 18px var\(--inator-page-card-padding, 20px\)/)
  assert.match(shell, /padding: 10px var\(--inator-page-card-padding, 20px\)/)
  assert.match(shell, /padding: 12px var\(--inator-page-card-padding, 20px\)/)
  for (const source of lists) {
    assert.match(source, /<CredentialListShell/)
  }
})

test('token and invite cards keep mobile actions beside titles and compact empty rows', async () => {
  const shell = await readFile(
    new URL('../src/components/credentials/CredentialListShell.vue', import.meta.url),
    'utf8',
  )

  assert.match(shell, /class="ak-list-action"/)
  assert.match(shell, /grid-template-areas:\s*\n\s*'title action'\s*\n\s*'subtitle subtitle'/)
  assert.match(shell, /\.ak-list-sub \{ max-width: none; \}/)
  assert.match(shell, /\.ak-empty \{\s*\n\s*min-height: 0;\s*\n\s*padding: 14px var\(--inator-page-card-padding, 16px\);/)
  assert.match(shell, /color: var\(--color-text-mute, #a0a0a8\);\s*\n\s*font-weight: 400;/)
})

test('token and invite lists keep metadata intact and collapse to identity rows on mobile', async () => {
  const shell = await readFile(
    new URL('../src/components/credentials/CredentialListShell.vue', import.meta.url),
    'utf8',
  )
  const sources = await Promise.all([
    readFile(new URL('../src/components/tokens/TokenList.vue', import.meta.url), 'utf8'),
    readFile(new URL('../src/components/invites/InviteList.vue', import.meta.url), 'utf8'),
  ])

  for (const source of sources) {
    assert.doesNotMatch(source, /table-layout: fixed/)
    assert.match(source, /width: 1%;\s*\n\s*white-space: nowrap;/)
    assert.match(source, /class="ak-row-sub"/)
  }

  assert.match(shell, /\.ak-list-card :deep\(\.ak-table thead\) \{ display: none; \}/)
  assert.match(shell, /grid-template-columns: minmax\(0, 1fr\) auto auto;/)
  assert.match(shell, /\.ak-list-card :deep\(\.ak-meta\) \{[^}]*white-space: nowrap;/)
  assert.match(sources[0], /\.ak-name \{[^}]*width: 100%;[^}]*max-width: 0;[^}]*overflow: hidden;/)
  assert.match(sources[1], /\.ak-for \{[^}]*width: 100%;[^}]*max-width: 0;[^}]*overflow: hidden;/)
  assert.match(sources[0], /\.ak-name-content \{[^}]*width: 100%;[^}]*max-width: 480px;/)
  assert.match(sources[1], /\.ak-for-content \{[^}]*width: 100%;[^}]*max-width: 480px;/)

  const inviteCode = await readFile(
    new URL('../src/components/invites/InviteCodeChip.vue', import.meta.url),
    'utf8',
  )
  assert.match(inviteCode, /\.ak-code-chip \{[^}]*white-space: nowrap;/)
})

test('revoke invite keeps its dates below the invite name like revoke token', async () => {
  const source = await readFile(
    new URL('../src/components/invites/RevokeInviteModal.vue', import.meta.url),
    'utf8',
  )

  assert.match(
    source,
    /<div class="ak-summary-strong">[^<]+<\/div>\s*<div class="ak-summary-info">\s*created/,
  )
  assert.match(source, /\.ak-summary-info \{\s*\n\s*margin-top: 10px;/)
  assert.match(source, /\.ak-summary-info \{[^}]*font-family: 'JetBrains Mono'/)
})

test('shared button hover fills only run on hover-capable pointers', async () => {
  const css = await readFile(new URL('../dist/index.css', import.meta.url), 'utf8')

  assert.match(
    css,
    /@media \(hover:hover\) and \(pointer:fine\)\{\.ak-action-button[^{}]*:hover:not\(:disabled\)/,
  )
  assert.match(
    css,
    /@media \(hover:hover\) and \(pointer:fine\)\{\.ak-soft-button[^{}]*:hover:not\(:disabled\)/,
  )
  assert.match(css, /\.ak-action-button[^{}]*:active:not\(:disabled\)/)
  assert.match(css, /\.ak-action-button[^{}]*:focus-visible/)
  assert.match(css, /\.ak-soft-button[^{}]*:focus-visible/)
  assert.match(
    css,
    /\.ak-soft-button--quiet[^,{]*\{[^}]*(?:background:0 0|background:transparent)[^}]*(?:border-color:#0000|border-color:transparent)/,
  )
  assert.match(css, /\.ak-soft-button--danger[^,{]*:hover:not\(:disabled\)[^{]*\{[^}]*--color-danger/)

  const softButton = await readFile(new URL('../src/components/SoftButton.vue', import.meta.url), 'utf8')
  const dangerHover = softButton.match(/\.ak-soft-button--danger:hover:not\(:disabled\) \{([\s\S]*?)\n  \}/)?.[1] ?? ''
  assert.doesNotMatch(dangerHover, /--color-brand/)
})

test('small segmented pickers align with compact toolbar controls', async () => {
  const css = await readFile(new URL('../dist/index.css', import.meta.url), 'utf8')
  const source = await readFile(new URL('../src/components/SegmentedPicker.vue', import.meta.url), 'utf8')

  assert.match(source, /size\?: 'small' \| 'medium'/)
  assert.match(source, /size: 'medium'/)
  assert.match(css, /\.inator-segmented-picker--small[^,{]*\{[^}]*padding:3px/)
  assert.match(
    css,
    /\.inator-segmented-picker--small \.inator-segmented-picker__option[^,{]*\{[^}]*min-height:30px/,
  )
})
