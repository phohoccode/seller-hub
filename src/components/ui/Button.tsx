import { Button } from '@ui-sdk/react/button'
import { Toolbar, ToolbarButton, ToolbarSeparator } from '@ui-sdk/react/toolbar'
import type { ComponentProps, HTMLAttributes, ReactNode } from 'react'

export type AppButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger'
export type AppButtonSize = 'sm' | 'md'

const VARIANTS: Record<AppButtonVariant, string> = {
  primary:
    'bg-[#007aff] text-white hover:bg-[#006be0] active:bg-[#005ec4] border border-transparent',
  secondary:
    'border border-black/[0.1] bg-white text-neutral-900 hover:bg-neutral-50 active:bg-neutral-100 dark:border-white/[0.12] dark:bg-zinc-900 dark:text-white dark:hover:bg-zinc-800',
  ghost:
    'border border-transparent bg-transparent text-neutral-700 hover:bg-black/[0.05] dark:text-neutral-200 dark:hover:bg-white/[0.08]',
  danger:
    'bg-rose-600 text-white hover:bg-rose-500 active:bg-rose-700 border border-transparent',
}

const SIZES: Record<AppButtonSize, string> = {
  sm: 'h-8 px-3.5 text-xs gap-1.5 [&_svg]:size-3.5',
  md: 'h-10 px-4 text-sm gap-2 [&_svg]:size-4',
}

export function AppButton({
  children,
  variant = 'secondary',
  size = 'md',
  icon,
  iconPosition = 'start',
  className = '',
  type = 'button',
  ...rest
}: {
  children?: ReactNode
  variant?: AppButtonVariant
  size?: AppButtonSize
  icon?: ReactNode
  iconPosition?: 'start' | 'end'
  className?: string
} & Omit<ComponentProps<typeof Button>, 'children' | 'className' | 'render'>) {
  return (
    <Button
      type={type}
      className={`inline-flex shrink-0 cursor-pointer items-center justify-center rounded-full font-medium whitespace-nowrap select-none outline-none transition-[background-color,color,transform,opacity] duration-150 active:scale-[0.98] focus-visible:ring-2 focus-visible:ring-[#007aff] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-40 data-[pending]:opacity-65 [&_svg]:shrink-0 ${SIZES[size]} ${VARIANTS[variant]} ${className}`}
      {...rest}
    >
      {icon && iconPosition === 'start' && icon}
      {children}
      {icon && iconPosition === 'end' && icon}
    </Button>
  )
}

export function AppButtonGroup({
  children,
  className = '',
  ...rest
}: {
  children?: ReactNode
  className?: string
} & Omit<ComponentProps<typeof Toolbar>, 'children' | 'className'>) {
  return (
    <Toolbar
      className={`inline-flex h-10 shrink-0 items-center rounded-full border border-black/[0.1] bg-white p-1 dark:border-white/[0.12] dark:bg-zinc-900 ${className}`}
      {...rest}
    >
      {children}
    </Toolbar>
  )
}

export function AppButtonGroupItem({
  children,
  className = '',
  render,
  ...rest
}: {
  children?: ReactNode
  className?: string
} & Omit<ComponentProps<typeof ToolbarButton>, 'className'>) {
  return (
    <ToolbarButton
      render={render}
      className={`inline-flex h-8 min-w-8 cursor-pointer items-center justify-center gap-1.5 rounded-full px-3 text-sm font-medium whitespace-nowrap text-neutral-800 outline-none select-none transition-colors duration-150 hover:bg-black/[0.05] focus-visible:ring-2 focus-visible:ring-[#007aff] disabled:pointer-events-none disabled:opacity-40 dark:text-neutral-200 dark:hover:bg-white/[0.08] [&_svg]:size-4 [&_svg]:shrink-0 ${className}`}
      {...rest}
    >
      {children}
    </ToolbarButton>
  )
}

export function AppButtonGroupSeparator({
  className = '',
  ...rest
}: { className?: string } & Omit<HTMLAttributes<HTMLDivElement>, 'className'>) {
  return (
    <ToolbarSeparator
      className={`mx-0.5 h-4 w-px shrink-0 bg-black/[0.08] dark:bg-white/[0.12] ${className}`}
      {...rest}
    />
  )
}
