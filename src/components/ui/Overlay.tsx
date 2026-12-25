import {
  Menu,
  MenuContent,
  MenuGroup,
  MenuGroupLabel,
  MenuItem,
  MenuItemIcon,
  MenuSeparator,
  MenuShortcut,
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
import { ChevronDown } from 'lucide-react'
import type { ComponentProps, ReactNode } from 'react'
import { AppButton, type AppButtonSize } from './Button'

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
      className={`z-50 max-w-[calc(100vw-2rem)] origin-(--transform-origin) rounded-2xl border border-black/[0.1] bg-white/95 p-4 text-sm text-neutral-900 shadow-lg backdrop-blur-xl outline-none transition-[opacity,scale] duration-150 ease-out data-[starting-style]:scale-[0.97] data-[starting-style]:opacity-0 data-[ending-style]:scale-[0.97] data-[ending-style]:opacity-0 dark:border-white/[0.12] dark:bg-neutral-900/95 dark:text-white ${className}`}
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
      className={`z-50 min-w-52 origin-(--transform-origin) rounded-2xl border border-black/[0.1] bg-white/95 p-1.5 text-sm text-neutral-900 shadow-lg backdrop-blur-xl outline-none transition-[opacity,scale] duration-150 ease-out data-[starting-style]:scale-[0.97] data-[starting-style]:opacity-0 data-[ending-style]:scale-[0.97] data-[ending-style]:opacity-0 dark:border-white/[0.12] dark:bg-neutral-900/95 dark:text-white ${className}`}
      {...rest}
    >
      {children}
    </MenuContent>
  )
}

export function AppMenuGroup({
  children,
  className = '',
  ...rest
}: {
  children: ReactNode
  className?: string
} & Omit<ComponentProps<typeof MenuGroup>, 'children' | 'className'>) {
  return (
    <MenuGroup className={`flex flex-col gap-0.5 ${className}`} {...rest}>
      {children}
    </MenuGroup>
  )
}

export function AppMenuGroupLabel({
  children,
  className = '',
  ...rest
}: {
  children: ReactNode
  className?: string
} & Omit<ComponentProps<typeof MenuGroupLabel>, 'children' | 'className'>) {
  return (
    <MenuGroupLabel
      className={`px-3 pt-1.5 pb-1 text-[11px] font-semibold uppercase tracking-wider text-neutral-400 select-none dark:text-neutral-500 ${className}`}
      {...rest}
    >
      {children}
    </MenuGroupLabel>
  )
}

export function AppMenuItemIcon({
  children,
  className = '',
  ...rest
}: {
  children: ReactNode
  className?: string
} & Omit<ComponentProps<typeof MenuItemIcon>, 'children' | 'className'>) {
  return (
    <MenuItemIcon
      className={`inline-flex size-4 shrink-0 items-center justify-center opacity-80 [&_svg]:size-4 ${className}`}
      {...rest}
    >
      {children}
    </MenuItemIcon>
  )
}

export function AppMenuShortcut({
  children,
  className = '',
  ...rest
}: {
  children: ReactNode
  className?: string
} & Omit<ComponentProps<typeof MenuShortcut>, 'children' | 'className'>) {
  return (
    <MenuShortcut
      className={`ml-auto pl-3 font-mono text-[11px] opacity-55 ${className}`}
      {...rest}
    >
      {children}
    </MenuShortcut>
  )
}

export function AppActionMenuTrigger({
  label = 'Thao tác',
  size = 'md',
  className = '',
}: {
  label?: string
  size?: AppButtonSize
  className?: string
}) {
  const chevronSizeClass =
    size === 'sm' ? 'size-3.5' : size === 'responsive' ? 'size-3.5 md:size-4' : 'size-4'

  return (
    <MenuTrigger
      render={
        <AppButton size={size} variant="secondary" className={`group ${className}`}>
          <span>{label}</span>
          <ChevronDown
            className={`${chevronSizeClass} opacity-65 transition-transform duration-150 group-data-[open]:rotate-180`}
          />
        </AppButton>
      }
    />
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
      className={`flex h-9 w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 text-left text-[13px] font-medium outline-none select-none transition-colors data-[disabled]:pointer-events-none data-[disabled]:opacity-40 [&_svg]:size-4 [&_svg]:shrink-0 ${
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
