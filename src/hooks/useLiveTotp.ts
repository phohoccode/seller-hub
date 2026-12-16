import { useEffect, useMemo, useState } from 'react'
import { type TotpResult, generateTotp } from '@/utils/totp'

export interface LiveTotpState {
  hasInput: boolean
  data: TotpResult | null
  error: string | null
}

export function useLiveTotp(rawInput: string | undefined, enabled = true): LiveTotpState {
  const trimmed = rawInput?.trim() ?? ''
  const [tickMs, setTickMs] = useState(() => Date.now())

  useEffect(() => {
    if (!enabled || !trimmed) return
    setTickMs(Date.now())
    const id = window.setInterval(() => {
      setTickMs(Date.now())
    }, 500)
    return () => window.clearInterval(id)
  }, [enabled, trimmed])

  return useMemo(() => {
    if (!trimmed) {
      return { hasInput: false, data: null, error: null }
    }
    const result = generateTotp(trimmed, tickMs)
    if (result.ok) {
      return { hasInput: true, data: result.data, error: null }
    }
    return { hasInput: true, data: null, error: result.error }
  }, [trimmed, tickMs])
}
