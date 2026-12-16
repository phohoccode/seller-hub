import {
  Accordion,
  AccordionHeader,
  AccordionItem,
  AccordionPanel,
  AccordionTrigger,
} from '@ui-sdk/react/accordion'
import { ChevronDown } from 'lucide-react'
import type { ReactNode } from 'react'

export function AppAccordion({
  children,
  value,
  defaultValue,
  onValueChange,
  multiple = false,
  collapsible = true,
  className = '',
}: {
  children: ReactNode
  value?: string[]
  defaultValue?: string[]
  onValueChange?: (value: string[]) => void
  multiple?: boolean
  collapsible?: boolean
  className?: string
}) {
  return (
    <Accordion
      value={value}
      defaultValue={defaultValue}
      onValueChange={(next) => onValueChange?.(next)}
      multiple={multiple}
      collapsible={collapsible}
      className={`flex flex-col gap-3 ${className}`}
    >
      {children}
    </Accordion>
  )
}

export function AppAccordionItem({
  value,
  children,
  className = '',
}: {
  value: string
  children: ReactNode
  className?: string
}) {
  return (
    <AccordionItem
      value={value}
      className={`overflow-hidden rounded-[22px] border border-black/[0.08] bg-white dark:border-white/[0.1] dark:bg-[#141417] ${className}`}
    >
      {children}
    </AccordionItem>
  )
}

export function AppAccordionTrigger({
  children,
  className = '',
}: {
  children: ReactNode
  className?: string
}) {
  return (
    <AccordionHeader className="m-0">
      <AccordionTrigger
        className={`group flex w-full cursor-pointer items-center justify-between gap-4 px-5 py-4 text-left text-[15px] font-semibold text-neutral-900 outline-none select-none transition-colors hover:bg-black/[0.02] focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#007aff] dark:text-white dark:hover:bg-white/[0.03] ${className}`}
      >
        <div className="min-w-0 flex-1">{children}</div>
        <ChevronDown
          aria-hidden
          className="size-4 shrink-0 text-neutral-400 transition-transform duration-200 group-data-[open]:rotate-180"
        />
      </AccordionTrigger>
    </AccordionHeader>
  )
}

export function AppAccordionContent({
  children,
  className = '',
}: {
  children: ReactNode
  className?: string
}) {
  return (
    <AccordionPanel className="border-t border-black/[0.06] dark:border-white/[0.08]">
      <div className={`px-5 py-4 ${className}`}>{children}</div>
    </AccordionPanel>
  )
}
