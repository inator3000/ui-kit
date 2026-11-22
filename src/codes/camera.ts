// The camera a scanner looks through: opened at the back of a phone unless
// the user chose another, that choice kept in the browser, and every way it
// can fail named, so the page can say what to do about it.

/**
 * Why there is no picture: `insecure` the page is not on HTTPS (browsers give
 * the camera to secure pages only), `unsupported` the browser has no camera
 * API, `denied` the user or the site's policy refused it, `none` no camera
 * is there, `busy` another app holds it, `failed` anything else.
 */
export type CameraProblem = 'insecure' | 'unsupported' | 'denied' | 'none' | 'busy' | 'failed'

export class CameraError extends Error {
  readonly problem: CameraProblem

  constructor(problem: CameraProblem, options?: { cause?: unknown }) {
    super(`Camera unavailable: ${problem}`, options)
    this.name = 'CameraError'
    this.problem = problem
  }
}

export interface CameraChoice {
  id: string
  label: string
}

/** What stops the camera before asking for it, or `null`. */
export function cameraPrecheck(): CameraProblem | null {
  if (typeof window !== 'undefined' && window.isSecureContext === false) return 'insecure'
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) return 'unsupported'
  return null
}

function problemOf(error: unknown): CameraProblem {
  const name = error instanceof Error || error instanceof DOMException ? error.name : ''
  if (name === 'NotAllowedError' || name === 'SecurityError' || name === 'PermissionDeniedError') return 'denied'
  if (name === 'NotFoundError' || name === 'OverconstrainedError' || name === 'DevicesNotFoundError') return 'none'
  if (name === 'NotReadableError' || name === 'AbortError' || name === 'TrackStartError') return 'busy'
  return 'failed'
}

/**
 * A stream from camera `deviceId`, or from the one facing away from the user
 * when none is named. A named camera that is gone (another phone, unplugged)
 * gives way to the default one.
 */
export async function openCamera(deviceId?: string | null): Promise<MediaStream> {
  const before = cameraPrecheck()
  if (before) throw new CameraError(before)
  const size = { width: { ideal: 1280 }, height: { ideal: 720 } }
  const ask = (video: MediaTrackConstraints) => navigator.mediaDevices.getUserMedia({ video, audio: false })
  try {
    return await ask(deviceId ? { ...size, deviceId: { exact: deviceId } } : { ...size, facingMode: { ideal: 'environment' } })
  } catch (error) {
    const problem = problemOf(error)
    if (deviceId && problem === 'none') {
      try {
        return await ask({ ...size, facingMode: { ideal: 'environment' } })
      } catch (again) {
        throw new CameraError(problemOf(again), { cause: again })
      }
    }
    throw new CameraError(problem, { cause: error })
  }
}

/**
 * The cameras there are, named as the browser names them (their names are
 * given only once the camera is allowed; before, `Camera 1`, `Camera 2`…).
 */
export async function listCameras(): Promise<CameraChoice[]> {
  if (!navigator.mediaDevices?.enumerateDevices) return []
  const devices = await navigator.mediaDevices.enumerateDevices()
  return devices
    .filter(device => device.kind === 'videoinput' && device.deviceId)
    .map((device, index) => ({ id: device.deviceId, label: device.label || `Camera ${index + 1}` }))
}

/** The camera this browser chose last under `key`, or `null`. */
export function rememberedCamera(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

export function rememberCamera(key: string, deviceId: string): void {
  try {
    localStorage.setItem(key, deviceId)
  } catch {
    // A private window without storage: chosen for this visit only.
  }
}

/** The camera a stream is from. */
export function streamCamera(stream: MediaStream): string | null {
  return stream.getVideoTracks()[0]?.getSettings().deviceId ?? null
}

export function stopStream(stream: MediaStream | null | undefined): void {
  for (const track of stream?.getTracks() ?? []) track.stop()
}
