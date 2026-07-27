import assert from 'node:assert/strict'
import test from 'node:test'

import {
  ApiError,
  errorMessage,
  hasApiStatus,
  isAbortFailure,
  isAuthenticationFailure,
  isAuthorizationFailure,
  isClientFailure,
  isConflictFailure,
  isNotFoundFailure,
  isServerFailure,
  isTimeoutFailure,
  requestFailureMessage,
} from '../dist/api.js'

function apiError(status, detail = 'Request failed') {
  return new ApiError(
    new Response(JSON.stringify({ detail }), {
      status,
      headers: { 'Content-Type': 'application/json' },
    }),
    detail,
    { detail },
    'GET',
  )
}

test('error status classifiers keep authentication and authorization distinct', () => {
  const unauthorized = apiError(401, 'Invalid credentials')
  const forbidden = apiError(403, 'Insufficient role')
  const missing = apiError(404)
  const conflict = apiError(409)
  const unavailable = apiError(503)

  assert.equal(isAuthenticationFailure(unauthorized), true)
  assert.equal(isAuthorizationFailure(unauthorized), false)
  assert.equal(isAuthenticationFailure(forbidden), false)
  assert.equal(isAuthorizationFailure(forbidden), true)
  assert.equal(isClientFailure(unauthorized), true)
  assert.equal(isClientFailure(forbidden), true)
  assert.equal(isNotFoundFailure(missing), true)
  assert.equal(isConflictFailure(conflict), true)
  assert.equal(isServerFailure(unavailable), true)
  assert.equal(hasApiStatus(conflict, 409), true)
  assert.equal(hasApiStatus(new TypeError('offline'), 409), false)
})

test('abort and timeout classifiers work with cross-realm-shaped errors', () => {
  const timeout = new DOMException('deadline', 'TimeoutError')
  const abort = new DOMException('cancelled', 'AbortError')

  assert.equal(isTimeoutFailure(timeout), true)
  assert.equal(isTimeoutFailure({ name: 'TimeoutError' }), true)
  assert.equal(isTimeoutFailure(abort), false)
  assert.equal(isAbortFailure(abort), true)
  assert.equal(isAbortFailure({ name: 'AbortError' }), true)
  assert.equal(isAbortFailure(new Error('network')), false)
})

test('error messages preserve expected details and mask infrastructure failures', () => {
  assert.equal(errorMessage(apiError(422, 'Field required'), 'Save failed'), 'Field required')
  assert.equal(errorMessage(new Error('Socket closed'), 'Save failed'), 'Socket closed')
  assert.equal(errorMessage('Plain failure', 'Save failed'), 'Plain failure')
  assert.equal(errorMessage(null, 'Save failed'), 'Save failed')

  assert.equal(
    requestFailureMessage(apiError(422, 'Field required'), 'Save failed'),
    'Field required',
  )
  assert.equal(
    requestFailureMessage(apiError(503, 'Database host leaked here'), 'Load failed'),
    'The service is temporarily unavailable. Try again in a moment.',
  )
  assert.equal(
    requestFailureMessage(new DOMException('deadline', 'TimeoutError'), 'Load failed'),
    'The service took too long to respond. Try again.',
  )
  assert.equal(
    requestFailureMessage(new TypeError('fetch failed'), 'Load failed'),
    'Couldn’t reach the service. fetch failed',
  )
  assert.equal(
    requestFailureMessage(new DOMException('cancelled', 'AbortError'), 'Load failed'),
    'Load failed',
  )
})

test('request failure messages allow application copy without changing classification', () => {
  assert.equal(
    requestFailureMessage(apiError(500), 'Fallback', {
      serviceUnavailable: 'Maintenance in progress.',
    }),
    'Maintenance in progress.',
  )
  assert.equal(
    requestFailureMessage(new DOMException('deadline', 'TimeoutError'), 'Fallback', {
      timeout: 'Session check timed out.',
    }),
    'Session check timed out.',
  )
  assert.equal(
    requestFailureMessage(new TypeError('offline'), 'Fallback', {
      unreachablePrefix: '',
    }),
    'offline',
  )
})
