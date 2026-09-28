import {
  createInatorApiContext,
  openEventStream,
  type ApiRequestOptions,
  type EventStream,
} from '../../src/api'

// The application's own transport opens a stream as it is.
const { transport } = createInatorApiContext({ baseUrl: '/api', storageNamespace: 'typeinator' })
const stream: EventStream = openEventStream(transport.request, '/jobs/1/events', (data: unknown) => {
  void data
})
stream.abort()

// So does a generic app-local wrapper around it, as steaminator3000 has.
async function request<T>(path: string, options: ApiRequestOptions = {}): Promise<T> {
  return transport.request<T>(path, options)
}
openEventStream(request, '/accounts/1/events', () => {}, {
  reconnect: true,
  shouldReconnect: () => true,
  onResync: () => {},
  onConnectionChange: (connected: boolean) => void connected,
  reportError: false,
})

// @ts-expect-error a request must resolve to the raw Response
openEventStream(async (_path: string) => 'text', '/jobs/2/events', () => {})
