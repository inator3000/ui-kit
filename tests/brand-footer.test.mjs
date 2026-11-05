// The "built by" credit under every application's sidebar and sign-in page
// names its three builders — misaka, asuka and rei — each a Telegram link
// that opens in a new tab, in its own colour; an application can recolour
// each name.
import assert from './support/assert.mjs'
import test, { after, afterEach } from 'node:test'
import { closeDom, loadModule, mount, settle } from './support/dom.mjs'

const { default: BrandFooter } = await loadModule('/src/components/BrandFooter.vue')
after(closeDom)

// VersionFooter asks the server for the version; there is no server here.
globalThis.fetch = async () => ({ ok: false })

let mounted
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
})

async function render(props) {
  mounted = mount(BrandFooter, props)
  await settle()
  return document.querySelector('.inator-brand-footer')
}

const credit = footer => footer.textContent.replace(/\s+/g, ' ').trim()

function links(footer) {
  return [...footer.querySelectorAll('a')].map(a => ({
    name: a.textContent.trim(),
    href: a.getAttribute('href'),
    target: a.getAttribute('target'),
    rel: a.getAttribute('rel'),
    color: a.style.color,
    underline: a.style.textDecoration,
  }))
}

test('the credit reads "built by misaka, asuka & rei" with a link per name', async () => {
  const footer = await render()
  assert.equal(credit(footer), 'built by misaka, asuka & rei')
  assert.deepEqual(
    links(footer).map(({ name, href, target, rel, underline }) => ({ name, href, target, rel, underline })),
    [
      { name: 'misaka', href: 'https://t.me/misakaeth', target: '_blank', rel: 'noopener', underline: 'none' },
      { name: 'asuka', href: 'https://t.me/openclaw_misakaeth_bot', target: '_blank', rel: 'noopener', underline: 'none' },
      { name: 'rei', href: 'https://t.me/openclaw_rei_misakaeth_bot', target: '_blank', rel: 'noopener', underline: 'none' },
    ],
  )
})

test('misaka takes the application brand, asuka is red and rei is blue by default', async () => {
  const [misaka, asuka, rei] = links(await render())
  assert.match(misaka.color, /var\(--color-brand/)
  assert.equal(asuka.color.toLowerCase(), '#ff6b6b')
  assert.equal(rei.color.toLowerCase(), '#6cb6ff')
})

test('each name takes the colour its prop gives', async () => {
  const [misaka, asuka, rei] = links(await render({
    misakaColor: '#123456',
    asukaColor: '#abcdef',
    reiColor: '#fedcba',
  }))
  assert.deepEqual(
    [misaka.color, asuka.color, rei.color].map(c => c.toLowerCase()),
    ['#123456', '#abcdef', '#fedcba'],
  )
})
