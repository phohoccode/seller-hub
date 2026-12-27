import {
  CircleDollarSign,
  MoreHorizontal,
  Plus,
  Search,
  Trash2,
  TrendingDown,
  TrendingUp,
  Wallet,
  X,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import {
  AppButton,
  AppCard,
  AppConfirmAlert,
  AppDatePicker,
  AppInput,
  AppMenu,
  AppMenuContent,
  AppMenuItem,
  AppMenuItemIcon,
  AppMenuTrigger,
  AppPagination,
  AppSelect,
  AppTabs,
  RollingCounter,
  toast,
  usePagination,
} from '@/components/ui'
import type {
  AppSettings,
  CashTransaction,
  TransactionCategory,
  TransactionType,
} from '@/types/seller'
import {
  TX_CATEGORY_LABELS,
  addDaysToDate,
  formatDateTimeVN,
  formatDateVN,
  formatVND,
  todayDateStr,
} from '@/utils/format'

type PeriodMode = 'day' | 'week' | 'month' | 'all'
type TypeFilter = 'all' | TransactionType
type CategoryFilter = 'all' | TransactionCategory

const PERIOD_OPTIONS: Array<{ value: PeriodMode; label: string }> = [
  { value: 'day', label: 'Theo ngày' },
  { value: 'week', label: '7 ngày' },
  { value: 'month', label: 'Trong tháng' },
  { value: 'all', label: 'Tất cả' },
]

const TYPE_FILTER_OPTIONS: Array<{ value: TypeFilter; label: string }> = [
  { value: 'all', label: 'Tất cả' },
  { value: 'income', label: 'Thu' },
  { value: 'expense', label: 'Chi' },
]

export function FinanceView({
  transactions,
  settings,
  onOpenManualTx,
  onDeleteTx,
}: {
  transactions: CashTransaction[]
  settings: AppSettings
  onOpenManualTx: (type: TransactionType, date: string) => void
  onDeleteTx: (id: string) => Promise<void>
}) {
  const [period, setPeriod] = useState<PeriodMode>('day')
  const [pickedDate, setPickedDate] = useState(todayDateStr())
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all')
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all')
  const [search, setSearch] = useState('')
  const [deleteTxTarget, setDeleteTxTarget] = useState<CashTransaction | null>(null)

  const blurClass = settings.privacyMode ? 'privacy-blur' : ''

  const periodTxs = useMemo(() => {
    const startOfWeek = addDaysToDate(pickedDate, -6)
    const monthPrefix = pickedDate.slice(0, 7)

    return transactions.filter((tx) => {
      if (period === 'day') return tx.date === pickedDate
      if (period === 'week') return tx.date >= startOfWeek && tx.date <= pickedDate
      if (period === 'month') return tx.date.startsWith(monthPrefix)
      return true
    })
  }, [transactions, period, pickedDate])

  const summary = useMemo(() => {
    let income = 0
    let expense = 0
    let incomeCount = 0
    let expenseCount = 0
    let salesRevenue = 0
    let salesCogs = 0

    const byCategory = new Map<
      TransactionCategory,
      { category: TransactionCategory; count: number; total: number; type: TransactionType }
    >()

    for (const tx of periodTxs) {
      if (tx.type === 'income') {
        income += tx.amount
        incomeCount += 1
        if (tx.category === 'sale') {
          salesRevenue += tx.amount
          salesCogs += tx.cogs ?? 0
        }
      } else {
        expense += tx.amount
        expenseCount += 1
      }

      const existing = byCategory.get(tx.category)
      if (existing) {
        existing.count += 1
        existing.total += tx.amount
      } else {
        byCategory.set(tx.category, {
          category: tx.category,
          count: 1,
          total: tx.amount,
          type: tx.type,
        })
      }
    }

    const grossProfit = salesRevenue - salesCogs
    const margin = salesRevenue > 0 ? Math.round((grossProfit / salesRevenue) * 100) : 0
    const categoryBreakdown = Array.from(byCategory.values()).sort((a, b) => b.total - a.total)

    return {
      income,
      expense,
      incomeCount,
      expenseCount,
      net: income - expense,
      salesRevenue,
      salesCogs,
      grossProfit,
      margin,
      categoryBreakdown,
    }
  }, [periodTxs])

  const visibleTxs = useMemo(() => {
    const q = search.trim().toLowerCase()
    return periodTxs.filter((tx) => {
      if (typeFilter !== 'all' && tx.type !== typeFilter) return false
      if (categoryFilter !== 'all' && tx.category !== categoryFilter) return false
      if (!q) return true
      const hay = [tx.title, tx.customerName, tx.note, TX_CATEGORY_LABELS[tx.category]]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
      return hay.includes(q)
    })
  }, [periodTxs, typeFilter, categoryFilter, search])

  const pagination = usePagination(
    visibleTxs,
    `${period}|${pickedDate}|${typeFilter}|${categoryFilter}|${search}`,
  )
  const pagedTxs = pagination.pagedItems

  const periodSubtitle = useMemo(() => {
    const countLabel = `${periodTxs.length} giao dịch`
    if (period === 'day') return `${countLabel} · Ngày ${formatDateVN(pickedDate)}`
    if (period === 'week') {
      return `${countLabel} · ${formatDateVN(addDaysToDate(pickedDate, -6))} – ${formatDateVN(pickedDate)}`
    }
    if (period === 'month') {
      const [y, m] = pickedDate.split('-')
      return `${countLabel} · Tháng ${m}/${y}`
    }
    return `${countLabel} · Toàn bộ lịch sử`
  }, [period, pickedDate, periodTxs.length])

  return (
    <div className="flex flex-col gap-6">
      {/* Compact Header — Date picker + Actions unified in 1 row */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-neutral-900 sm:text-[28px] dark:text-white">
            Sổ Thu & Chi
          </h1>
          <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
            {periodSubtitle}
          </p>
        </div>

        <div className="flex flex-nowrap items-center gap-2 md:gap-2.5">
          {period !== 'all' && (
            <AppDatePicker
              surface="page"
              size="responsive"
              value={pickedDate}
              onChange={setPickedDate}
              label="Mốc ngày thống kê"
            />
          )}

          <AppButton
            size="responsive"
            variant="primary"
            onClick={() => onOpenManualTx('income', pickedDate)}
            icon={<Plus />}
            iconPosition="start"
          >
            Ghi Thu / Chi
          </AppButton>
        </div>
      </div>

      {/* Unified Ledger Summary Strip — 2x2 on mobile/tablet, 4-col on desktop */}
      <AppCard aria-label="Tổng kết sổ thu chi">
        <div className="grid grid-cols-2 xl:grid-cols-4">
          {/* 1. Tổng Thu */}
          <div className="flex flex-col justify-between gap-1.5 p-3.5 sm:gap-2 sm:p-5">
            <div className="flex items-center justify-between gap-1.5">
              <span className="text-[11px] font-medium text-neutral-500 sm:text-xs dark:text-neutral-400">
                Tổng Thu
              </span>
              <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-600 sm:size-6 dark:text-emerald-400">
                <TrendingUp className="size-3 sm:size-3.5" />
              </span>
            </div>
            <div
              className={`whitespace-nowrap text-lg font-semibold tracking-tight text-neutral-900 sm:text-2xl dark:text-white ${blurClass}`}
            >
              <span className="text-emerald-600 dark:text-emerald-400">+</span>
              <RollingCounter value={summary.income} locales="vi-VN" /> ₫
            </div>
            <span className="text-[11px] leading-snug text-neutral-500 sm:text-xs dark:text-neutral-400">
              {summary.incomeCount} khoản thu
            </span>
          </div>

          {/* 2. Tổng Chi */}
          <div className="flex flex-col justify-between gap-1.5 border-l border-black/[0.06] p-3.5 sm:gap-2 sm:p-5 dark:border-white/[0.08]">
            <div className="flex items-center justify-between gap-1.5">
              <span className="text-[11px] font-medium text-neutral-500 sm:text-xs dark:text-neutral-400">
                Tổng Chi
              </span>
              <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-rose-500/10 text-rose-500 sm:size-6">
                <TrendingDown className="size-3 sm:size-3.5" />
              </span>
            </div>
            <div
              className={`whitespace-nowrap text-lg font-semibold tracking-tight text-neutral-900 sm:text-2xl dark:text-white ${blurClass}`}
            >
              <span className="text-rose-500">−</span>
              <RollingCounter value={summary.expense} locales="vi-VN" /> ₫
            </div>
            <span className="text-[11px] leading-snug text-neutral-500 sm:text-xs dark:text-neutral-400">
              {summary.expenseCount} khoản chi
            </span>
          </div>

          {/* 3. Chênh lệch Thu − Chi */}
          <div className="flex flex-col justify-between gap-1.5 border-t border-black/[0.06] p-3.5 sm:gap-2 sm:p-5 xl:border-t-0 xl:border-l dark:border-white/[0.08]">
            <div className="flex items-center justify-between gap-1.5">
              <span className="text-[11px] font-medium text-neutral-500 sm:text-xs dark:text-neutral-400">
                Chênh lệch Thu − Chi
              </span>
              <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-black/[0.05] text-neutral-700 sm:size-6 dark:bg-white/[0.08] dark:text-neutral-200">
                <Wallet className="size-3 sm:size-3.5" />
              </span>
            </div>
            <div
              className={`whitespace-nowrap text-lg font-semibold tracking-tight text-neutral-900 sm:text-2xl dark:text-white ${blurClass}`}
            >
              {summary.net > 0 ? (
                <span className="text-emerald-600 dark:text-emerald-400">+</span>
              ) : summary.net < 0 ? (
                <span className="text-rose-500">−</span>
              ) : null}
              <RollingCounter value={Math.abs(summary.net)} locales="vi-VN" /> ₫
            </div>
            <span className="text-[11px] leading-snug text-neutral-500 sm:text-xs dark:text-neutral-400">
              Thu − Chi
            </span>
          </div>

          {/* 4. Lãi bán hàng */}
          <div className="flex flex-col justify-between gap-1.5 border-t border-l border-black/[0.06] p-3.5 sm:gap-2 sm:p-5 xl:border-t-0 dark:border-white/[0.08]">
            <div className="flex items-center justify-between gap-1.5">
              <span className="text-[11px] font-medium text-neutral-500 sm:text-xs dark:text-neutral-400">
                Lãi bán hàng
              </span>
              <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-[#007aff]/10 text-[#007aff] sm:size-6">
                <CircleDollarSign className="size-3 sm:size-3.5" />
              </span>
            </div>
            <div
              className={`whitespace-nowrap text-lg font-semibold tracking-tight text-neutral-900 sm:text-2xl dark:text-white ${blurClass}`}
            >
              {summary.grossProfit < 0 && <span className="text-rose-500">−</span>}
              <RollingCounter value={Math.abs(summary.grossProfit)} locales="vi-VN" /> ₫
            </div>
            <div
              className={`flex flex-wrap items-center gap-x-1.5 text-[11px] leading-snug text-neutral-500 sm:text-xs dark:text-neutral-400 ${blurClass}`}
            >
              <span className="whitespace-nowrap">Vốn {formatVND(summary.salesCogs)}</span>
              {summary.salesRevenue > 0 && (
                <span className="whitespace-nowrap">· Tỉ lệ lãi {summary.margin}%</span>
              )}
            </div>
          </div>
        </div>

        {/* Clickable Category Breakdown Pills */}
        {summary.categoryBreakdown.length > 0 && (
          <div className="flex min-w-0 items-center gap-2 border-t border-black/[0.06] px-3.5 py-3 sm:px-5 sm:py-3.5 dark:border-white/[0.08]">
            <span className="shrink-0 text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
              Phân loại:
            </span>
            <div className="flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {summary.categoryBreakdown.map((entry) => {
                const active = categoryFilter === entry.category
                return (
                  <button
                    key={entry.category}
                    type="button"
                    aria-pressed={active}
                    onClick={(e) => {
                      e.currentTarget.scrollIntoView({
                        behavior: 'smooth',
                        inline: 'nearest',
                        block: 'nearest',
                      })
                      setCategoryFilter((prev) =>
                        prev === entry.category ? 'all' : entry.category,
                      )
                    }}
                    className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${
                      active
                        ? 'border-[#007aff] bg-[#007aff]/12 text-[#007aff]'
                        : 'border-black/[0.07] bg-black/[0.025] text-neutral-700 hover:bg-black/[0.05] dark:border-white/[0.09] dark:bg-white/[0.04] dark:text-neutral-300 dark:hover:bg-white/[0.08]'
                    }`}
                  >
                    <span>{TX_CATEGORY_LABELS[entry.category]}</span>
                    <span className="opacity-65">({entry.count})</span>
                    <span className={`font-mono font-semibold ${blurClass}`}>
                      {formatVND(entry.total)}
                    </span>
                  </button>
                )
              })}
              {categoryFilter !== 'all' && (
                <button
                  type="button"
                  onClick={() => setCategoryFilter('all')}
                  className="inline-flex shrink-0 cursor-pointer items-center gap-1 whitespace-nowrap rounded-full px-2 py-1 text-[11px] font-medium text-neutral-500 transition hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-white"
                >
                  <X className="size-3" />
                  Bỏ lọc
                </button>
              )}
            </div>
          </div>
        )}
      </AppCard>

      {/* Unified Toolbar + Clean 4-Column Flat Ledger Table */}
      <section className="flex min-w-0 flex-col gap-4">
        {/* Mobile Compact Filters: Search + 2-column Select (< md) */}
        <div className="flex min-w-0 flex-col gap-2 md:hidden">
          <AppInput
            surface="page"
            value={search}
            onValueChange={setSearch}
            placeholder="Tìm nội dung, khách hàng..."
            clearLabel="Xóa"
            start={<Search />}
            className="w-full"
          />
          <div className="grid grid-cols-2 gap-2">
            <div className="min-w-0">
              <AppSelect
                surface="page"
                value={period}
                onValueChange={(v) => v && setPeriod(v as PeriodMode)}
                options={PERIOD_OPTIONS}
              />
            </div>
            <div className="min-w-0">
              <AppSelect
                surface="page"
                value={typeFilter}
                onValueChange={(v) => v && setTypeFilter(v as TypeFilter)}
                options={[
                  { value: 'all', label: 'Tất cả Thu/Chi' },
                  { value: 'income', label: 'Chỉ Thu' },
                  { value: 'expense', label: 'Chỉ Chi' },
                ]}
              />
            </div>
          </div>
        </div>

        {/* Desktop Unified Toolbar (>= md) */}
        <div className="hidden min-w-0 gap-3 md:flex md:flex-col xl:flex-row xl:items-center xl:justify-between">
          <AppTabs
            aria-label="Kỳ thống kê"
            value={period}
            onValueChange={setPeriod}
            size="md"
            options={PERIOD_OPTIONS}
          />

          <div className="flex min-w-0 items-center gap-2.5">
            <AppInput
              surface="page"
              value={search}
              onValueChange={setSearch}
              placeholder="Tìm nội dung, khách hàng..."
              clearLabel="Xóa"
              start={<Search />}
              className="w-64"
            />

            <AppTabs
              aria-label="Lọc theo loại giao dịch"
              value={typeFilter}
              onValueChange={setTypeFilter}
              size="md"
              options={TYPE_FILTER_OPTIONS}
            />
          </div>
        </div>

        {visibleTxs.length === 0 ? (
          <div className="border-y border-black/[0.07] py-12 text-center text-sm text-neutral-500 dark:border-white/[0.08]">
            Chưa có giao dịch nào phù hợp với bộ lọc hiện tại.
          </div>
        ) : (
          <>
            {/* Mobile Stacked Cards (< md) */}
            <div className="flex flex-col gap-2.5 md:hidden">
              {pagedTxs.map((tx) => (
                <div
                  key={tx.id}
                  className="flex flex-col gap-2 rounded-2xl border border-black/[0.08] bg-white p-3.5 dark:border-white/[0.1] dark:bg-[#141417]"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 break-words [overflow-wrap:anywhere] text-sm font-semibold text-neutral-900 dark:text-white">
                      {tx.title}
                    </div>
                    <span
                      className={`shrink-0 font-mono text-sm font-semibold whitespace-nowrap text-neutral-900 dark:text-white ${blurClass}`}
                    >
                      <span
                        className={
                          tx.type === 'income'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-rose-500'
                        }
                      >
                        {tx.type === 'income' ? '+' : '−'}
                      </span>
                      {formatVND(tx.amount)}
                    </span>
                  </div>

                  {(tx.customerName || (tx.cogs !== undefined && tx.cogs > 0) || tx.note) && (
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs text-neutral-500 dark:text-neutral-400">
                      {tx.customerName && <span>Khách: {tx.customerName}</span>}
                      {tx.cogs !== undefined && tx.cogs > 0 && (
                        <span className={blurClass}>
                          Vốn {formatVND(tx.cogs)} · Lãi {formatVND(tx.amount - tx.cogs)}
                        </span>
                      )}
                      {tx.note && (
                        <span className="break-words [overflow-wrap:anywhere]">{tx.note}</span>
                      )}
                    </div>
                  )}

                  <div className="flex items-center justify-between gap-2 pt-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs text-neutral-500 dark:text-neutral-400">
                        {formatDateVN(tx.date)} · {formatDateTimeVN(tx.timestamp).split(' ')[0]}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setCategoryFilter((prev) =>
                            prev === tx.category ? 'all' : tx.category,
                          )
                        }
                        className={`inline-flex cursor-pointer items-center rounded-full px-2.5 py-0.5 text-[11px] font-medium transition ${
                          categoryFilter === tx.category
                            ? 'bg-[#007aff]/15 text-[#007aff]'
                            : 'bg-black/[0.05] text-neutral-700 hover:bg-black/[0.09] dark:bg-white/[0.08] dark:text-neutral-300 dark:hover:bg-white/[0.14]'
                        }`}
                      >
                        {TX_CATEGORY_LABELS[tx.category]}
                      </button>
                    </div>

                    <AppMenu>
                      <AppMenuTrigger
                        aria-label="Tùy chọn giao dịch"
                        className="inline-flex size-8 cursor-pointer items-center justify-center rounded-full text-neutral-400 transition-colors hover:bg-black/[0.06] hover:text-neutral-900 outline-none focus-visible:ring-2 focus-visible:ring-[#007aff] dark:text-neutral-500 dark:hover:bg-white/[0.1] dark:hover:text-white"
                      >
                        <MoreHorizontal className="size-4" />
                      </AppMenuTrigger>
                      <AppMenuContent align="end">
                        <AppMenuItem destructive onSelect={() => setDeleteTxTarget(tx)}>
                          <AppMenuItemIcon>
                            <Trash2 />
                          </AppMenuItemIcon>
                          <span>Xóa giao dịch</span>
                        </AppMenuItem>
                      </AppMenuContent>
                    </AppMenu>
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop Table (>= md) */}
            <div className="hidden overflow-x-auto border-y border-black/[0.07] md:block dark:border-white/[0.08]">
            <table className="w-full min-w-[640px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-black/[0.06] text-[11px] font-semibold uppercase tracking-wider text-neutral-500 dark:border-white/[0.08] dark:text-neutral-400">
                  <th className="w-28 py-2.5 pr-4">Thời gian</th>
                  <th className="py-2.5 pr-4">Nội dung</th>
                  <th className="w-44 py-2.5 pr-4">Phân loại</th>
                  <th className="w-36 py-2.5 pr-3 text-right">Số tiền</th>
                  <th className="w-10 py-2.5" />
                </tr>
              </thead>
              <tbody className="divide-y divide-black/[0.06] dark:divide-white/[0.07]">
                {pagedTxs.map((tx) => (
                  <tr
                    key={tx.id}
                    className="transition-colors hover:bg-black/[0.025] dark:hover:bg-white/[0.03]"
                  >
                    <td className="py-3 pr-4 align-middle whitespace-nowrap text-xs text-neutral-500 dark:text-neutral-400">
                      <div className="font-medium text-neutral-700 dark:text-neutral-300">
                        {formatDateVN(tx.date)}
                      </div>
                      <div className="text-[11px] opacity-75">
                        {formatDateTimeVN(tx.timestamp).split(' ')[0]}
                      </div>
                    </td>
                    <td className="py-3 pr-4 align-middle">
                      <div className="break-words [overflow-wrap:anywhere] font-medium text-neutral-900 dark:text-white">
                        {tx.title}
                      </div>
                      {(tx.customerName || (tx.cogs !== undefined && tx.cogs > 0) || tx.note) && (
                        <div className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs text-neutral-500 dark:text-neutral-400">
                          {tx.customerName && <span>Khách: {tx.customerName}</span>}
                          {tx.cogs !== undefined && tx.cogs > 0 && (
                            <span className={blurClass}>
                              Vốn {formatVND(tx.cogs)} · Lãi {formatVND(tx.amount - tx.cogs)}
                            </span>
                          )}
                          {tx.note && (
                            <span className="break-words [overflow-wrap:anywhere]">{tx.note}</span>
                          )}
                        </div>
                      )}
                    </td>
                    <td className="py-3 pr-4 align-middle whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() =>
                          setCategoryFilter((prev) =>
                            prev === tx.category ? 'all' : tx.category,
                          )
                        }
                        className={`inline-flex cursor-pointer items-center rounded-full px-2.5 py-0.5 text-[11px] font-medium transition ${
                          categoryFilter === tx.category
                            ? 'bg-[#007aff]/15 text-[#007aff]'
                            : 'bg-black/[0.05] text-neutral-700 hover:bg-black/[0.09] dark:bg-white/[0.08] dark:text-neutral-300 dark:hover:bg-white/[0.14]'
                        }`}
                      >
                        {TX_CATEGORY_LABELS[tx.category]}
                      </button>
                    </td>
                    <td
                      className={`py-3 pr-3 text-right align-middle font-mono text-sm font-semibold whitespace-nowrap text-neutral-900 dark:text-white ${blurClass}`}
                    >
                      <span
                        className={
                          tx.type === 'income'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-rose-500'
                        }
                      >
                        {tx.type === 'income' ? '+' : '−'}
                      </span>
                      {formatVND(tx.amount)}
                    </td>
                    <td className="py-3 text-right align-middle">
                      <AppMenu>
                        <AppMenuTrigger
                          aria-label="Tùy chọn giao dịch"
                          className="inline-flex size-8 cursor-pointer items-center justify-center rounded-full text-neutral-400 transition-colors hover:bg-black/[0.06] hover:text-neutral-900 outline-none focus-visible:ring-2 focus-visible:ring-[#007aff] dark:text-neutral-500 dark:hover:bg-white/[0.1] dark:hover:text-white"
                        >
                          <MoreHorizontal className="size-4" />
                        </AppMenuTrigger>
                        <AppMenuContent align="end">
                          <AppMenuItem destructive onSelect={() => setDeleteTxTarget(tx)}>
                            <AppMenuItemIcon>
                              <Trash2 />
                            </AppMenuItemIcon>
                            <span>Xóa giao dịch</span>
                          </AppMenuItem>
                        </AppMenuContent>
                      </AppMenu>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
            </div>

            <AppPagination
              page={pagination.page}
              pageSize={pagination.pageSize}
              totalItems={pagination.totalItems}
              totalPages={pagination.totalPages}
              startIndex={pagination.startIndex}
              endIndex={pagination.endIndex}
              onPageChange={pagination.setPage}
              onPageSizeChange={pagination.setPageSize}
            />
          </>
        )}
      </section>

      <AppConfirmAlert
        open={Boolean(deleteTxTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTxTarget(null)
        }}
        title="Xóa giao dịch này?"
        description={
          deleteTxTarget ? (
            <>
              Bạn chắc chắn muốn xóa phiếu{' '}
              <b className="text-neutral-900 dark:text-white">{deleteTxTarget.title}</b> (
              <span className="font-mono font-semibold">
                {deleteTxTarget.type === 'income' ? '+' : '−'}
                {formatVND(deleteTxTarget.amount)}
              </span>
              , ngày {formatDateVN(deleteTxTarget.date)})? Tổng Thu/Chi trong báo cáo sẽ tự động
              tính lại và không thể hoàn tác.
            </>
          ) : null
        }
        confirmLabel="Xóa giao dịch"
        onConfirm={async () => {
          if (!deleteTxTarget) return
          await onDeleteTx(deleteTxTarget.id)
          toast.success('Đã xóa giao dịch.')
          setDeleteTxTarget(null)
        }}
      />
    </div>
  )
}
