import {
  CircleDollarSign,
  Download,
  MoreHorizontal,
  Plus,
  Search,
  Trash2,
  TrendingDown,
  TrendingUp,
  Wallet,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import {
  AppActionMenuTrigger,
  AppButton,
  AppCard,
  AppConfirmAlert,
  AppDatePicker,
  AppInput,
  AppMenu,
  AppMenuContent,
  AppMenuGroup,
  AppMenuGroupLabel,
  AppMenuItem,
  AppMenuItemIcon,
  AppMenuSeparator,
  AppMenuTrigger,
  AppTabs,
  RollingCounter,
  toast,
} from '@/components/ui'
import type { AppSettings, CashTransaction, TransactionType } from '@/types/seller'
import { exportTransactionsCSV } from '@/utils/export'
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
    }

    const grossProfit = salesRevenue - salesCogs
    const margin = salesRevenue > 0 ? Math.round((grossProfit / salesRevenue) * 100) : 0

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
    }
  }, [periodTxs])

  const visibleTxs = useMemo(() => {
    const q = search.trim().toLowerCase()
    return periodTxs.filter((tx) => {
      if (typeFilter !== 'all' && tx.type !== typeFilter) return false
      if (!q) return true
      const hay = [tx.title, tx.customerName, tx.note, TX_CATEGORY_LABELS[tx.category]]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
      return hay.includes(q)
    })
  }, [periodTxs, typeFilter, search])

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

        <div className="flex flex-wrap items-center gap-2.5">
          {period !== 'all' && (
            <AppDatePicker
              surface="page"
              value={pickedDate}
              onChange={setPickedDate}
              label="Mốc ngày thống kê"
            />
          )}

          <AppMenu>
            <AppActionMenuTrigger label="Thao tác" />
            <AppMenuContent align="end">
              <AppMenuGroup>
                <AppMenuGroupLabel>Ghi nhận nhanh</AppMenuGroupLabel>
                <AppMenuItem onSelect={() => onOpenManualTx('income', pickedDate)}>
                  <AppMenuItemIcon>
                    <TrendingUp />
                  </AppMenuItemIcon>
                  <span>Ghi Khoản Thu (+)</span>
                </AppMenuItem>
                <AppMenuItem onSelect={() => onOpenManualTx('expense', pickedDate)}>
                  <AppMenuItemIcon>
                    <TrendingDown />
                  </AppMenuItemIcon>
                  <span>Ghi Khoản Chi (−)</span>
                </AppMenuItem>
              </AppMenuGroup>
              <AppMenuSeparator />
              <AppMenuGroup>
                <AppMenuGroupLabel>Dữ liệu</AppMenuGroupLabel>
                <AppMenuItem
                  onSelect={() => {
                    exportTransactionsCSV(visibleTxs)
                    toast.success('Đã xuất file CSV sổ Thu & Chi.')
                  }}
                >
                  <AppMenuItemIcon>
                    <Download />
                  </AppMenuItemIcon>
                  <span>Xuất CSV Sổ Thu & Chi</span>
                </AppMenuItem>
              </AppMenuGroup>
            </AppMenuContent>
          </AppMenu>

          <AppButton
            size="md"
            variant="primary"
            onClick={() => onOpenManualTx('income', pickedDate)}
            icon={<Plus />}
            iconPosition="start"
          >
            Ghi Thu / Chi
          </AppButton>
        </div>
      </div>

      {/* 4 Minimalist Apple KPI Cards — synced with DashboardView */}
      <section
        aria-label="Tổng hợp dòng tiền"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        <AppCard className="flex flex-col justify-between gap-2.5 p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
              Tổng Thu
            </span>
            <span className="flex size-7 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
              <TrendingUp className="size-3.5" />
            </span>
          </div>
          <div className={`whitespace-nowrap text-2xl font-semibold tracking-tight text-neutral-900 dark:text-white ${blurClass}`}>
            <span className="text-emerald-600 dark:text-emerald-400">+</span>
            <RollingCounter value={summary.income} locales="vi-VN" /> ₫
          </div>
          <span className="text-xs text-neutral-500 dark:text-neutral-400">
            {summary.incomeCount} khoản thu
          </span>
        </AppCard>

        <AppCard className="flex flex-col justify-between gap-2.5 p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
              Tổng Chi
            </span>
            <span className="flex size-7 items-center justify-center rounded-full bg-rose-500/10 text-rose-500">
              <TrendingDown className="size-3.5" />
            </span>
          </div>
          <div className={`whitespace-nowrap text-2xl font-semibold tracking-tight text-neutral-900 dark:text-white ${blurClass}`}>
            <span className="text-rose-500">−</span>
            <RollingCounter value={summary.expense} locales="vi-VN" /> ₫
          </div>
          <span className="text-xs text-neutral-500 dark:text-neutral-400">
            {summary.expenseCount} khoản chi
          </span>
        </AppCard>

        <AppCard className="flex flex-col justify-between gap-2.5 p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
              Dòng tiền ròng
            </span>
            <span className="flex size-7 items-center justify-center rounded-full bg-black/[0.05] text-neutral-700 dark:bg-white/[0.08] dark:text-neutral-200">
              <Wallet className="size-3.5" />
            </span>
          </div>
          <div className={`whitespace-nowrap text-2xl font-semibold tracking-tight text-neutral-900 dark:text-white ${blurClass}`}>
            {summary.net > 0 ? '+' : summary.net < 0 ? '−' : ''}
            <RollingCounter value={Math.abs(summary.net)} locales="vi-VN" /> ₫
          </div>
          <span className="text-xs text-neutral-500 dark:text-neutral-400">
            {summary.net > 0
              ? 'Dòng tiền dương'
              : summary.net < 0
                ? 'Chi vượt thu'
                : 'Cân bằng thu chi'}
          </span>
        </AppCard>

        <AppCard className="flex flex-col justify-between gap-2.5 p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
              Lãi gộp bán hàng
            </span>
            <span className="flex size-7 items-center justify-center rounded-full bg-[#007aff]/10 text-[#007aff]">
              <CircleDollarSign className="size-3.5" />
            </span>
          </div>
          <div className={`whitespace-nowrap text-2xl font-semibold tracking-tight text-neutral-900 dark:text-white ${blurClass}`}>
            {summary.grossProfit < 0 ? '−' : ''}
            <RollingCounter value={Math.abs(summary.grossProfit)} locales="vi-VN" /> ₫
          </div>
          <span className={`text-xs text-neutral-500 dark:text-neutral-400 ${blurClass}`}>
            Vốn {formatVND(summary.salesCogs)}
            {summary.salesRevenue > 0 ? ` · Biên ${summary.margin}%` : ''}
          </span>
        </AppCard>
      </section>

      {/* Unified Toolbar + Clean 4-Column Flat Ledger Table */}
      <section className="flex flex-col gap-4">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
          <AppTabs
            aria-label="Kỳ thống kê"
            value={period}
            onValueChange={setPeriod}
            size="md"
            mobileGrid
            options={[
              { value: 'day', label: 'Theo ngày' },
              { value: 'week', label: '7 ngày' },
              { value: 'month', label: 'Trong tháng' },
              { value: 'all', label: 'Tất cả' },
            ]}
          />

          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
            <AppInput
              surface="page"
              value={search}
              onValueChange={setSearch}
              placeholder="Tìm nội dung, khách hàng..."
              clearLabel="Xóa"
              start={<Search />}
              className="w-full sm:w-64"
            />

            <AppTabs
              aria-label="Lọc theo loại giao dịch"
              value={typeFilter}
              onValueChange={setTypeFilter}
              size="md"
              options={[
                { value: 'all', label: 'Tất cả' },
                { value: 'income', label: 'Thu' },
                { value: 'expense', label: 'Chi' },
              ]}
            />
          </div>
        </div>

        {visibleTxs.length === 0 ? (
          <div className="border-y border-black/[0.07] py-12 text-center text-sm text-neutral-500 dark:border-white/[0.08]">
            Chưa có giao dịch nào phù hợp với bộ lọc hiện tại.
          </div>
        ) : (
          <div className="overflow-x-auto border-y border-black/[0.07] dark:border-white/[0.08]">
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
                {visibleTxs.map((tx) => (
                  <tr
                    key={tx.id}
                    className="transition-colors hover:bg-black/[0.025] dark:hover:bg-white/[0.03]"
                  >
                    <td className="py-3.5 pr-4 align-middle whitespace-nowrap text-xs text-neutral-500 dark:text-neutral-400">
                      <div className="font-medium text-neutral-700 dark:text-neutral-300">
                        {formatDateVN(tx.date)}
                      </div>
                      <div className="text-[11px] opacity-75">
                        {formatDateTimeVN(tx.timestamp).split(' ')[0]}
                      </div>
                    </td>
                    <td className="py-3.5 pr-4 align-middle">
                      <div className="font-medium text-neutral-900 dark:text-white">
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
                          {tx.note && <span>{tx.note}</span>}
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 pr-4 align-middle whitespace-nowrap">
                      <span className="inline-flex items-center rounded-full bg-black/[0.05] px-2.5 py-0.5 text-[11px] font-medium text-neutral-700 dark:bg-white/[0.08] dark:text-neutral-300">
                        {TX_CATEGORY_LABELS[tx.category]}
                      </span>
                    </td>
                    <td
                      className={`py-3.5 pr-3 text-right align-middle font-mono text-sm font-semibold whitespace-nowrap text-neutral-900 dark:text-white ${blurClass}`}
                    >
                      <span className={tx.type === 'income' ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-500'}>
                        {tx.type === 'income' ? '+' : '−'}
                      </span>
                      {formatVND(tx.amount)}
                    </td>
                    <td className="py-3.5 text-right align-middle">
                      <AppMenu>
                        <AppMenuTrigger
                          aria-label="Tùy chọn giao dịch"
                          className="inline-flex size-8 cursor-pointer items-center justify-center rounded-full text-neutral-400 transition-colors hover:bg-black/[0.06] hover:text-neutral-900 outline-none focus-visible:ring-2 focus-visible:ring-[#007aff] dark:text-neutral-500 dark:hover:bg-white/[0.1] dark:hover:text-white"
                        >
                          <MoreHorizontal className="size-4" />
                        </AppMenuTrigger>
                        <AppMenuContent align="end">
                          <AppMenuItem
                            destructive
                            onSelect={() => setDeleteTxTarget(tx)}
                          >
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
              , ngày {formatDateVN(deleteTxTarget.date)})? Tổng Thu/Chi trong báo cáo sẽ tự động tính lại và không thể hoàn tác.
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
