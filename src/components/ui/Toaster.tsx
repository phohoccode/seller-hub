import {
  Toast,
  ToastAction,
  ToastClose,
  ToastDescription,
  ToastRegion,
  ToastTitle,
  toast,
} from '@ui-sdk/react/toast'
import { AlertCircle, AlertTriangle, CheckCircle2, Info, Loader2, X } from 'lucide-react'

export { toast }

const ICONS = {
  success: <CheckCircle2 className="size-4 shrink-0 text-emerald-500" />,
  error: <AlertCircle className="size-4 shrink-0 text-rose-500" />,
  warning: <AlertTriangle className="size-4 shrink-0 text-amber-500" />,
  info: <Info className="size-4 shrink-0 text-[#007aff]" />,
  loading: <Loader2 className="size-4 shrink-0 animate-spin text-[#007aff]" />,
} as const

export function AppToaster() {
  return (
    <ToastRegion
      side="top"
      align="end"
      className="fixed top-4 right-4 z-[90] flex flex-col gap-2 outline-none"
      aria-label="Thông báo"
    >
      {(entry) => (
        <Toast
          key={entry.id}
          className="flex w-full items-start gap-2.5 rounded-2xl border border-black/[0.1] bg-white/95 px-4 py-3 text-neutral-900 shadow-lg backdrop-blur-xl outline-none dark:border-white/[0.12] dark:bg-neutral-900/95 dark:text-white"
        >
          <div className="pt-0.5">
            {entry.type && entry.type in ICONS ? (
              ICONS[entry.type as keyof typeof ICONS]
            ) : (
              <Info className="size-4 shrink-0 text-[#007aff]" />
            )}
          </div>
          <div className="min-w-0 flex-1">
            {entry.title && (
              <ToastTitle className="text-[13px] font-semibold leading-snug text-neutral-900 dark:text-white">
                {entry.title}
              </ToastTitle>
            )}
            {entry.description && (
              <ToastDescription className="mt-0.5 text-xs leading-relaxed text-neutral-500 dark:text-neutral-400">
                {entry.description}
              </ToastDescription>
            )}
            {entry.action && (
              <ToastAction className="mt-2 inline-flex cursor-pointer items-center rounded-full bg-[#007aff]/10 px-2.5 py-1 text-xs font-medium text-[#007aff] hover:bg-[#007aff]/18">
                {entry.action.label}
              </ToastAction>
            )}
          </div>
          <ToastClose
            aria-label="Đóng thông báo"
            className="flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-full text-neutral-400 transition-colors hover:bg-black/[0.06] hover:text-neutral-700 dark:hover:bg-white/[0.1] dark:hover:text-white"
          >
            <X className="size-3.5" />
          </ToastClose>
        </Toast>
      )}
    </ToastRegion>
  )
}
