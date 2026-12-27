import {
  AlertDialog,
  AlertDialogBackdrop,
  AlertDialogClose,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@ui-sdk/react/alert-dialog'
import {
  Dialog,
  DialogBackdrop,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@ui-sdk/react/dialog'
import {
  Drawer,
  DrawerBackdrop,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerHandle,
  DrawerTitle,
  DrawerTrigger,
  type SnapPoint,
  sheetPhysics,
} from '@ui-sdk/react/drawer'
import {
  type ComponentProps,
  type FocusEvent,
  type ReactNode,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react'

export type DialogButtonVariant = 'quiet' | 'solid' | 'destructive'

const ACTION_VARIANT_CLASS: Record<DialogButtonVariant, string> = {
  quiet:
    'border border-black/[0.1] bg-zinc-100 text-neutral-900 hover:bg-zinc-200/80 active:bg-zinc-200 dark:border-white/[0.12] dark:bg-zinc-800 dark:text-white dark:hover:bg-zinc-700',
  solid:
    'bg-[#007aff] text-white hover:bg-[#006be0] active:bg-[#005ec4] border border-transparent',
  destructive:
    'bg-rose-600 text-white hover:bg-rose-500 active:bg-rose-700 border border-transparent',
}

const DESKTOP_MEDIA_QUERY = '(min-width: 768px)'

function subscribeDesktopQuery(onStoreChange: () => void) {
  if (typeof window === 'undefined') return () => {}
  const mql = window.matchMedia(DESKTOP_MEDIA_QUERY)
  mql.addEventListener('change', onStoreChange)
  return () => mql.removeEventListener('change', onStoreChange)
}

function getDesktopSnapshot() {
  if (typeof window === 'undefined') return true
  return window.matchMedia(DESKTOP_MEDIA_QUERY).matches
}

function useIsDesktopDialog() {
  return useSyncExternalStore(subscribeDesktopQuery, getDesktopSnapshot, () => true)
}

type ResponsiveDialogCtx = {
  isDesktop: boolean
  multiSnap: boolean
  expandToLargest?: () => void
}

const ResponsiveDialogContext = createContext<ResponsiveDialogCtx>({
  isDesktop: true,
  multiSnap: false,
})

function isTextInputElement(target: EventTarget | null): target is HTMLElement {
  if (!(target instanceof HTMLElement)) return false
  if (target instanceof HTMLTextAreaElement) return true
  if (target instanceof HTMLInputElement) {
    const nonTextTypes = new Set(['button', 'checkbox', 'color', 'file', 'hidden', 'image', 'radio', 'range', 'reset', 'submit'])
    return !nonTextTypes.has(target.type)
  }
  return target.isContentEditable
}

function centerFieldInDialogBody(field: HTMLElement) {
  const body = field.closest('[data-dialog-body="true"]')
  if (!(body instanceof HTMLElement)) return
  const bodyRect = body.getBoundingClientRect()
  const fieldRect = field.getBoundingClientRect()
  const targetOffset = fieldRect.top - bodyRect.top + body.scrollTop - (body.clientHeight - fieldRect.height) / 2
  const maxScroll = Math.max(0, body.scrollHeight - body.clientHeight)
  const clamped = Math.max(0, Math.min(maxScroll, targetOffset))
  if (Math.abs(clamped - body.scrollTop) > 4) {
    body.scrollTo({ top: clamped, behavior: 'smooth' })
  }
}

export function AppDialog({
  open,
  onOpenChange,
  snapPoints,
  defaultSnapPoint,
  dismissible = true,
  children,
}: {
  open?: boolean
  onOpenChange?: (open: boolean) => void
  snapPoints?: SnapPoint[]
  defaultSnapPoint?: SnapPoint
  dismissible?: boolean
  children: ReactNode
}) {
  const isDesktop = useIsDesktopDialog()
  const resolvedSnapPoints = snapPoints && snapPoints.length > 0 ? snapPoints : (['content'] as SnapPoint[])
  const multiSnap = resolvedSnapPoints.length > 1
  const initialSnap = defaultSnapPoint ?? resolvedSnapPoints[0]
  const largestSnap = resolvedSnapPoints[resolvedSnapPoints.length - 1]
  const [snapPoint, setSnapPoint] = useState<SnapPoint | null>(initialSnap)

  useEffect(() => {
    if (open) {
      setSnapPoint(initialSnap)
    }
  }, [open, initialSnap])

  const expandToLargest = useCallback(() => {
    if (multiSnap) {
      setSnapPoint(largestSnap)
    }
  }, [multiSnap, largestSnap])

  if (isDesktop) {
    return (
      <ResponsiveDialogContext.Provider value={{ isDesktop: true, multiSnap: false }}>
        <Dialog open={open} onOpenChange={onOpenChange} dismissible={dismissible}>
          {children}
        </Dialog>
      </ResponsiveDialogContext.Provider>
    )
  }

  return (
    <ResponsiveDialogContext.Provider value={{ isDesktop: false, multiSnap, expandToLargest }}>
      <Drawer
        open={open}
        onOpenChange={(nextOpen) => {
          if (nextOpen) setSnapPoint(initialSnap)
          onOpenChange?.(nextOpen)
        }}
        side="bottom"
        driver="pointer"
        snapPoints={resolvedSnapPoints}
        snapPoint={snapPoint}
        onSnapPointChange={setSnapPoint}
        defaultSnapPoint={initialSnap}
        expandOnScroll
        dismissible={dismissible}
        physics={sheetPhysics.ios}
      >
        {children}
      </Drawer>
    </ResponsiveDialogContext.Provider>
  )
}

export function AppDialogTrigger(props: ComponentProps<typeof DialogTrigger>) {
  const { isDesktop } = useContext(ResponsiveDialogContext)
  if (isDesktop) return <DialogTrigger {...props} />
  return <DrawerTrigger {...(props as ComponentProps<typeof DrawerTrigger>)} />
}

export function AppDialogContent({
  children,
  className = '',
  showBackdrop = true,
  onFocusCapture,
  ...rest
}: {
  children: ReactNode
  className?: string
  showBackdrop?: boolean
} & Omit<ComponentProps<typeof DialogContent>, 'children' | 'className'>) {
  const { isDesktop, multiSnap, expandToLargest } = useContext(ResponsiveDialogContext)
  const revealTimersRef = useRef<number[]>([])

  useEffect(() => {
    return () => {
      revealTimersRef.current.forEach((id) => window.clearTimeout(id))
      revealTimersRef.current = []
    }
  }, [])

  if (isDesktop) {
    const hasMaxW = /\bmax-w-/.test(className)
    return (
      <>
        {showBackdrop && (
          <DialogBackdrop className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px] transition-opacity duration-150 data-[starting-style]:opacity-0 data-[ending-style]:opacity-0" />
        )}
        <DialogContent
          onFocusCapture={onFocusCapture}
          className={`fixed top-1/2 left-1/2 z-50 flex w-[calc(100vw-2rem)] ${
            hasMaxW ? '' : 'max-w-lg'
          } max-h-[88dvh] -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-[24px] border border-black/[0.08] bg-white text-neutral-900 shadow-2xl outline-none transition-[opacity,scale] duration-150 ease-out data-[starting-style]:scale-[0.97] data-[starting-style]:opacity-0 data-[ending-style]:scale-[0.97] data-[ending-style]:opacity-0 dark:border-white/[0.1] dark:bg-[#141417] dark:text-white ${className}`}
          {...rest}
        >
          {children}
        </DialogContent>
      </>
    )
  }

  const handleMobileFocusCapture = (e: FocusEvent<HTMLDivElement>) => {
    onFocusCapture?.(e)
    if (!isTextInputElement(e.target)) return
    const field = e.target
    expandToLargest?.()
    revealTimersRef.current.forEach((id) => window.clearTimeout(id))
    revealTimersRef.current = [80, 280].map((delay) =>
      window.setTimeout(() => {
        if (document.activeElement === field) {
          centerFieldInDialogBody(field)
        }
      }, delay),
    )
  }

  return (
    <>
      {showBackdrop && <DrawerBackdrop className="fixed inset-0 z-50 bg-black/45" />}
      <DrawerContent
        initialFocus="content"
        onFocusCapture={handleMobileFocusCapture as unknown as ComponentProps<typeof DrawerContent>['onFocusCapture']}
        className={`relative z-50 mx-auto flex w-full max-w-[600px] ${
          multiSnap
            ? 'h-[min(94dvh,calc(var(--visual-viewport-height,100dvh)-0.5rem))] max-h-[min(94dvh,calc(var(--visual-viewport-height,100dvh)-0.5rem))] [padding-bottom:calc((1-var(--drawer-expand,0))*26dvh)] [[data-keyboard]_&]:pb-0'
            : 'max-h-[min(92dvh,calc(var(--visual-viewport-height,100dvh)-0.75rem))]'
        } flex-col rounded-t-[24px] border-t border-black/[0.08] bg-white text-neutral-900 shadow-2xl outline-none after:pointer-events-none after:absolute after:inset-x-0 after:top-full after:h-40 after:bg-inherit dark:border-white/[0.1] dark:bg-[#141417] dark:text-white ${className}`}
        {...(rest as Omit<ComponentProps<typeof DrawerContent>, 'children' | 'className'>)}
      >
        {multiSnap ? (
          <DrawerHandle
            aria-label="Kéo hoặc nhấn để thay đổi chiều cao hộp thoại"
            className="group flex w-full shrink-0 cursor-grab items-center justify-center pt-3 pb-2 outline-none active:cursor-grabbing"
          >
            <span className="h-1.5 w-10 rounded-full bg-black/[0.16] transition-colors group-hover:bg-black/[0.28] group-focus-visible:ring-2 group-focus-visible:ring-[#007aff] dark:bg-white/[0.22] dark:group-hover:bg-white/[0.35]" />
          </DrawerHandle>
        ) : (
          <div aria-hidden="true" className="flex w-full shrink-0 items-center justify-center pt-3 pb-2">
            <span className="h-1.5 w-10 rounded-full bg-black/[0.16] dark:bg-white/[0.22]" />
          </div>
        )}
        {children}
      </DrawerContent>
    </>
  )
}

export function AppDialogHeader({
  children,
  className = '',
}: {
  children: ReactNode
  className?: string
}) {
  return (
    <div className={`shrink-0 px-5 pt-1 pb-3 md:px-6 md:pt-6 md:pb-3 ${className}`}>
      {children}
    </div>
  )
}

export function AppDialogBody({
  children,
  className = '',
}: {
  children: ReactNode
  className?: string
}) {
  return (
    <div
      data-dialog-body="true"
      className={`min-h-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain px-5 pt-1 pb-7 md:px-6 md:py-1 [&_input]:scroll-mb-20 [&_textarea]:scroll-mb-20 ${className}`}
    >
      {children}
    </div>
  )
}

export function AppDialogTitle({
  children,
  className = '',
  ...rest
}: {
  children: ReactNode
  className?: string
} & Omit<ComponentProps<typeof DialogTitle>, 'children' | 'className'>) {
  const { isDesktop } = useContext(ResponsiveDialogContext)
  const cls = `text-lg font-semibold tracking-tight text-neutral-900 dark:text-white ${className}`

  if (isDesktop) {
    return (
      <DialogTitle className={cls} {...rest}>
        {children}
      </DialogTitle>
    )
  }
  return (
    <DrawerTitle className={cls} {...(rest as Omit<ComponentProps<typeof DrawerTitle>, 'children' | 'className'>)}>
      {children}
    </DrawerTitle>
  )
}

export function AppDialogDescription({
  children,
  className = '',
  ...rest
}: {
  children: ReactNode
  className?: string
} & Omit<ComponentProps<typeof DialogDescription>, 'children' | 'className'>) {
  const { isDesktop } = useContext(ResponsiveDialogContext)
  const cls = `mt-1 text-sm text-neutral-500 dark:text-neutral-400 ${className}`

  if (isDesktop) {
    return (
      <DialogDescription className={cls} {...rest}>
        {children}
      </DialogDescription>
    )
  }
  return (
    <DrawerDescription
      className={cls}
      {...(rest as Omit<ComponentProps<typeof DrawerDescription>, 'children' | 'className'>)}
    >
      {children}
    </DrawerDescription>
  )
}

export function AppDialogFooter({
  children,
  className = '',
}: {
  children: ReactNode
  className?: string
}) {
  return (
    <div
      className={`mt-2 flex shrink-0 flex-wrap items-center justify-end gap-2.5 border-t border-black/[0.06] px-5 pt-3.5 pb-[max(1rem,env(safe-area-inset-bottom))] md:mt-3 md:border-t-0 md:px-6 md:pt-3 md:pb-6 dark:border-white/[0.08] [&>*]:flex-1 md:[&>*]:flex-none ${className}`}
    >
      {children}
    </div>
  )
}

export function AppDialogClose({
  children,
  variant = 'quiet',
  className = '',
  ...rest
}: {
  children: ReactNode
  variant?: DialogButtonVariant
  className?: string
} & Omit<ComponentProps<typeof DialogClose>, 'children' | 'className'>) {
  const { isDesktop } = useContext(ResponsiveDialogContext)
  const cls = `inline-flex h-10 shrink-0 cursor-pointer items-center justify-center rounded-full px-5 text-sm font-medium whitespace-nowrap outline-none select-none transition-[background-color,transform,opacity] duration-150 active:scale-[0.98] focus-visible:ring-2 focus-visible:ring-[#007aff] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-40 ${ACTION_VARIANT_CLASS[variant]} ${className}`

  if (isDesktop) {
    return (
      <DialogClose className={cls} {...rest}>
        {children}
      </DialogClose>
    )
  }
  return (
    <DrawerClose
      className={cls}
      {...(rest as Omit<ComponentProps<typeof DrawerClose>, 'children' | 'className'>)}
    >
      {children}
    </DrawerClose>
  )
}

export function AppAlertDialog({
  open,
  onOpenChange,
  children,
}: {
  open?: boolean
  onOpenChange?: (open: boolean) => void
  children: ReactNode
}) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      {children}
    </AlertDialog>
  )
}

export function AppAlertDialogTrigger(props: ComponentProps<typeof AlertDialogTrigger>) {
  return <AlertDialogTrigger {...props} />
}

export function AppAlertDialogContent({
  children,
  className = '',
  ...rest
}: {
  children: ReactNode
  className?: string
} & Omit<ComponentProps<typeof AlertDialogContent>, 'children' | 'className'>) {
  const hasMaxW = /\bmax-w-/.test(className)

  return (
    <>
      <AlertDialogBackdrop className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px] transition-opacity duration-150 data-[starting-style]:opacity-0 data-[ending-style]:opacity-0" />
      <AlertDialogContent
        className={`fixed top-1/2 left-1/2 z-50 w-[calc(100vw-2rem)] ${
          hasMaxW ? '' : 'max-w-md'
        } max-h-[calc(100dvh-2rem)] -translate-x-1/2 -translate-y-1/2 overflow-x-hidden overflow-y-auto rounded-[24px] border border-black/[0.08] bg-white p-6 text-neutral-900 shadow-2xl outline-none transition-[opacity,scale] duration-150 ease-out data-[starting-style]:scale-[0.97] data-[starting-style]:opacity-0 data-[ending-style]:scale-[0.97] data-[ending-style]:opacity-0 dark:border-white/[0.1] dark:bg-[#141417] dark:text-white ${className}`}
        {...rest}
      >
        {children}
      </AlertDialogContent>
    </>
  )
}

export function AppAlertDialogTitle({
  children,
  className = '',
}: {
  children: ReactNode
  className?: string
}) {
  return (
    <AlertDialogTitle
      className={`text-lg font-semibold tracking-tight text-neutral-900 dark:text-white ${className}`}
    >
      {children}
    </AlertDialogTitle>
  )
}

export function AppAlertDialogDescription({
  children,
  className = '',
}: {
  children: ReactNode
  className?: string
}) {
  return (
    <AlertDialogDescription
      className={`mt-1.5 text-sm leading-relaxed text-neutral-500 dark:text-neutral-400 ${className}`}
    >
      {children}
    </AlertDialogDescription>
  )
}

export function AppAlertDialogFooter({
  children,
  className = '',
}: {
  children: ReactNode
  className?: string
}) {
  return (
    <div
      className={`mt-6 flex flex-wrap items-center justify-end gap-2.5 [&>*]:flex-1 sm:[&>*]:flex-none ${className}`}
    >
      {children}
    </div>
  )
}

export function AppAlertDialogClose({
  children,
  variant = 'quiet',
  className = '',
  ...rest
}: {
  children: ReactNode
  variant?: DialogButtonVariant
  className?: string
} & Omit<ComponentProps<typeof AlertDialogClose>, 'children' | 'className'>) {
  return (
    <AlertDialogClose
      className={`inline-flex h-10 shrink-0 cursor-pointer items-center justify-center rounded-full px-5 text-sm font-medium whitespace-nowrap outline-none select-none transition-[background-color,transform,opacity] duration-150 active:scale-[0.98] focus-visible:ring-2 focus-visible:ring-[#007aff] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-40 data-[pending]:pointer-events-none data-[pending]:opacity-65 ${ACTION_VARIANT_CLASS[variant]} ${className}`}
      {...rest}
    >
      {children}
    </AlertDialogClose>
  )
}

export function AppConfirmAlert({
  open,
  onOpenChange,
  title,
  description,
  cancelLabel = 'Hủy',
  confirmLabel = 'Xóa',
  confirmVariant = 'destructive',
  onConfirm,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: ReactNode
  description: ReactNode
  cancelLabel?: string
  confirmLabel?: string
  confirmVariant?: DialogButtonVariant
  onConfirm: () => void | Promise<void>
}) {
  return (
    <AppAlertDialog open={open} onOpenChange={onOpenChange}>
      <AppAlertDialogContent>
        <AppAlertDialogTitle>{title}</AppAlertDialogTitle>
        <AppAlertDialogDescription>{description}</AppAlertDialogDescription>
        <AppAlertDialogFooter>
          {/* First Close part receives initial focus — always the safe answer */}
          <AppAlertDialogClose variant="quiet">{cancelLabel}</AppAlertDialogClose>
          <AppAlertDialogClose variant={confirmVariant} action={onConfirm}>
            {confirmLabel}
          </AppAlertDialogClose>
        </AppAlertDialogFooter>
      </AppAlertDialogContent>
    </AppAlertDialog>
  )
}

export interface ConfirmPrompt {
  title: ReactNode
  description: ReactNode
  confirmLabel: string
  confirmVariant?: DialogButtonVariant
  cancelLabel?: string
  onConfirm: () => void | Promise<void>
}

export function PendingConfirmAlert({
  prompt,
  onClose,
}: {
  prompt: ConfirmPrompt | null
  onClose: () => void
}) {
  return (
    <AppConfirmAlert
      open={Boolean(prompt)}
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
      title={prompt?.title ?? ''}
      description={prompt?.description ?? null}
      cancelLabel={prompt?.cancelLabel ?? 'Hủy'}
      confirmLabel={prompt?.confirmLabel ?? 'Xác nhận'}
      confirmVariant={prompt?.confirmVariant ?? 'destructive'}
      onConfirm={async () => {
        if (!prompt) return
        await prompt.onConfirm()
        onClose()
      }}
    />
  )
}
