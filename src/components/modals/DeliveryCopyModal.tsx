import { Check, Copy } from 'lucide-react'
import { useEffect, useState } from 'react'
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
  toast,
} from '@/components/ui'

export function DeliveryCopyModal({
  open,
  onOpenChange,
  title = 'Tin nhắn giao khách',
  subtitle,
  message,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title?: string
  subtitle?: string
  message: string
}) {
  const [text, setText] = useState(message)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    setText(message)
    setCopied(false)
  }, [message, open])

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      toast.success('Đã copy tin nhắn giao khách.')
      setTimeout(() => setCopied(false), 2000)
    } catch {
      toast.error('Không thể tự động copy, vui lòng bôi đen để copy.')
    }
  }

  return (
    <AppDialog open={open} onOpenChange={onOpenChange}>
      <AppDialogContent className="md:max-w-xl">
        <AppDialogHeader>
          <AppDialogTitle>{title}</AppDialogTitle>
          {subtitle && <AppDialogDescription>{subtitle}</AppDialogDescription>}
        </AppDialogHeader>

        <AppDialogBody className="space-y-3">
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={7}
            className="w-full resize-none rounded-2xl border border-black/10 bg-black/[0.03] p-3.5 font-mono text-base leading-relaxed outline-none focus:border-[#007aff] md:text-xs dark:border-white/12 dark:bg-white/[0.04]"
          />

          <div className="flex flex-wrap items-center justify-between gap-2 pb-2">
            <span className="text-xs opacity-60">Bạn có thể sửa nhanh trước khi copy gửi khách.</span>
            <AppButton
              size="md"
              variant="primary"
              onClick={handleCopy}
              icon={copied ? <Check /> : <Copy />}
              iconPosition="start"
            >
              {copied ? 'Đã Copy' : 'Copy gửi khách'}
            </AppButton>
          </div>
        </AppDialogBody>

        <AppDialogFooter>
          <AppDialogClose variant="quiet">Đóng</AppDialogClose>
        </AppDialogFooter>
      </AppDialogContent>
    </AppDialog>
  )
}
