import {
  Calendar,
  CalendarDay,
  CalendarGrid,
  CalendarHeading,
  CalendarNext,
  CalendarPrevious,
  CalendarWeekday,
  CalendarWeekdays,
  CalendarWeeks,
} from '@ui-sdk/react/calendar'
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight } from 'lucide-react'
import { useState } from 'react'
import { formatDateVN, todayDateStr } from '@/utils/format'
import { AppPopover, AppPopoverContent, AppPopoverTrigger } from './Overlay'

export function AppDatePicker({
  value,
  onChange,
  label = 'Chọn ngày',
  surface = 'dialog',
  size = 'md',
  className = '',
}: {
  value: string
  onChange: (value: string) => void
  label?: string
  surface?: 'page' | 'dialog'
  size?: 'sm' | 'md' | 'responsive'
  className?: string
}) {
  const [open, setOpen] = useState(false)
  const today = todayDateStr()
  const initialMonth = /^\d{4}-\d{2}-\d{2}$/.test(value) ? value.slice(0, 7) : today.slice(0, 7)
  const [viewMonth, setViewMonth] = useState(initialMonth)

  const displayText =
    surface === 'page' && value === today
      ? `Hôm nay, ${formatDateVN(value)}`
      : formatDateVN(value) || 'Chọn ngày'

  const triggerBg =
    surface === 'page'
      ? 'bg-white hover:bg-neutral-50 dark:bg-zinc-900 dark:hover:bg-zinc-800'
      : 'bg-zinc-100 hover:bg-zinc-200/70 dark:bg-zinc-800 dark:hover:bg-zinc-700/80'

  const sizeClass =
    size === 'sm'
      ? 'h-8 px-3 text-xs gap-1.5 [&_svg]:size-3.5'
      : size === 'responsive'
        ? 'h-8 px-3 text-xs gap-1.5 [&_svg]:size-3.5 md:h-10 md:px-4 md:text-sm md:gap-2.5 md:[&_svg]:size-4'
        : 'h-10 px-4 text-sm gap-2.5 [&_svg]:size-4'

  return (
    <AppPopover
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        if (next && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
          setViewMonth(value.slice(0, 7))
        }
      }}
    >
      <AppPopoverTrigger
        aria-label={label}
        className={`inline-flex shrink-0 cursor-pointer items-center justify-between rounded-full border border-black/[0.1] font-medium whitespace-nowrap text-neutral-900 outline-none select-none transition-colors focus-visible:ring-2 focus-visible:ring-[#007aff] dark:border-white/[0.12] dark:text-white ${sizeClass} ${triggerBg} ${className}`}
      >
        <CalendarIcon aria-hidden className="shrink-0 text-[#007aff]" />
        <span className="tabular-nums">{displayText}</span>
      </AppPopoverTrigger>

      <AppPopoverContent className="w-[300px] p-3.5">
        <Calendar
          value={/^\d{4}-\d{2}-\d{2}$/.test(value) ? value : undefined}
          onValueChange={(next) => {
            if (typeof next === 'string' && next) {
              onChange(next)
              setOpen(false)
            }
          }}
          month={viewMonth}
          onMonthChange={setViewMonth}
          locale="vi-VN"
          weekStartsOn={1}
          weekdayFormat="short"
          showOutsideDays
          today={today}
        >
          <div className="mb-3 flex items-center justify-between gap-2">
            <CalendarPrevious
              aria-label="Tháng trước"
              className="flex size-8 cursor-pointer items-center justify-center rounded-full text-neutral-600 transition-colors hover:bg-black/[0.06] outline-none focus-visible:ring-2 focus-visible:ring-[#007aff] dark:text-neutral-300 dark:hover:bg-white/[0.1]"
            >
              <ChevronLeft className="size-4" />
            </CalendarPrevious>
            <CalendarHeading className="text-sm font-semibold capitalize text-neutral-900 dark:text-white" />
            <CalendarNext
              aria-label="Tháng sau"
              className="flex size-8 cursor-pointer items-center justify-center rounded-full text-neutral-600 transition-colors hover:bg-black/[0.06] outline-none focus-visible:ring-2 focus-visible:ring-[#007aff] dark:text-neutral-300 dark:hover:bg-white/[0.1]"
            >
              <ChevronRight className="size-4" />
            </CalendarNext>
          </div>

          <CalendarGrid className="w-full border-separate border-spacing-0.5 text-center">
            <CalendarWeekdays>
              {(index) => (
                <CalendarWeekday
                  index={index}
                  className="pb-1.5 text-[11px] font-medium text-neutral-400 dark:text-neutral-500"
                />
              )}
            </CalendarWeekdays>
            <CalendarWeeks>
              {(cell) => (
                <CalendarDay
                  value={cell.date}
                  className="size-9 cursor-pointer rounded-full text-[13px] font-medium tabular-nums text-neutral-800 outline-none select-none transition-colors hover:bg-black/[0.06] focus-visible:ring-2 focus-visible:ring-[#007aff] data-[disabled]:pointer-events-none data-[disabled]:opacity-30 data-[outside]:text-neutral-400/45 data-[today]:font-semibold data-[today]:ring-1 data-[today]:ring-inset data-[today]:ring-[#007aff] data-[selected]:bg-[#007aff] data-[selected]:font-semibold data-[selected]:text-white data-[selected]:hover:bg-[#006be0] dark:text-neutral-200 dark:hover:bg-white/[0.1] dark:data-[outside]:text-neutral-600"
                />
              )}
            </CalendarWeeks>
          </CalendarGrid>

          <div className="mt-3 flex items-center justify-between border-t border-black/[0.06] pt-2.5 dark:border-white/[0.08]">
            <span className="font-mono text-xs text-neutral-500 dark:text-neutral-400">
              {value ? formatDateVN(value) : 'Chưa chọn'}
            </span>
            <button
              type="button"
              onClick={() => {
                onChange(today)
                setViewMonth(today.slice(0, 7))
                setOpen(false)
              }}
              className="cursor-pointer rounded-full bg-black/[0.05] px-3 py-1 text-xs font-medium text-[#007aff] transition-colors hover:bg-[#007aff]/12 dark:bg-white/[0.08] dark:hover:bg-[#007aff]/20"
            >
              Về hôm nay
            </button>
          </div>
        </Calendar>
      </AppPopoverContent>
    </AppPopover>
  )
}
