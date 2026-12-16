import {
  Download,
  MoreHorizontal,
  Plus,
  Search,
  Trash2,
  TrendingDown,
  TrendingUp,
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
  AppSelect,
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

const TYPE_OPTIONS = [
  { value: 'all', label: 'Tất cả loại' },
  { value: 'income', label: 'Chỉ Khoản Thu (+)' },
  { value: 'expense', label: 'Chỉ Khoản Chi (−)' },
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
    let salesRevenue = 0
    let salesCogs = 0
    const byCategory = new Map<string, { income: number; expense: number }>()

    for (const tx of periodTxs) {
      const cur = byCategory.get(tx.category) ?? { income: 0, expense: 0 }
      if (tx.type === 'income') {
        income += tx.amount
        cur.income += tx.amount
        if (tx.category === 'sale') {
          salesRevenue += tx.amount
          salesCogs += tx.cogs ?? 0
        }
      } else {
        expense += tx.amount
        cur.expense += tx.amount
      }
      byCategory.set(tx.category, cur)
    }

    return {
      income,
      expense,
      net: income - expense,
      salesRevenue,
      salesCogs,
      grossProfit: salesRevenue - salesCogs,
      byCategory: Array.from(byCategory.entries()),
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

  return (
    <div className="flex flex-col gap-7">
      {/* Header — 40px controls */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-neutral-900 sm:text-[28px] dark:text-white">
            Sổ Thu & Chi
          </h1>
          <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
            Dòng tiền thực thu, thực chi và lãi gộp bán hàng (VNĐ).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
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

      {/* Period Controls — exact 40px height match */}
      <div className="flex flex-wrap items-center justify-between gap-3">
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

        {period !== 'all' && (
          <AppDatePicker surface="page" value={pickedDate} onChange={setPickedDate} label="Mốc ngày thống kê" />
        )}
      </div>

      {/* Focal AppCard: Monochrome Period Summary */}
      <AppCard className="p-5 sm:p-6">
        <div className="grid grid-cols-1 divide-y divide-black/[0.06] sm:grid-cols-2 sm:gap-y-5 sm:divide-y-0 xl:grid-cols-4 xl:gap-y-0 xl:divide-x dark:divide-white/[0.08]">
          <div className="pb-4 sm:pr-5 sm:pb-0">
            <div className="flex items-center gap-2 text-xs font-medium text-neutral-500 dark:text-neutral-400">
              <span className="size-1.5 rounded-full bg-emerald-500" />
              Tổng Thu
            </div>
            <div className={`mt-2 whitespace-nowrap text-xl font-semibold text-neutral-900 sm:text-2xl dark:text-white ${blurClass}`}>
              <span className="text-emerald-600 dark:text-emerald-400">+</span>
              <RollingCounter value={summary.income} locales="vi-VN" /> ₫
            </div>
          </div>

          <div className="py-4 sm:py-0 sm:pl-5 xl:px-5">
            <div className="flex items-center gap-2 text-xs font-medium text-neutral-500 dark:text-neutral-400">
              <span className="size-1.5 rounded-full bg-rose-500" />
              Tổng Chi
            </div>
            <div className={`mt-2 whitespace-nowrap text-xl font-semibold text-neutral-900 sm:text-2xl dark:text-white ${blurClass}`}>
              <span className="text-rose-500">−</span>
              <RollingCounter value={summary.expense} locales="vi-VN" /> ₫
            </div>
          </div>

          <div className="py-4 sm:pr-5 sm:py-0 xl:px-5">
            <div className="text-xs font-medium text-neutral-500 dark:text-neutral-400">Dòng tiền ròng</div>
            <div className={`mt-2 whitespace-nowrap text-xl font-semibold text-neutral-900 sm:text-2xl dark:text-white ${blurClass}`}>
              {summary.net > 0 ? '+' : summary.net < 0 ? '−' : ''}
              <RollingCounter value={Math.abs(summary.net)} locales="vi-VN" /> ₫
            </div>
          </div>

          <div className="pt-4 sm:pt-0 sm:pl-5">
            <div className="text-xs font-medium text-neutral-500 dark:text-neutral-400">Lãi gộp bán hàng</div>
            <div className={`mt-2 whitespace-nowrap text-xl font-semibold text-neutral-900 sm:text-2xl dark:text-white ${blurClass}`}>
              {summary.grossProfit < 0 ? '−' : ''}
              <RollingCounter value={Math.abs(summary.grossProfit)} locales="vi-VN" /> ₫
            </div>
            <div className={`mt-1 whitespace-nowrap text-xs text-neutral-500 dark:text-neutral-400 ${blurClass}`}>
              Vốn: {formatVND(summary.salesCogs)}
            </div>
          </div>
        </div>

        {summary.byCategory.length > 0 && (
          <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-black/[0.06] pt-4 text-xs dark:border-white/[0.08]">
            {summary.byCategory.map(([cat, vals]) => (
              <div key={cat} className="flex items-center gap-1.5">
                <span className="text-neutral-500 dark:text-neutral-400">
                  {TX_CATEGORY_LABELS[cat as keyof typeof TX_CATEGORY_LABELS] ?? cat}:
                </span>
                {vals.income > 0 && (
                  <span className={`font-mono font-medium text-neutral-900 dark:text-white ${blurClass}`}>
                    +{formatVND(vals.income)}
                  </span>
                )}
                {vals.expense > 0 && (
                  <span className={`font-mono font-medium text-neutral-600 dark:text-neutral-300 ${blurClass}`}>
                    −{formatVND(vals.expense)}
                  </span>
                )}
              </div>
            ))}
          </div>
        )}
      </AppCard>

      {/* Flat Filter & Ledger Table — uniform 40px height */}
      <section className="flex flex-col gap-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <AppInput
            surface="page"
            value={search}
            onValueChange={setSearch}
            placeholder="Tìm nội dung, khách hàng, ghi chú..."
            clearLabel="Xóa"
            start={<Search />}
            className="w-full sm:w-80"
          />

          <div className="w-full sm:w-52">
            <AppSelect
              surface="page"
              options={TYPE_OPTIONS}
              value={typeFilter}
              onValueChange={(v) => v && setTypeFilter(v as TypeFilter)}
            />
          </div>
        </div>

        {visibleTxs.length === 0 ? (
          <div className="border-y border-black/[0.07] py-12 text-center text-sm text-neutral-500 dark:border-white/[0.08]">
            Chưa có giao dịch nào trong khoảng thời gian đã chọn.
          </div>
        ) : (
          <div className="overflow-x-auto border-y border-black/[0.07] dark:border-white/[0.08]">
            <table className="w-full min-w-[640px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-black/[0.06] text-[11px] font-semibold uppercase tracking-wider text-neutral-500 dark:border-white/[0.08] dark:text-neutral-400">
                  <th className="py-2.5 pr-4">Ngày</th>
                  <th className="py-2.5 pr-4">Nội dung</th>
                  <th className="py-2.5 pr-4">Phân loại</th>
                  <th className="py-2.5 pr-4 text-right">Số tiền</th>
                  <th className="w-12 py-2.5" />
                </tr>
              </thead>
              <tbody className="divide-y divide-black/[0.06] dark:divide-white/[0.07]">
                {visibleTxs.map((tx) => (
                  <tr
                    key={tx.id}
                    className="transition-colors hover:bg-[#eceef2] dark:hover:bg-[#141418]"
                  >
                    <td className="py-3 pr-4 whitespace-nowrap text-xs text-neutral-500 dark:text-neutral-400">
                      <div>{formatDateVN(tx.date)}</div>
                      <div className="text-[11px] opacity-70">{formatDateTimeVN(tx.timestamp).split(' ')[0]}</div>
                    </td>
                    <td className="py-3 pr-4">
                      <div className="font-medium text-neutral-900 dark:text-white">{tx.title}</div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-x-3 text-xs text-neutral-500 dark:text-neutral-400">
                        {tx.customerName && <span>Khách: {tx.customerName}</span>}
                        {tx.cogs !== undefined && tx.cogs > 0 && (
                          <span className={blurClass}>
                            Vốn {formatVND(tx.cogs)} · Lãi {formatVND(tx.amount - tx.cogs)}
                          </span>
                        )}
                        {tx.note && <span>{tx.note}</span>}
                      </div>
                    </td>
                    <td className="py-3 pr-4 whitespace-nowrap text-xs text-neutral-500 dark:text-neutral-400">
                      {TX_CATEGORY_LABELS[tx.category]}
                    </td>
                    <td
                      className={`py-3 pr-4 text-right font-mono text-sm font-semibold whitespace-nowrap text-neutral-900 dark:text-white ${blurClass}`}
                    >
                      <span className={tx.type === 'income' ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-500'}>
                        {tx.type === 'income' ? '+' : '−'}
                      </span>
                      {formatVND(tx.amount)}
                    </td>
                    <td className="py-3 text-right">
                      <AppMenu>
                        <AppMenuTrigger
                          aria-label="Tùy chọn giao dịch"
                          className="inline-flex size-9 cursor-pointer items-center justify-center rounded-full border border-black/[0.08] bg-white text-neutral-700 transition-colors hover:bg-neutral-100 outline-none focus-visible:ring-2 focus-visible:ring-[#007aff] dark:border-white/[0.12] dark:bg-zinc-900 dark:text-neutral-200 dark:hover:bg-zinc-800"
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
