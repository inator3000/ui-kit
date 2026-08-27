import { computed, type CSSProperties, type Ref } from 'vue'

export const viewportHeightStyle: CSSProperties = {
  height: '100dvh',
  maxHeight: '100dvh',
  minHeight: '0',
}

export const desktopLayoutStyle: CSSProperties = {
  ...viewportHeightStyle,
  overflow: 'hidden',
  position: 'relative',
}

export const siderContentStyle: CSSProperties = {
  ...viewportHeightStyle,
  overflow: 'hidden',
}

export const siderFrameStyle: CSSProperties = {
  ...viewportHeightStyle,
  overflow: 'visible',
  position: 'relative',
  zIndex: '20',
}

export const menuScrollStyle: CSSProperties = {
  flex: '1',
  minHeight: '0',
  overflowY: 'auto',
  overflowX: 'hidden',
  display: 'flex',
  flexDirection: 'column',
  WebkitOverflowScrolling: 'touch',
}

export const mainMenuStyle: CSSProperties = { flex: '0 0 auto' }

export const bottomNavStyle: CSSProperties = {
  marginTop: 'auto',
  flexShrink: '0',
}

export const mobileDrawerBodyContentStyle: CSSProperties = {
  ...siderContentStyle,
  boxSizing: 'border-box',
  padding: '0',
}

export const mobileContentFrameStyle: CSSProperties = {
  flex: '1',
  minHeight: '0',
  position: 'relative',
}

/** Keeps page and full-surface geometry identical across desktop and mobile shells. */
export function useAppContentLayout(
  surfaceContent: Readonly<Ref<boolean>>,
  contentMaxWidth: Readonly<Ref<number | string | undefined>>,
) {
  const desktopContentStyle = computed<CSSProperties>(() => ({
    padding: surfaceContent.value ? '0' : '24px',
    height: surfaceContent.value ? '100%' : undefined,
    maxHeight: surfaceContent.value ? '100%' : undefined,
    minWidth: '0',
    minHeight: '0',
    position: 'relative',
    zIndex: '0',
    overflow: surfaceContent.value ? 'hidden' : undefined,
    background: 'var(--inator-app-content-background, #18181c)',
  }))

  /** Gives Naive UI's internal scrollbar content a definite surface height. */
  const desktopContentBodyStyle = computed<CSSProperties | undefined>(() => surfaceContent.value
    ? {
        display: 'flex',
        width: '100%',
        height: '100%',
        minWidth: '0',
        minHeight: '0',
        overflow: 'hidden',
      }
    : undefined)

  const contentFrameStyle = computed<CSSProperties>(() => surfaceContent.value
    ? {
        width: '100%',
        height: '100%',
        minWidth: '0',
        minHeight: '0',
        overflow: 'hidden',
      }
    : {
        maxWidth: typeof contentMaxWidth.value === 'number'
          ? `${contentMaxWidth.value}px`
          : (contentMaxWidth.value ?? '1200px'),
        margin: '0 auto',
      })

  const mobileContentScrollStyle = computed<CSSProperties>(() => ({
    flex: '1',
    minHeight: '0',
    boxSizing: 'border-box',
    overflowY: surfaceContent.value ? 'hidden' : 'auto',
    overflowX: 'hidden',
    padding: surfaceContent.value ? '0' : '16px',
    WebkitOverflowScrolling: 'touch',
    overscrollBehaviorY: 'contain',
  }))

  return {
    contentFrameStyle,
    desktopContentBodyStyle,
    desktopContentStyle,
    mobileContentScrollStyle,
  }
}
