import { Check, Copy, Maximize2 } from 'lucide-react'
import { useState } from 'react'
import { toast } from '@/components/ui'
import { useLiveTotp } from '@/hooks/useLiveTotp'

export function LiveTotpRow({
  secret,
  blurClass = '',
  onOpenFull,
}: {
  secret: string
  blurClass?: string
  onOpenFull?: () => void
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

        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-full bg-[#007aff] px-2.5 text-[11px] font-semibold text-white transition hover:bg-[#006be0] active:scale-[0.98]"
          >
            {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
            <span>{copied ? 'Đã chép' : 'Sao chép'}</span>
          </button>
          {onOpenFull && (
            <button
              type="button"
              onClick={onOpenFull}
              title="Mở công cụ Lấy mã 2FA"
              aria-label="Mở công cụ Lấy mã 2FA"
              className="inline-flex size-8 cursor-pointer items-center justify-center rounded-full border border-black/10 bg-white/80 text-neutral-600 transition hover:bg-white hover:text-neutral-900 dark:border-white/12 dark:bg-zinc-900/80 dark:text-neutral-300 dark:hover:bg-zinc-800 dark:hover:text-white"
            >
              <Maximize2 className="size-3.5" />
            </button>
          )}
        </div>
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
