// The ntfy part of Settings → Notifications that is not a component: backend-kit's
// limits and the random topic Generate fills in.

/** backend-kit's limits on a topic URL and an access token. */
export const NTFY_URL_MAX_LENGTH = 512
export const NTFY_TOKEN_MAX_LENGTH = 256
const TOPIC_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'

/** `https://ntfy.sh/` and 24 random letters and digits: a topic nobody guesses. */
export function generateNtfyTopicUrl(server = 'https://ntfy.sh'): string {
  const bytes = crypto.getRandomValues(new Uint8Array(24))
  // 62 does not divide 256; the slight bias leaves well over 128 bits.
  const topic = Array.from(bytes, byte => TOPIC_ALPHABET[byte % TOPIC_ALPHABET.length]).join('')
  return `${server.replace(/\/+$/, '')}/${topic}`
}
