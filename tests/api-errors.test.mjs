import assert from './support/assert.mjs'
import test from 'node:test'

import {
  ApiError,
  apiErrorCode,
  errorMessage,
  hasApiStatus,
  isAbortFailure,
  isAuthenticationFailure,
  isAuthorizationFailure,
  isClientFailure,
  isConflictFailure,
  isNetworkFailure,
  isNotFoundFailure,
  isServerFailure,
  isTimeoutFailure,
  isWorkspaceReadOnlyFailure,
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
    'Couldn’t reach the service. Check the connection and try again.',
  )
  assert.equal(
    requestFailureMessage(new DOMException('cancelled', 'AbortError'), 'Load failed'),
    'Load failed',
  )
})

// Familyinator audit 2026-10-22 (C-P3-8): a page that could not reach the
// server said "Couldn’t reach the service. Failed to fetch", the browser's
// words for it. Each runtime has its own; none of them is shown.
test('a request that never reached the server reads the same in every browser, without its words', () => {
  for (const words of [
    'Failed to fetch',
    'NetworkError when attempting to fetch resource.',
    'Load failed',
    'Network request failed',
  ]) {
    const error = new TypeError(words)
    assert.equal(isNetworkFailure(error), true, words)
    assert.equal(
      requestFailureMessage(error, 'Couldn’t load the person.'),
      'Couldn’t reach the service. Check the connection and try again.',
      words,
    )
  }
  // A server's own answer is still what it says, and a 5xx stays hidden.
  assert.equal(requestFailureMessage(apiError(404, 'Person not found'), 'Load failed'), 'Person not found')
  assert.equal(
    requestFailureMessage(apiError(502, 'Bad Gateway'), 'Load failed'),
    'The service is temporarily unavailable. Try again in a moment.',
  )
  // A TypeError from application code is not a network failure.
  assert.equal(isNetworkFailure(new TypeError('Cannot read properties of undefined')), false)
  assert.equal(isNetworkFailure(new Error('Failed to fetch')), false)
})

test('a network failure takes the application\'s own copy when it gives one', () => {
  const offline = new TypeError('Failed to fetch')
  assert.equal(
    requestFailureMessage(offline, 'Fallback', { unreachable: 'You are offline.' }),
    'You are offline.',
  )
  // An application's unreachable prefix was written to stand before the
  // browser's words; it now stands alone.
  assert.equal(
    requestFailureMessage(offline, 'Fallback', { unreachablePrefix: 'Couldn’t reach the service. Your session is preserved.' }),
    'Couldn’t reach the service. Your session is preserved.',
  )
  assert.equal(
    requestFailureMessage(offline, 'Fallback', { unreachablePrefix: '' }),
    'Couldn’t reach the service. Check the connection and try again.',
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

test('apiErrorCode reads the code of the canonical error body and nothing else', () => {
  const canonical = { detail: { code: 'send_job_not_found', message: 'Send job is gone', params: {} } }
  const failure = new ApiError(new Response(null, { status: 404 }), 'Send job is gone', canonical, 'GET')
  assert.equal(apiErrorCode(failure), 'send_job_not_found')

  // FastAPI's own `{"detail": "Not Found"}`, a validation list, no body, a
  // code that is not a string: no code.
  assert.equal(apiErrorCode(apiError(404, 'Not Found')), undefined)
  assert.equal(apiErrorCode(apiError(422, [{ loc: ['body'], msg: 'bad', type: 'value_error' }])), undefined)
  assert.equal(apiErrorCode(new ApiError(new Response(null, { status: 502 }), '', null, 'GET')), undefined)
  assert.equal(apiErrorCode(apiError(409, { code: 7, message: 'numeric' })), undefined)
  // A failure that never reached the server has none either.
  assert.equal(apiErrorCode(new TypeError('Failed to fetch')), undefined)
  assert.equal(apiErrorCode({ body: canonical }), undefined)
})

// backend-kit's `get_workspace_operation` refuses a viewer's change with this
// body; its message is the server's words, not the user's.
function refusal(status, code) {
  const detail = { code, message: 'Workspace role does not permit this operation', params: {} }
  return new ApiError(
    new Response(JSON.stringify({ detail }), { status, headers: { 'Content-Type': 'application/json' } }),
    detail.message,
    { detail },
    'PATCH',
  )
}

test('a change refused for a view-only workspace role reads in plain words', () => {
  const readOnly = refusal(403, 'workspace_read_only')
  assert.equal(isWorkspaceReadOnlyFailure(readOnly), true)
  assert.equal(requestFailureMessage(readOnly, 'Save failed'), 'You can view this workspace but not edit it.')
  assert.equal(
    requestFailureMessage(readOnly, 'Save failed', { readOnly: 'Only an editor can change this.' }),
    'Only an editor can change this.',
  )
})

test('another refusal keeps the server\'s words', () => {
  for (const other of [refusal(403, 'workspace_owner_required'), refusal(404, 'workspace_read_only'), apiError(403, 'Forbidden')]) {
    assert.equal(isWorkspaceReadOnlyFailure(other), false)
    assert.equal(requestFailureMessage(other, 'Save failed'), other.detail)
  }
})
