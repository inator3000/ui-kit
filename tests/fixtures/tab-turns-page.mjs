import { createApiClient } from '../../dist/api.js'

const client = options => createApiClient({ storageNamespace: 'tabs', browserSession: true, ...options })
window.api = client()
window.anotherClient = client
