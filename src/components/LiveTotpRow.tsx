import { Check, Copy } from 'lucide-react'
import { useState } from 'react'
import { toast } from '@/components/ui'
import { useLiveTotp } from '@/hooks/useLiveTotp'

export function LiveTotpRow({
  secret,
  blurClass = '',
}: {
  secret: string
  blurClass?: string
}) {
  const { data, error } = useLiveTotp(secret, true)
  const [copied, setCopied] = useState(false)

  const handleCopy = async () => {
    if (!data) return
    try {
      await navigator.clipboard.writeText(data.code)
      setCopied(true)
      toast.success(`Đã sao chép mã 2FA: ${data.formattedCode}`)
      setTimeout(() => setCopied(false), 1800)
    } catch {
      toast.error('Không thể tự động sao chép mã 2FA.')
    }
  }

  if (error || !data) {
    return (
      <div className="rounded-xl border border-rose-500/20 bg-rose-500/[0.06] px-3 py-2 text-[11px] text-rose-600 dark:text-rose-400">
        {error || 'Mã bí mật 2FA chưa đúng định dạng (chỉ gồm A–Z và 2–7).'}
      </div>
    )
  }

  const expiringSoon = data.remainingSeconds <= 5

  return (
    <div className="rounded-xl border border-[#007aff]/20 bg-[#007aff]/[0.06] px-3 py-2.5 dark:border-[#007aff]/25 dark:bg-[#007aff]/[0.1]">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 whitespace-nowrap text-[10px] font-semibold uppercase tracking-wider text-[#007aff]">
            <span>Mã 2FA trực tiếp</span>
            <span
              className={`font-mono tabular-nums ${
                expiringSoon ? 'text-amber-600 dark:text-amber-400' : 'opacity-75'
              }`}
            >
              · {data.remainingSeconds}s
            </span>
          </div>
          <div
            className={`mt-0.5 font-mono text-lg font-bold tracking-[0.14em] tabular-nums text-neutral-900 dark:text-white ${blurClass}`}
          >
            {data.formattedCode}
          </div>
        </div>

        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex h-8 shrink-0 cursor-pointer items-center gap-1 rounded-full bg-[#007aff] px-2.5 text-[11px] font-semibold text-white transition hover:bg-[#006be0] active:scale-[0.98]"
        >
          {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
          <span>{copied ? 'Đã chép' : 'Sao chép'}</span>
        </button>
      </div>

      {/* Smooth 30s countdown bar */}
      <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-black/[0.08] dark:bg-white/[0.12]">
        <div
          className={`h-full rounded-full transition-all duration-300 ${
            expiringSoon ? 'bg-amber-500' : 'bg-[#007aff]'
          }`}
          style={{ width: `${Math.max(3, Math.round(data.progress * 100))}%` }}
        />
      </div>
    </div>
  )
}
