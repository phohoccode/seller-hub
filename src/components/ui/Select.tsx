import {
  Select,
  SelectContent,
  SelectItem,
  SelectLabel,
  SelectList,
  SelectTrigger,
  SelectValue,
} from '@ui-sdk/react/select'
import { ChevronDown } from 'lucide-react'
import type { ReactNode } from 'react'

export type AppSelectOption = {
  value: string
  label: ReactNode
  disabled?: boolean
}

export function AppSelect({
  label,
  options,
  value,
  defaultValue,
  onValueChange,
  placeholder,
  disabled,
  name,
  surface = 'dialog',
  size = 'md',
  className = '',
}: {
  label?: ReactNode
  options: AppSelectOption[]
  value?: string | null
  defaultValue?: string | null
  onValueChange?: (value: string | null) => void
  placeholder?: string
  disabled?: boolean
  name?: string
  surface?: 'dialog' | 'page'
  size?: 'sm' | 'md'
  className?: string
}) {
  const controlled = value !== undefined ? { value } : {}
  const initial = defaultValue !== undefined ? { defaultValue } : {}

  const triggerSurface =
    surface === 'page'
      ? 'bg-white hover:bg-zinc-50 dark:bg-zinc-900 dark:hover:bg-zinc-800'
      : 'bg-zinc-100 hover:bg-zinc-200/70 dark:bg-zinc-800 dark:hover:bg-zinc-700/80'

  const triggerSize =
    size === 'sm'
      ? 'h-8 pr-2.5 pl-3 text-xs gap-1.5 [&_svg]:size-3.5'
      : 'h-10 pr-3.5 pl-4 text-sm gap-2 [&_svg]:size-4'

  return (
    <Select
      {...controlled}
      {...initial}
      onValueChange={(next: unknown) => onValueChange?.((next as string | null) ?? null)}
      placeholder={placeholder}
      disabled={disabled}
      name={name}
    >
      <div className={`flex w-full min-w-0 flex-col gap-1.5 ${className}`}>
        {label ? (
          <SelectLabel className="text-xs font-medium text-neutral-900/70 dark:text-white/70">
            {label}
          </SelectLabel>
        ) : null}
        <SelectTrigger
          className={`flex w-full min-w-0 cursor-pointer items-center justify-between rounded-full border border-black/[0.1] font-medium text-neutral-900 outline-none select-none transition-colors focus-visible:ring-2 focus-visible:ring-[#007aff] disabled:cursor-not-allowed disabled:opacity-40 dark:border-white/[0.12] dark:text-white [&_span]:min-w-0 [&_span]:truncate ${triggerSize} ${triggerSurface}`}
        >
          <SelectValue />
          <ChevronDown aria-hidden className="shrink-0 opacity-60" />
        </SelectTrigger>
      </div>
      <SelectContent
        sideOffset={6}
        className="z-50 w-(--anchor-width) min-w-44 origin-(--transform-origin) rounded-2xl border border-black/[0.1] bg-white/95 p-1.5 text-sm text-neutral-900 shadow-lg backdrop-blur-xl outline-none transition-[opacity,scale] duration-150 ease-out data-[starting-style]:scale-[0.97] data-[starting-style]:opacity-0 data-[ending-style]:scale-[0.97] data-[ending-style]:opacity-0 dark:border-white/[0.12] dark:bg-neutral-900/95 dark:text-white"
      >
        <SelectList className="max-h-64 overflow-y-auto rounded-xl outline-none">
          {options.map((o) => (
            <SelectItem
              key={o.value}
              value={o.value}
              disabled={o.disabled}
              className="flex h-9 cursor-pointer items-center rounded-xl px-3 font-medium outline-none select-none data-[disabled]:cursor-not-allowed data-[disabled]:opacity-40 data-[highlighted]:bg-black/[0.06] data-[selected]:font-semibold data-[selected]:text-[#007aff] dark:data-[highlighted]:bg-white/[0.1]"
            >
              <span className="truncate">{o.label}</span>
            </SelectItem>
          ))}
        </SelectList>
      </SelectContent>
    </Select>
  )
}
