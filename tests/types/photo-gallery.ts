import { h, ref } from 'vue'
import {
  PHOTO_ACCEPT,
  PhotoGallery,
  createAuthedImages,
  useAuthedImage,
  useOwnedObjectUrl,
  type AuthedImages,
  type PhotoGalleryPhoto,
  type PhotoGalleryUpload,
} from '../../src/v2'
import { createInatorApiContext } from '../../src/api'

// An application loads its images through its own transport and maps its
// API's photos onto the gallery's.
const { transport } = createInatorApiContext({ storageNamespace: 'thinginator' })
const images: AuthedImages = createAuthedImages(transport, { baseUrl: '/api', maxCached: 120 })

const photos: PhotoGalleryPhoto[] = [
  {
    id: '019f0000-0000-7000-8000-000000000101',
    thumbnailUrl: '/api/things/t/photos/a/thumbnail',
    originalUrl: '/api/things/t/photos/a/original',
    name: 'IMG_0001.jpg',
    sizeBytes: 2_400_000,
    width: 1600,
    height: 1200,
    alt: null,
  },
  // Only the id and a thumbnail are required.
  { id: 'b', thumbnailUrl: '/api/things/t/photos/b/thumbnail' },
]
const uploads: PhotoGalleryUpload[] = [
  { name: 'a.jpg', state: 'done' },
  { name: 'b.jpg', state: 'failed', error: 'The file is larger than 25 MB.' },
]

const gallery = h(PhotoGallery, {
  photos,
  cover: 'b',
  max: 20,
  accept: PHOTO_ACCEPT,
  images,
  title: 'Photos',
  label: 'Server shelf',
  readonly: false,
  loading: false,
  error: '',
  uploads,
  busy: false,
  actionError: '',
  onUpload: (files: File[]) => files,
  onDelete: (photo: PhotoGalleryPhoto) => photo.id,
  onSetCover: (photo: PhotoGalleryPhoto) => photo.id,
})

// Public image URLs need no source.
const plain = h(PhotoGallery, { photos })

// @ts-expect-error a photo needs a thumbnail
const noThumbnail = h(PhotoGallery, { photos: [{ id: 'a' }] })

// @ts-expect-error an upload's state is one of the four
const badUpload: PhotoGalleryUpload = { name: 'a.jpg', state: 'sent' }

const thumb: string = useAuthedImage(images, '/api/things/t/photos/a/thumbnail').value
const original: string = useOwnedObjectUrl(null, ref<string | null>(null)).value
images.clear()

void [gallery, plain, noThumbnail, badUpload, thumb, original]
