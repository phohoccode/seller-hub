import type { HTMLAttributes, ReactNode } from 'react'

export function AppCard({
  children,
  className = '',
  ...rest
}: {
  children?: ReactNode
  className?: string
} & Omit<HTMLAttributes<HTMLDivElement>, 'children' | 'className'>) {
  return (
    <div
      className={`rounded-[22px] border border-black/[0.08] bg-white dark:border-white/[0.1] dark:bg-[#141417] ${className}`}
      {...rest}
    >
      {children}
    </div>
  )
}
