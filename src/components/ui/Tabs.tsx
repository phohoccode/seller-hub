import {
  SegmentedControl,
  SegmentedControlIndicator,
  SegmentedControlItem,
} from '@ui-sdk/react/segmented-control'
import type { ReactNode } from 'react'

export type AppTabOption<T extends string> = {
  value: T
  label: ReactNode
  icon?: ReactNode
  disabled?: boolean
  'aria-label'?: string
}

export function AppTabs<T extends string>({
  options,
  value,
  onValueChange,
  orientation = 'horizontal',
  size = 'md',
  stretch = false,
  mobileGrid = false,
  className = '',
  indicatorClassName = 'bg-white shadow-xs dark:bg-neutral-800',
  ...aria
}: {
  options: readonly AppTabOption<T>[]
  value: T | null
  onValueChange: (value: T) => void
  'aria-label': string
  orientation?: 'horizontal' | 'vertical'
  size?: 'sm' | 'md' | 'lg'
  stretch?: boolean
  mobileGrid?: boolean
  className?: string
  indicatorClassName?: string
}) {
  const vertical = orientation === 'vertical'
  const itemHeight =
    size === 'sm'
      ? 'h-7 px-3 text-xs'
      : size === 'lg'
        ? 'h-9 px-4 text-sm'
        : mobileGrid
          ? 'h-8 px-2 text-[13px] sm:px-3.5 sm:text-sm'
          : 'h-8 px-3.5 text-sm'
  const containerRadius = vertical ? 'rounded-2xl' : mobileGrid ? 'rounded-2xl sm:rounded-full' : 'rounded-full'
  const itemRadius = vertical ? 'rounded-xl' : mobileGrid ? 'rounded-xl sm:rounded-full' : 'rounded-full'

  const layoutClass = vertical
    ? 'inline-flex w-full flex-col items-stretch'
    : mobileGrid
      ? 'grid w-full grid-cols-2 sm:inline-flex sm:w-auto sm:items-center'
      : stretch
        ? 'inline-flex w-full items-center'
        : 'inline-flex max-w-full items-center overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden'

  return (
    <SegmentedControl<T>
      aria-label={aria['aria-label']}
      value={value}
      onValueChange={(next) => {
        if (next !== null) onValueChange(next)
      }}
      orientation={orientation}
      className={`${layoutClass} gap-1 ${containerRadius} bg-black/[0.05] p-1 dark:bg-white/[0.08] ${className}`}
    >
      <SegmentedControlIndicator
        className={`pointer-events-none ${itemRadius} ${indicatorClassName}`}
      />
      {options.map((opt) => {
        const selected = opt.value === value
        return (
          <SegmentedControlItem
            key={opt.value}
            value={opt.value}
            disabled={opt.disabled}
            aria-label={opt['aria-label']}
            className={`relative z-10 inline-flex items-center ${
              opt.disabled ? 'cursor-not-allowed opacity-45' : 'cursor-pointer'
            } ${
              vertical ? 'justify-start px-3' : 'justify-center'
            } ${stretch && !vertical ? 'flex-1' : ''} gap-2 ${itemRadius} ${itemHeight} font-medium whitespace-nowrap outline-none select-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-[#007aff] [&_svg]:size-4 [&_svg]:shrink-0 ${
              selected
                ? 'text-neutral-900 dark:text-white'
                : 'text-neutral-500 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-white'
            }`}
          >
            {opt.icon}
            <span>{opt.label}</span>
          </SegmentedControlItem>
        )
      })}
    </SegmentedControl>
  )
}
