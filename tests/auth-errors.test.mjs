// Sign-in and registration failures as SignInForm / SignUpForm show them
// (kits audit 2026-10-12, E2-P2-2 / E2-P2-3): ten applications mapped them by
// hand, one showed "Wrong password" for a 502, two showed "Already taken" for
// a one-letter username. Codes are inator-backend-kit 0.23's.
import assert from './support/assert.mjs'
import test from 'node:test'

import { ApiError, registrationError, retryAfterSeconds, signInError } from '../dist/api.js'

function apiError(status, detail, headers = {}) {
  const body = { detail }
  const response = new Response(JSON.stringify(body), { status, headers })
  const text = typeof detail === 'string' ? detail : detail.message
  return new ApiError(response, text, body, 'POST')
}
const coded = (status, code, message, headers) => apiError(status, { code, message }, headers)

test('sign-in: bad credentials mark the password, by code or by an older backend\'s 401', () => {
  assert.equal(signInError(coded(401, 'invalid_credentials', 'Invalid credentials')), 'wrong-password')
  assert.equal(signInError(apiError(401, 'Invalid credentials')), 'wrong-password')
})

test('sign-in: a server failure is not a wrong password', () => {
  const text = signInError(apiError(502, 'Bad Gateway'))
  assert.notEqual(text, 'wrong-password')
  assert.match(text, /unavailable/i)
  assert.equal(signInError(new TypeError('Failed to fetch')), 'Couldn’t reach the service. Check the connection and try again.')
})

test('sign-in and registration: a rate limit says how long to wait', () => {
  assert.equal(
    signInError(coded(429, 'login_rate_limited', 'Too many login attempts', { 'Retry-After': '30' })),
    'Too many attempts. Try again in 30 seconds.',
  )
  assert.equal(
    registrationError(coded(429, 'registration_rate_limited', 'Too many registration attempts', { 'Retry-After': '600' })),
    'Too many attempts. Try again in 10 minutes.',
  )
  assert.equal(
    registrationError(coded(429, 'invite_failures_exhausted', 'Too many invalid invite codes')),
    'Too many attempts. Try again later.',
  )
})

test('registration: coded failures mark their field', () => {
  assert.equal(registrationError(coded(400, 'username_taken', 'Username already taken')), 'username-taken')
  assert.equal(registrationError(coded(409, 'username_or_email_taken', 'Username or email already registered')), 'username-taken')
  assert.equal(registrationError(coded(400, 'invite_code_invalid', 'Invalid or unavailable invite code')), 'bad-invite')
  assert.equal(registrationError(coded(422, 'password_policy_violation', 'Password too short')), 'weak-password')
})

test('registration: a username of the wrong shape says so instead of "already taken"', () => {
  const message = 'Username must contain between 2 and 64 characters'
  assert.equal(registrationError(coded(422, 'username_invalid', message)), message)
  // An older backend, without a code: shown as it is, not guessed from the word "username".
  assert.equal(registrationError(apiError(422, message)), message)
})

test('registration: an older backend\'s fixed texts still mark their field', () => {
  assert.equal(registrationError(apiError(400, 'Username already taken')), 'username-taken')
  assert.equal(registrationError(apiError(409, 'Username or email already registered')), 'username-taken')
  assert.equal(registrationError(apiError(400, 'Invalid or unavailable invite code')), 'bad-invite')
})

test('retryAfterSeconds reads seconds and HTTP dates', () => {
  const now = Date.parse('2026-10-12T03:00:00Z')
  assert.equal(retryAfterSeconds(coded(429, 'x', 'x', { 'Retry-After': '12' }), now), 12)
  assert.equal(retryAfterSeconds(coded(429, 'x', 'x', { 'Retry-After': 'Mon, 12 Oct 2026 03:01:00 GMT' }), now), 60)
  assert.equal(retryAfterSeconds(coded(429, 'x', 'x', { 'Retry-After': 'soon' }), now), null)
  assert.equal(retryAfterSeconds(new Error('x')), null)
})
