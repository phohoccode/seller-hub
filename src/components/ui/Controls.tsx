import { Checkbox, CheckboxIndicator } from '@ui-sdk/react/checkbox'
import { Field, FieldDescription, FieldLabel } from '@ui-sdk/react/field'
import {
  Slider,
  SliderControl,
  SliderIndicator,
  SliderThumb,
  SliderTrack,
  SliderValue,
} from '@ui-sdk/react/slider'
import { Switch, SwitchThumb } from '@ui-sdk/react/switch'
import { Check } from 'lucide-react'

export function AppCheckbox({
  checked,
  onChange,
  label,
  description,
  disabled = false,
  color = 'bg-[#007aff] border-[#007aff]',
}: {
  checked: boolean
  onChange: (checked: boolean) => void
  label?: string
  description?: string
  disabled?: boolean
  color?: string
}) {
  const box = (
    <Checkbox
      checked={checked}
      onCheckedChange={(next) => onChange(next === true)}
      disabled={disabled}
      className={`flex size-5 shrink-0 cursor-pointer items-center justify-center rounded-md border transition-colors outline-none focus-visible:ring-2 focus-visible:ring-[#007aff] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-40 ${
        checked
          ? `${color} text-white`
          : 'border-black/20 bg-white dark:border-white/25 dark:bg-zinc-900'
      }`}
    >
      <CheckboxIndicator className="flex items-center justify-center text-white">
        <Check aria-hidden className="size-3.5 stroke-[2.75]" />
      </CheckboxIndicator>
    </Checkbox>
  )

  if (!label) return box

  return (
    <Field className={`flex ${description ? 'items-start' : 'items-center'} gap-2.5`}>
      <div className={description ? 'pt-0.5' : 'flex items-center'}>{box}</div>
      <div className="flex flex-col">
        <FieldLabel className="cursor-pointer text-[13px] leading-5 font-medium text-neutral-900 select-none dark:text-white">
          {label}
        </FieldLabel>
        {description && (
          <FieldDescription className="text-xs text-neutral-500 dark:text-neutral-400">
            {description}
          </FieldDescription>
        )}
      </div>
    </Field>
  )
}

export function AppSwitch({
  checked,
  onChange,
  label,
  description,
  disabled = false,
  flat = false,
}: {
  checked: boolean
  onChange: (checked: boolean) => void
  label: string
  description?: string
  disabled?: boolean
  flat?: boolean
}) {
  return (
    <Field
      className={
        flat
          ? 'flex items-center justify-between gap-4 py-4'
          : 'flex items-center justify-between gap-4 rounded-2xl border border-black/[0.07] bg-black/[0.02] px-4 py-3 dark:border-white/[0.08] dark:bg-white/[0.03]'
      }
    >
      <div className="flex flex-col">
        <FieldLabel className="cursor-pointer text-sm font-medium text-neutral-900 select-none dark:text-white">
          {label}
        </FieldLabel>
        {description && (
          <FieldDescription className="mt-0.5 text-xs text-neutral-500 dark:text-neutral-400">
            {description}
          </FieldDescription>
        )}
      </div>
      <Switch
        checked={checked}
        onCheckedChange={(next) => onChange(next === true)}
        disabled={disabled}
        className="relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full border border-transparent bg-black/[0.14] p-0.5 transition-colors duration-200 outline-none focus-visible:ring-2 focus-visible:ring-[#007aff] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-40 data-[checked]:bg-[#007aff] dark:bg-white/[0.16]"
      >
        <SwitchThumb className="pointer-events-none block size-6 rounded-full bg-white shadow-sm transition-transform duration-200 ease-out data-[checked]:translate-x-5" />
      </Switch>
    </Field>
  )
}

export function AppSlider({
  value,
  onChange,
  min = 0,
  max = 100,
  step = 1,
  label,
  unit = '',
}: {
  value: number
  onChange: (val: number) => void
  min?: number
  max?: number
  step?: number
  label: string
  unit?: string
}) {
  return (
    <Field className="flex flex-col gap-2">
      <Slider
        value={value}
        onValueChange={(next) => {
          if (typeof next === 'number') onChange(next)
        }}
        min={min}
        max={max}
        step={step}
        className="flex flex-col gap-2"
      >
        <div className="flex items-center justify-between text-xs">
          <FieldLabel className="font-medium text-neutral-600 dark:text-neutral-300">
            {label}
          </FieldLabel>
          <span className="font-mono font-semibold text-neutral-900 dark:text-white">
            <SliderValue />
            {unit}
          </span>
        </div>
        <SliderControl className="relative flex h-7 w-full cursor-pointer touch-none items-center select-none">
          <SliderTrack className="relative h-1.5 w-full rounded-full bg-black/[0.1] dark:bg-white/[0.14]">
            <SliderIndicator className="absolute inset-y-0 left-0 rounded-full bg-[#007aff]" />
            <SliderThumb
              aria-label={label}
              className="top-1/2 block size-5 -translate-x-1/2 -translate-y-1/2 rounded-full border border-black/15 bg-white shadow-sm transition-transform duration-100 hover:scale-110 active:scale-95 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-[#007aff] dark:border-white/20"
            />
          </SliderTrack>
        </SliderControl>
      </Slider>
    </Field>
  )
}
