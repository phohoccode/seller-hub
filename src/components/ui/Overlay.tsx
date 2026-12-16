import {
  Menu,
  MenuContent,
  MenuItem,
  MenuSeparator,
  MenuTrigger,
} from '@ui-sdk/react/menu'
import {
  Popover,
  PopoverClose,
  PopoverContent,
  PopoverDescription,
  PopoverTitle,
  PopoverTrigger,
} from '@ui-sdk/react/popover'
import type { ComponentProps, ReactNode } from 'react'

export function AppPopover({
  open,
  onOpenChange,
  children,
}: {
  open?: boolean
  onOpenChange?: (open: boolean) => void
  children: ReactNode
}) {
  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      {children}
    </Popover>
  )
}

export function AppPopoverTrigger(props: ComponentProps<typeof PopoverTrigger>) {
  return <PopoverTrigger {...props} />
}

export function AppPopoverContent({
  children,
  className = '',
  sideOffset = 6,
  ...rest
}: {
  children: ReactNode
  className?: string
  sideOffset?: number
} & Omit<ComponentProps<typeof PopoverContent>, 'children' | 'className'>) {
  return (
    <PopoverContent
      sideOffset={sideOffset}
      className={`z-50 origin-(--transform-origin) rounded-2xl border border-black/[0.1] bg-white/95 p-4 text-sm text-neutral-900 shadow-lg backdrop-blur-xl outline-none transition-[opacity,scale] duration-150 ease-out data-[starting-style]:scale-[0.97] data-[starting-style]:opacity-0 data-[ending-style]:scale-[0.97] data-[ending-style]:opacity-0 dark:border-white/[0.12] dark:bg-neutral-900/95 dark:text-white ${className}`}
      {...rest}
    >
      {children}
    </PopoverContent>
  )
}

export function AppPopoverTitle({
  children,
  className = '',
}: {
  children: ReactNode
  className?: string
}) {
  return (
    <PopoverTitle className={`text-sm font-semibold text-neutral-900 dark:text-white ${className}`}>
      {children}
    </PopoverTitle>
  )
}

export function AppPopoverDescription({
  children,
  className = '',
}: {
  children: ReactNode
  className?: string
}) {
  return (
    <PopoverDescription className={`mt-1 text-xs text-neutral-500 dark:text-neutral-400 ${className}`}>
      {children}
    </PopoverDescription>
  )
}

export function AppPopoverClose({
  children,
  className = '',
  ...rest
}: {
  children: ReactNode
  className?: string
} & Omit<ComponentProps<typeof PopoverClose>, 'children' | 'className'>) {
  return (
    <PopoverClose
      className={`inline-flex h-8 cursor-pointer items-center justify-center rounded-full border border-black/[0.1] bg-white px-3 text-xs font-medium text-neutral-800 transition-colors hover:bg-neutral-100 outline-none focus-visible:ring-2 focus-visible:ring-[#007aff] dark:border-white/[0.12] dark:bg-zinc-800 dark:text-white dark:hover:bg-zinc-700 ${className}`}
      {...rest}
    >
      {children}
    </PopoverClose>
  )
}

export function AppMenu({
  open,
  onOpenChange,
  children,
}: {
  open?: boolean
  onOpenChange?: (open: boolean) => void
  children: ReactNode
}) {
  return (
    <Menu open={open} onOpenChange={onOpenChange}>
      {children}
    </Menu>
  )
}

export function AppMenuTrigger(props: ComponentProps<typeof MenuTrigger>) {
  return <MenuTrigger {...props} />
}

export function AppMenuContent({
  children,
  className = '',
  sideOffset = 6,
  ...rest
}: {
  children: ReactNode
  className?: string
  sideOffset?: number
} & Omit<ComponentProps<typeof MenuContent>, 'children' | 'className'>) {
  return (
    <MenuContent
      sideOffset={sideOffset}
      className={`z-50 min-w-48 origin-(--transform-origin) rounded-2xl border border-black/[0.1] bg-white/95 p-1.5 text-sm text-neutral-900 shadow-lg backdrop-blur-xl outline-none transition-[opacity,scale] duration-150 ease-out data-[starting-style]:scale-[0.97] data-[starting-style]:opacity-0 data-[ending-style]:scale-[0.97] data-[ending-style]:opacity-0 dark:border-white/[0.12] dark:bg-neutral-900/95 dark:text-white ${className}`}
      {...rest}
    >
      {children}
    </MenuContent>
  )
}

export function AppMenuItem({
  children,
  className = '',
  destructive = false,
  ...rest
}: {
  children: ReactNode
  className?: string
  destructive?: boolean
} & Omit<ComponentProps<typeof MenuItem>, 'children' | 'className' | 'destructive'>) {
  return (
    <MenuItem
      destructive={destructive}
      className={`flex h-9 w-full cursor-pointer items-center gap-2 rounded-xl px-3 text-left text-[13px] font-medium outline-none select-none transition-colors data-[disabled]:pointer-events-none data-[disabled]:opacity-40 [&_svg]:size-4 [&_svg]:shrink-0 ${
        destructive
          ? 'text-rose-600 data-[highlighted]:bg-rose-600 data-[highlighted]:text-white dark:text-rose-400'
          : 'text-neutral-800 data-[highlighted]:bg-[#007aff] data-[highlighted]:text-white dark:text-neutral-200'
      } ${className}`}
      {...rest}
    >
      {children}
    </MenuItem>
  )
}

export function AppMenuSeparator({ className = '' }: { className?: string }) {
  return <MenuSeparator className={`my-1 h-px bg-black/[0.08] dark:bg-white/[0.1] ${className}`} />
}
