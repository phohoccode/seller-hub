import { Input, InputClear, InputGroup } from '@ui-sdk/react/input'
import {
  PasswordInput,
  PasswordInputControl,
  PasswordInputToggle,
} from '@ui-sdk/react/password-input'
import { Dices, Eye, EyeOff, X } from 'lucide-react'
import type { ComponentProps, ReactNode } from 'react'
import { copyPasswordQuietly, generateStrongPassword } from '@/utils/password'
import { toast } from './Toaster'

export function AppInput({
  start,
  end,
  clearable = true,
  clearLabel = 'Xóa',
  surface = 'dialog',
  className = '',
  inputClassName = '',
  ...rest
}: {
  start?: ReactNode
  end?: ReactNode
  clearable?: boolean
  clearLabel?: string
  surface?: 'dialog' | 'page'
  className?: string
  inputClassName?: string
} & Omit<ComponentProps<typeof Input>, 'className' | 'render'>) {
  const surfaceClass =
    surface === 'page'
      ? 'bg-white dark:bg-zinc-900'
      : 'bg-zinc-100 dark:bg-zinc-800'

  return (
    <InputGroup
      data-drawer-no-drag=""
      className={`flex h-10 items-center gap-2 rounded-full border border-black/[0.1] px-3.5 text-sm text-neutral-900 transition-colors focus-within:border-[#007aff] focus-within:ring-2 focus-within:ring-[#007aff]/20 dark:border-white/[0.12] dark:text-white [&_svg]:size-4 [&_svg]:shrink-0 ${surfaceClass} ${className}`}
    >
      {start && <span className="flex shrink-0 items-center text-neutral-400">{start}</span>}
      <Input
        className={`h-full min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-neutral-400 md:text-sm dark:placeholder:text-neutral-500 ${inputClassName}`}
        {...rest}
      />
      {end && <span className="flex shrink-0 items-center text-neutral-400">{end}</span>}
      {clearable && (
        <InputClear
          aria-label={clearLabel}
          className="hidden size-5 shrink-0 cursor-pointer items-center justify-center rounded-full bg-black/[0.08] text-neutral-600 transition hover:bg-black/[0.14] [[data-filled]_&]:inline-flex dark:bg-white/[0.12] dark:text-neutral-300 dark:hover:bg-white/[0.2] [&_svg]:size-3"
        >
          <X aria-hidden="true" />
        </InputClear>
      )}
    </InputGroup>
  )
}

export function AppPasswordInput({
  value,
  onValueChange,
  placeholder = 'Mật khẩu tài khoản',
  required,
  name,
  disabled,
  generatable = false,
  surface = 'dialog',
  className = '',
  inputClassName = '',
}: {
  value?: string
  onValueChange?: (value: string) => void
  placeholder?: string
  required?: boolean
  name?: string
  disabled?: boolean
  generatable?: boolean
  surface?: 'dialog' | 'page'
  className?: string
  inputClassName?: string
}) {
  const surfaceClass =
    surface === 'page'
      ? 'bg-white dark:bg-zinc-900'
      : 'bg-zinc-100 dark:bg-zinc-800'

  const handleGenerate = async () => {
    const next = generateStrongPassword(18)
    onValueChange?.(next)
    const copied = await copyPasswordQuietly(next)
    toast.success(
      copied
        ? `Đã tạo mật khẩu mạnh & sao chép: ${next}`
        : `Đã tạo mật khẩu mạnh: ${next}`,
    )
  }

  return (
    <PasswordInput
      data-drawer-no-drag=""
      value={value}
      onValueChange={(val) => onValueChange?.(val)}
      required={required}
      name={name}
      disabled={disabled}
      className={`flex h-10 w-full items-center gap-1.5 rounded-full border border-black/[0.1] px-3.5 text-sm text-neutral-900 transition-colors focus-within:border-[#007aff] focus-within:ring-2 focus-within:ring-[#007aff]/20 dark:border-white/[0.12] dark:text-white ${surfaceClass} ${className}`}
    >
      <PasswordInputControl
        placeholder={placeholder}
        className={`h-full min-w-0 flex-1 bg-transparent font-mono text-base outline-none placeholder:font-sans placeholder:text-neutral-400 md:text-sm dark:placeholder:text-neutral-500 ${inputClassName}`}
      />
      {generatable && !disabled && (
        <button
          type="button"
          onClick={() => void handleGenerate()}
          title="Tạo mật khẩu mạnh (18 ký tự)"
          aria-label="Tạo mật khẩu mạnh"
          className="flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-full text-[#007aff] transition hover:bg-[#007aff]/10 active:scale-95 [&_svg]:size-4"
        >
          <Dices aria-hidden="true" />
        </button>
      )}
      <PasswordInputToggle
        aria-label="Hiện hoặc ẩn mật khẩu"
        className="flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-full text-neutral-500 transition hover:bg-black/[0.06] hover:text-neutral-900 dark:text-neutral-400 dark:hover:bg-white/[0.1] dark:hover:text-white [&_svg]:size-4"
      >
        {(state) =>
          state.visible ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />
        }
      </PasswordInputToggle>
    </PasswordInput>
  )
}
