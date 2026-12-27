import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { AppSelect } from './Select'

export const DEFAULT_PAGE_SIZE = 20
const PAGE_SIZE_OPTIONS = [
  { value: '20', label: '20 / trang' },
  { value: '50', label: '50 / trang' },
  { value: '100', label: '100 / trang' },
]

export function usePagination<T>(items: T[], resetKey: string, initialPageSize = DEFAULT_PAGE_SIZE) {
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(initialPageSize)

  useEffect(() => {
    setPage(1)
  }, [resetKey])

  const totalItems = items.length
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize))
  const safePage = Math.min(Math.max(1, page), totalPages)
  const startIndex = (safePage - 1) * pageSize
  const endIndex = Math.min(startIndex + pageSize, totalItems)

  const pagedItems = useMemo(
    () => items.slice(startIndex, endIndex),
    [items, startIndex, endIndex],
  )

  return {
    page: safePage,
    pageSize,
    totalItems,
    totalPages,
    startIndex,
    endIndex,
    pagedItems,
    setPage,
    setPageSize: (nextSize: number) => {
      setPageSize(nextSize)
      setPage(1)
    },
  }
}

function getPageTokens(current: number, total: number): Array<number | 'ellipsis'> {
  if (total <= 5) {
    return Array.from({ length: total }, (_, i) => i + 1)
  }
  const tokens: Array<number | 'ellipsis'> = [1]
  if (current > 3) tokens.push('ellipsis')
  const start = Math.max(2, current - 1)
  const end = Math.min(total - 1, current + 1)
  for (let p = start; p <= end; p++) {
    tokens.push(p)
  }
  if (current < total - 2) tokens.push('ellipsis')
  tokens.push(total)
  return tokens
}

export function AppPagination({
  page,
  pageSize,
  totalItems,
  totalPages,
  startIndex,
  endIndex,
  onPageChange,
  onPageSizeChange,
}: {
  page: number
  pageSize: number
  totalItems: number
  totalPages: number
  startIndex: number
  endIndex: number
  onPageChange: (page: number) => void
  onPageSizeChange: (size: number) => void
}) {
  if (totalItems <= DEFAULT_PAGE_SIZE) return null

  const tokens = getPageTokens(page, totalPages)

  const goTo = (target: number, anchor: HTMLElement) => {
    const next = Math.min(Math.max(1, target), totalPages)
    if (next === page) return
    onPageChange(next)
    anchor.closest('main')?.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return (
    <div className="flex flex-col items-center justify-between gap-3 pt-1 sm:flex-row">
      <div className="flex items-center gap-2.5 text-xs text-neutral-500 dark:text-neutral-400">
        <span className="tabular-nums">
          Hiển thị{' '}
          <b className="font-semibold text-neutral-900 dark:text-white">
            {startIndex + 1}–{endIndex}
          </b>{' '}
          / {totalItems}
        </span>

        <div className="w-28">
          <AppSelect
            surface="page"
            size="sm"
            value={String(pageSize)}
            onValueChange={(v) => v && onPageSizeChange(Number(v))}
            options={PAGE_SIZE_OPTIONS}
          />
        </div>
      </div>

      {totalPages > 1 && (
        <nav aria-label="Phân trang" className="flex items-center gap-1">
          <button
            type="button"
            disabled={page <= 1}
            onClick={(e) => goTo(page - 1, e.currentTarget)}
            aria-label="Trang trước"
            className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-full border border-black/[0.1] bg-white px-2.5 text-xs font-medium text-neutral-700 transition hover:bg-neutral-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-white/[0.12] dark:bg-zinc-900 dark:text-neutral-200 dark:hover:bg-zinc-800"
          >
            <ChevronLeft className="size-3.5" />
            <span className="hidden sm:inline">Trước</span>
          </button>

          {tokens.map((token, idx) =>
            token === 'ellipsis' ? (
              <span
                key={`e-${idx}`}
                className="inline-flex size-8 items-center justify-center text-xs text-neutral-400 select-none"
              >
                …
              </span>
            ) : (
              <button
                key={token}
                type="button"
                aria-current={token === page ? 'page' : undefined}
                onClick={(e) => goTo(token, e.currentTarget)}
                className={`inline-flex size-8 cursor-pointer items-center justify-center rounded-full text-xs font-medium tabular-nums transition ${
                  token === page
                    ? 'bg-[#007aff] text-white'
                    : 'border border-black/[0.1] bg-white text-neutral-700 hover:bg-neutral-50 dark:border-white/[0.12] dark:bg-zinc-900 dark:text-neutral-200 dark:hover:bg-zinc-800'
                }`}
              >
                {token}
              </button>
            ),
          )}

          <button
            type="button"
            disabled={page >= totalPages}
            onClick={(e) => goTo(page + 1, e.currentTarget)}
            aria-label="Trang sau"
            className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-full border border-black/[0.1] bg-white px-2.5 text-xs font-medium text-neutral-700 transition hover:bg-neutral-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-white/[0.12] dark:bg-zinc-900 dark:text-neutral-200 dark:hover:bg-zinc-800"
          >
            <span className="hidden sm:inline">Sau</span>
            <ChevronRight className="size-3.5" />
          </button>
        </nav>
      )}
    </div>
  )
}
