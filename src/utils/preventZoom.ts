/**
 * Prevents unintended pinch, double-tap, Safari gesture, and desktop trackpad-pinch zoom
 * while leaving Ctrl/Cmd +/- keyboard shortcuts intact for accessibility.
 */
export function initZoomPrevention(): () => void {
  const preventEvent = (e: Event) => {
    if (e.cancelable) e.preventDefault()
  }

  const handleTouchMulti = (e: TouchEvent) => {
    if (e.touches.length > 1 && e.cancelable) {
      e.preventDefault()
    }
  }

  let lastTouchEnd = 0
  const handleTouchEnd = (e: TouchEvent) => {
    const now = Date.now()
    if (now - lastTouchEnd <= 300) {
      const target = e.target as HTMLElement | null
      const isEditable =
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target?.isContentEditable
      if (!isEditable && e.cancelable) {
        e.preventDefault()
      }
    }
    lastTouchEnd = now
  }

  const handleWheel = (e: WheelEvent) => {
    // Desktop trackpad pinch gestures dispatch wheel events with ctrlKey=true
    if ((e.ctrlKey || e.metaKey) && e.cancelable) {
      e.preventDefault()
    }
  }

  document.addEventListener('gesturestart', preventEvent, { passive: false })
  document.addEventListener('gesturechange', preventEvent, { passive: false })
  document.addEventListener('gestureend', preventEvent, { passive: false })
  document.addEventListener('touchstart', handleTouchMulti, { passive: false })
  document.addEventListener('touchmove', handleTouchMulti, { passive: false })
  document.addEventListener('touchend', handleTouchEnd, { passive: false })
  window.addEventListener('wheel', handleWheel, { passive: false })

  return () => {
    document.removeEventListener('gesturestart', preventEvent)
    document.removeEventListener('gesturechange', preventEvent)
    document.removeEventListener('gestureend', preventEvent)
    document.removeEventListener('touchstart', handleTouchMulti)
    document.removeEventListener('touchmove', handleTouchMulti)
    document.removeEventListener('touchend', handleTouchEnd)
    window.removeEventListener('wheel', handleWheel)
  }
}
