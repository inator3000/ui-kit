// Moved to the clean layer (src/v2/composables); the root's photo components and the application-facing exports read it from here as before. The transport parameter is structural (`ImageTransport`): the kit's `ApiClient` fits as it is.
export {
  createAuthedImages,
  useAuthedImage,
  useOwnedObjectUrl,
  type AuthedImages,
  type AuthedImagesOptions,
  type ImageTransport,
} from '../v2/composables/useAuthedImage'
