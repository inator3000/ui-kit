// The photo components' own glyphs, drawn inline (v2 depends on nothing but
// Vue): 24px outline strokes in the current colour. An application's
// actions bring their own (`PhotoViewerAction.icon`).
import { h, type FunctionalComponent } from 'vue'

function glyph(name: string, paths: string[], width = 1.8): FunctionalComponent {
  const component: FunctionalComponent = () => h('svg', {
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    'stroke-width': width,
    'stroke-linecap': 'round',
    'stroke-linejoin': 'round',
    'aria-hidden': 'true',
  }, paths.map(d => h('path', { d })))
  component.displayName = name
  return component
}

export const PhotoChevronBackGlyph = glyph('PhotoChevronBackGlyph', ['M14.5 5.5 8 12l6.5 6.5'], 2)
export const PhotoChevronForwardGlyph = glyph('PhotoChevronForwardGlyph', ['M9.5 5.5 16 12l-6.5 6.5'], 2)
export const PhotoCloseGlyph = glyph('PhotoCloseGlyph', ['M6 6l12 12M18 6 6 18'])
export const PhotoPlusGlyph = glyph('PhotoPlusGlyph', ['M12 5v14M5 12h14'])
export const PhotoMinusGlyph = glyph('PhotoMinusGlyph', ['M5 12h14'])
export const PhotoFitGlyph = glyph('PhotoFitGlyph', ['M4 9V6a2 2 0 0 1 2-2h3M15 4h3a2 2 0 0 1 2 2v3M20 15v3a2 2 0 0 1-2 2h-3M9 20H6a2 2 0 0 1-2-2v-3'])
export const PhotoInfoGlyph = glyph('PhotoInfoGlyph', ['M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z', 'M12 11v5', 'M12 8h.01'])
export const PhotoMoreGlyph = glyph('PhotoMoreGlyph', ['M5 12h.01M12 12h.01M19 12h.01'], 3)
export const PhotoImageGlyph = glyph('PhotoImageGlyph', ['M5 4h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z', 'M3 16l5-5 4 4 3-3 6 6', 'M15.5 8.5h.01'])
export const PhotoDocumentGlyph = glyph('PhotoDocumentGlyph', ['M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z', 'M14 3v5h5M9 13h6M9 17h6'])
export const PhotoImagesGlyph = glyph('PhotoImagesGlyph', ['M7 7h13a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1z', 'M3 15V5a1 1 0 0 1 1-1h12', 'M6 17l4-4 3 3 2-2 6 5', 'M16 11h.01'])
export const PhotoCameraGlyph = glyph('PhotoCameraGlyph', ['M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z', 'M12 17a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z'])
export const PhotoDownloadGlyph = glyph('PhotoDownloadGlyph', ['M12 4v11M7.5 10.5 12 15l4.5-4.5', 'M4 17v2a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-2'])
export const PhotoStarGlyph = glyph('PhotoStarGlyph', ['M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1.1 5.9L12 16.9l-5.3 2.8 1.1-5.9L3.5 9.7l5.9-.8z'])
export const PhotoTrashGlyph = glyph('PhotoTrashGlyph', ['M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3'])
