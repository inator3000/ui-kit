// Sample photos for the documentation's photo examples, drawn on a canvas
// so the site ships no image files: a gradient with its number and a
// bright corner where a film stamps its date.
const HUES = [30, 200, 140, 280, 340, 60, 170]

export interface SamplePhoto {
  id: string
  thumbnailUrl: string
  originalUrl: string
  name: string
  sizeBytes: number
  width: number
  height: number
}

function picture(index: number, [width, height]: readonly [number, number], longest: number): string {
  const canvas = document.createElement('canvas')
  const scale = longest / Math.max(width, height)
  canvas.width = Math.round(width * scale)
  canvas.height = Math.round(height * scale)
  const context = canvas.getContext('2d')
  if (!context) return ''
  const gradient = context.createLinearGradient(0, 0, canvas.width, canvas.height)
  const hue = HUES[index % HUES.length] ?? 30
  gradient.addColorStop(0, `hsl(${hue} 45% 62%)`)
  gradient.addColorStop(1, `hsl(${hue + 30} 40% 30%)`)
  context.fillStyle = gradient
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.fillStyle = 'rgba(255,255,255,0.85)'
  context.font = `700 ${Math.round(Math.min(canvas.width, canvas.height) / 3)}px sans-serif`
  context.textAlign = 'center'
  context.textBaseline = 'middle'
  context.fillText(String(index + 1), canvas.width / 2, canvas.height / 2)
  context.fillStyle = '#ff9a3d'
  context.font = `700 ${Math.round(canvas.height / 14)}px monospace`
  context.textAlign = 'right'
  context.textBaseline = 'bottom'
  context.fillText("'87 6 14", canvas.width - 16, canvas.height - 12)
  return canvas.toDataURL('image/jpeg', 0.85)
}

/** `count` photos of varied shapes, the thumbnail 480px on its long side and the original 1600px. */
export function samplePhotos(count: number, prefix = 'p'): SamplePhoto[] {
  const shapes: readonly (readonly [number, number])[] = [[1600, 1200], [1200, 1600], [1600, 900], [1600, 1200], [1000, 1000], [1600, 1200], [1200, 1600]]
  return Array.from({ length: count }, (_, index) => {
    const shape = shapes[index % shapes.length] ?? [1600, 1200]
    return {
      id: `${prefix}${index}`,
      thumbnailUrl: picture(index, shape, 480),
      originalUrl: picture(index, shape, 1600),
      name: `IMG_20${String(index + 41).padStart(2, '0')}.jpg`,
      sizeBytes: 1_800_000 + index * 310_000,
      width: shape[0],
      height: shape[1],
    }
  })
}
