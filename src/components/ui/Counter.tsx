import { useEffect, useRef, useState } from 'react'

export function RollingCounter({
  value,
  locales = 'vi-VN',
  className = '',
}: {
  value: number
  locales?: string
  className?: string
}) {
  const target = Math.round(value)
  const [displayValue, setDisplayValue] = useState(target)
  const currentRef = useRef(target)

  useEffect(() => {
    const startValue = currentRef.current
    if (startValue === target) return

    const reducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches

    if (reducedMotion) {
      currentRef.current = target
      setDisplayValue(target)
      return
    }

    let rafId = 0
    const duration = 220
    const startTime = performance.now()

    const tick = (now: number) => {
      const progress = Math.min(1, (now - startTime) / duration)
      const eased = 1 - Math.pow(1 - progress, 3)
      const next = Math.round(startValue + (target - startValue) * eased)
      currentRef.current = next
      setDisplayValue(next)

      if (progress < 1) {
        rafId = requestAnimationFrame(tick)
      }
    }

    rafId = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(rafId)
  }, [target])

  const formatted = new Intl.NumberFormat(locales).format(displayValue)

  return (
    <span className={`tabular-nums ${className}`} aria-label={new Intl.NumberFormat(locales).format(target)}>
      {formatted}
    </span>
  )
}
