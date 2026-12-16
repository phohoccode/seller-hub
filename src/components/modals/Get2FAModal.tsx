import { Check, Copy, ShieldCheck } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import {
  AppButton,
  AppDialog,
  AppDialogBody,
  AppDialogClose,
  AppDialogContent,
  AppDialogDescription,
  AppDialogFooter,
  AppDialogHeader,
  AppDialogTitle,
  AppInput,
  AppSelect,
  toast,
} from '@/components/ui'
import { useLiveTotp } from '@/hooks/useLiveTotp'
import type { MailEntry } from '@/types/seller'

const MANUAL_OPTION_VALUE = '__manual__'

export function Get2FAModal({
  open,
  onOpenChange,
  initialSecret,
  initialLabel,
  mails,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  initialSecret?: string
  initialLabel?: string
  mails: MailEntry[]
}) {
  const [secretInput, setSecretInput] = useState('')
  const [selectedMailId, setSelectedMailId] = useState<string>(MANUAL_OPTION_VALUE)
  const [activeLabel, setActiveLabel] = useState<string | undefined>(undefined)
  const [copied, setCopied] = useState(false)

  const mailsWith2FA = useMemo(
    () => mails.filter((m) => Boolean(m.twoFactor?.trim())),
    [mails],
  )

  const mailOptions = useMemo(
    () => [
      { value: MANUAL_OPTION_VALUE, label: 'Tự dán Secret Key thủ công' },
      ...mailsWith2FA.map((m) => ({
        value: m.id,
        label: m.email,
      })),
    ],
    [mailsWith2FA],
  )

  useEffect(() => {
    if (!open) return
    const init = initialSecret?.trim() ?? ''
    setSecretInput(init)
    setActiveLabel(initialLabel)
    setCopied(false)

    if (init) {
      const byLabel = initialLabel
        ? mailsWith2FA.find((m) => m.email.toLowerCase() === initialLabel.toLowerCase())
        : undefined
      const matched = byLabel ?? mailsWith2FA.find((m) => m.twoFactor?.trim() === init)
      setSelectedMailId(matched?.id ?? MANUAL_OPTION_VALUE)
    } else {
      setSelectedMailId(MANUAL_OPTION_VALUE)
    }
  }, [open, initialSecret, initialLabel]) // eslint-disable-line react-hooks/exhaustive-deps

  const { hasInput, data, error } = useLiveTotp(secretInput, open)

  const handleSelectMail = (nextId: string | null) => {
    if (!nextId) return
    setSelectedMailId(nextId)
    setCopied(false)
    if (nextId === MANUAL_OPTION_VALUE) {
      setSecretInput('')
      setActiveLabel(undefined)
      return
    }
    const found = mailsWith2FA.find((m) => m.id === nextId)
    if (found?.twoFactor) {
      setSecretInput(found.twoFactor)
      setActiveLabel(found.email)
    }
  }

  const handleSecretChange = (val: string) => {
    setSecretInput(val)
    setCopied(false)
    if (selectedMailId !== MANUAL_OPTION_VALUE) {
      const current = mailsWith2FA.find((m) => m.id === selectedMailId)
      if (!current || current.twoFactor?.trim() !== val.trim()) {
        setSelectedMailId(MANUAL_OPTION_VALUE)
        setActiveLabel(undefined)
      }
    }
  }

  const handleCopyCode = async () => {
    if (!data) return
    try {
      await navigator.clipboard.writeText(data.code)
      setCopied(true)
      toast.success(`Đã sao chép mã 2FA: ${data.formattedCode}`)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      toast.error('Không thể tự động sao chép mã.')
    }
  }

  const expiringSoon = Boolean(data && data.remainingSeconds <= 5)
  const displayLabel = activeLabel || data?.label
  const digits = data ? data.code.split('') : []

  return (
    <AppDialog
      open={open}
      onOpenChange={onOpenChange}
      snapPoints={['content']}
      defaultSnapPoint="content"
    >
      <AppDialogContent className="md:max-w-lg">
        <AppDialogHeader>
          <div className="flex items-center gap-3">
            <span
              aria-hidden="true"
              className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-[#007aff] text-sm font-bold tracking-tight text-white shadow-xs"
            >
              2FA
            </span>
            <div className="min-w-0">
              <AppDialogTitle>Get2FA</AppDialogTitle>
              <AppDialogDescription className="mt-0.5">
                Lấy mã xác thực từ Google Authenticator
              </AppDialogDescription>
            </div>
          </div>
        </AppDialogHeader>

        <AppDialogBody className="space-y-4">
          {mailsWith2FA.length > 0 && (
            <AppSelect
              label="Chọn nhanh từ Kho Mail có 2FA"
              options={mailOptions}
              value={selectedMailId}
              onValueChange={handleSelectMail}
            />
          )}

          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-neutral-900 dark:text-white">
                Nhập Secret Key
              </span>
              {displayLabel && (
                <span className="truncate font-mono text-[11px] text-[#007aff]">
                  {displayLabel}
                </span>
              )}
            </div>
            <AppInput
              value={secretInput}
              onValueChange={handleSecretChange}
              placeholder="Dán Secret Key vào đây (hoặc otpauth://, email|pass|2FA)"
              clearLabel="Xóa Secret Key"
              inputClassName="font-mono"
              className="w-full"
            />
            <p className="text-xs text-neutral-500 dark:text-neutral-400">
              Mã 2FA tự động hiển thị sau khi dán Secret Key.
            </p>
          </div>

          {/* Code Display Card — clean Apple adaptation of Get2FA */}
          <div className="rounded-2xl border border-black/[0.08] bg-[#f0f4fa] p-5 text-center dark:border-white/[0.1] dark:bg-white/[0.04]">
            {data ? (
              <>
                <div
                  aria-live="polite"
                  aria-label={`Mã 2FA hiện tại ${data.formattedCode}`}
                  className="flex items-center justify-center gap-1.5 font-mono text-3xl font-bold tracking-wider tabular-nums text-[#007aff] sm:text-4xl dark:text-sky-400"
                >
                  {digits.map((d, idx) => (
                    <span
                      key={idx}
                      className={`inline-flex w-8 items-center justify-center sm:w-9 ${
                        idx === 3 ? 'ml-2.5' : ''
                      }`}
                    >
                      {d}
                    </span>
                  ))}
                </div>

                {/* Live countdown & smooth progress */}
                <div className="mx-auto mt-3.5 max-w-xs space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-neutral-500 dark:text-neutral-400">
                      Tự động làm mới sau
                    </span>
                    <span
                      className={`font-mono font-semibold tabular-nums ${
                        expiringSoon
                          ? 'text-amber-600 dark:text-amber-400'
                          : 'text-neutral-800 dark:text-neutral-200'
                      }`}
                    >
                      {data.remainingSeconds}s / {data.period}s
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/[0.08] dark:bg-white/[0.12]">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        expiringSoon ? 'bg-amber-500' : 'bg-[#007aff]'
                      }`}
                      style={{ width: `${Math.max(3, Math.round(data.progress * 100))}%` }}
                    />
                  </div>
                </div>
              </>
            ) : (
              <div className="py-1">
                <div
                  aria-hidden="true"
                  className="flex items-center justify-center gap-2.5 py-2"
                >
                  {[0, 1, 2, 3, 4, 5].map((i) => (
                    <span
                      key={i}
                      className={`h-1.5 w-5 rounded-full ${
                        error
                          ? 'bg-rose-400/70 dark:bg-rose-500/70'
                          : 'bg-[#007aff]/55 dark:bg-sky-400/50'
                      }`}
                    />
                  ))}
                </div>
                <p
                  className={`mt-2 text-xs font-medium ${
                    error
                      ? 'text-rose-600 dark:text-rose-400'
                      : 'text-neutral-500 dark:text-neutral-400'
                  }`}
                >
                  {hasInput && error ? error : 'Chưa tạo mã'}
                </p>
              </div>
            )}

            <div className="mt-4">
              <AppButton
                size="md"
                variant={data ? 'primary' : 'secondary'}
                disabled={!data}
                onClick={handleCopyCode}
                icon={copied ? <Check /> : <Copy />}
                iconPosition="start"
                className="w-full"
              >
                {copied ? 'Đã sao chép mã' : 'Sao chép mã'}
              </AppButton>
            </div>
          </div>

          <div className="flex items-center justify-center gap-1.5 pb-1 text-[11px] text-neutral-500 dark:text-neutral-400">
            <ShieldCheck className="size-3.5 shrink-0 opacity-75" />
            <span>Xử lý trực tiếp trên trình duyệt — Không lưu dữ liệu nhập tay</span>
          </div>
        </AppDialogBody>

        <AppDialogFooter>
          <AppDialogClose variant="quiet">Đóng</AppDialogClose>
        </AppDialogFooter>
      </AppDialogContent>
    </AppDialog>
  )
}
