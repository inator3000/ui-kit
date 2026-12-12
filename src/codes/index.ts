// @inator3000/ui-kit/codes: QR codes drawn locally (lean-qr) and a camera scanner
// (the browser's BarcodeDetector, jsQR where there is none). An entry of its
// own, so an application loads them, and the two libraries, only where it
// shows one; lean-qr and jsqr are the application's to install.
export { default as QrCode } from './QrCode.vue'
export { default as CodeScanner, type ScannedCode } from './CodeScanner.vue'
export { qrMatrix, qrPath, qrPixels, qrPng, qrSvg, type QrMatrix, type QrOptions } from './qr'
export {
  createCodeDetector,
  type CodeDetector,
  type CodeDetectorOptions,
  type CodePoint,
  type CodeSource,
  type DetectedCode,
} from './detector'
export {
  CameraError,
  cameraPrecheck,
  listCameras,
  openCamera,
  rememberCamera,
  rememberedCamera,
  stopStream,
  type CameraChoice,
  type CameraProblem,
} from './camera'
