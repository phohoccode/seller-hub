import {
  ArrowRight,
  Check,
  CircleDollarSign,
  Clock,
  Layers,
  Package,
  Plus,
  Receipt,
  RotateCcw,
  TrendingDown,
  TrendingUp,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import {
  AppActionMenuTrigger,
  AppButton,
  AppButtonGroup,
  AppButtonGroupItem,
  AppButtonGroupSeparator,
  AppCard,
  AppDatePicker,
  AppMenu,
  AppMenuContent,
  AppMenuGroup,
  AppMenuGroupLabel,
  AppMenuItem,
  AppMenuItemIcon,
  AppMenuSeparator,
  AppTabs,
  RollingCounter,
  toast,
} from '@/components/ui'
import type {
  ActiveTab,
  AppSettings,
  CashTransaction,
  InventoryItem,
  MailEntry,
  ProductCategory,
  SlotAssignment,
} from '@/types/seller'
import {
  TX_CATEGORY_LABELS,
  addDaysToDate,
  daysUntil,
  formatDateTimeVN,
  formatDateVN,
  formatExpiryLabel,
  formatVND,
  getActiveAssignments,
  getExpiryState,
  getItemPrimaryLabel,
  getRemainingSlots,
  isAssignmentUnpaid,
  todayDateStr,
} from '@/utils/format'

type ChartRange = '7' | '14' | '30'
type TxScope = 'day' | 'recent'
type AlertFilter = 'all' | 'customer' | 'origin'

function computeDayMetrics(transactions: CashTransaction[], date: string) {
  const dayTxs = transactions.filter((t) => t.date === date)
  let totalIncome = 0
  let totalExpense = 0
  let salesRevenue = 0
  let salesCogs = 0
  let saleCount = 0
  let expenseCount = 0

  for (const tx of dayTxs) {
    if (tx.type === 'income') {
      totalIncome += tx.amount
      if (tx.category === 'sale') {
        salesRevenue += tx.amount
        salesCogs += tx.cogs ?? 0
        saleCount++
      }
    } else {
      totalExpense += tx.amount
      expenseCount++
    }
  }

  const netCashflow = totalIncome - totalExpense
  const grossProfit = salesRevenue - salesCogs
  const margin = salesRevenue > 0 ? Math.round((grossProfit / salesRevenue) * 100) : 0

  return {
    dayTxs,
    totalIncome,
    totalExpense,
    netCashflow,
    salesRevenue,
    salesCogs,
    grossProfit,
    margin,
    saleCount,
    expenseCount,
  }
}

function getDeltaMeta(
  current: number,
  previous: number,
  options?: { invertTone?: boolean },
): { text: string; badgeClass: string } {
  if (previous === 0 && current === 0) {
    return {
      text: 'Không đổi vs hôm qua',
      badgeClass: 'bg-black/[0.05] text-neutral-500 dark:bg-white/[0.08] dark:text-neutral-400',
    }
  }
  if (previous === 0) {
    return {
      text: current > 0 ? 'Phát sinh mới hôm nay' : 'Giảm vs hôm qua',
      badgeClass: options?.invertTone
        ? 'bg-black/[0.05] text-neutral-600 dark:bg-white/[0.08] dark:text-neutral-300'
        : 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-400',
    }
  }

  const pct = Math.round(((current - previous) / Math.abs(previous)) * 100)
  if (pct === 0) {
    return {
      text: 'Bằng hôm qua',
      badgeClass: 'bg-black/[0.05] text-neutral-500 dark:bg-white/[0.08] dark:text-neutral-400',
    }
  }

  const sign = pct > 0 ? '+' : '−'
  const absPct = Math.abs(pct)
  const positiveGood = !options?.invertTone && pct > 0
  const negativeBad = !options?.invertTone && pct < 0

  return {
    text: `${sign}${absPct}% vs hôm qua`,
    badgeClass: options?.invertTone
      ? 'bg-black/[0.05] text-neutral-600 dark:bg-white/[0.08] dark:text-neutral-300'
      : positiveGood
        ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-400'
        : negativeBad
          ? 'bg-rose-500/12 text-rose-600 dark:text-rose-400'
          : 'bg-black/[0.05] text-neutral-500 dark:bg-white/[0.08] dark:text-neutral-400',
  }
}

function formatCompactVND(value: number): string {
  if (value === 0) return '0'
  const abs = Math.abs(value)
  if (abs >= 1_000_000) {
    const tr = value / 1_000_000
    return `${Number.isInteger(tr) ? tr : tr.toFixed(1)}M`
  }
  if (abs >= 1_000) {
    return `${Math.round(value / 1_000)}k`
  }
  return String(Math.round(value))
}

export function DashboardView({
  categories,
  items,
  transactions,
  mails,
  settings,
  onNavigate,
  onQuickSellItem,
  onOpenAddItem,
  onOpenBulkImport,
  onOpenManualTx,
  onConfirmPayment,
  onCancelUnpaid,
  onConfirmDirectMailPayment,
  onCancelUnpaidDirectMail,
}: {
  categories: ProductCategory[]
  items: InventoryItem[]
  transactions: CashTransaction[]
  mails: MailEntry[]
  settings: AppSettings
  onNavigate: (tab: ActiveTab) => void
  onQuickSellItem: (item?: InventoryItem) => void
  onOpenAddItem: (categoryId?: string) => void
  onOpenBulkImport: (categoryId?: string) => void
  onOpenManualTx: (type: 'income' | 'expense', date: string) => void
  onConfirmPayment: (itemId: string, assignmentId: string) => Promise<unknown>
  onCancelUnpaid: (itemId: string, assignmentId: string) => Promise<void>
  onConfirmDirectMailPayment: (mailId: string) => Promise<unknown>
  onCancelUnpaidDirectMail: (mailId: string) => Promise<void>
}) {
  const [selectedDate, setSelectedDate] = useState(todayDateStr())
  const [chartRange, setChartRange] = useState<ChartRange>('7')
  const [hoveredDate, setHoveredDate] = useState<string | null>(null)
  const [txScope, setTxScope] = useState<TxScope>('day')
  const [alertFilter, setAlertFilter] = useState<AlertFilter>('all')

  const today = todayDateStr()
  const isToday = selectedDate === today
  const blurClass = settings.privacyMode ? 'privacy-blur' : ''

  const catMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories])

  const dailyStats = useMemo(
    () => {
      const stats = computeDayMetrics(transactions, selectedDate)
      return {
        ...stats,
        dayTxs: [...stats.dayTxs].sort((a, b) => b.timestamp.localeCompare(a.timestamp)),
      }
    },
    [transactions, selectedDate],
  )

  const prevDayStats = useMemo(
    () => computeDayMetrics(transactions, addDaysToDate(selectedDate, -1)),
    [transactions, selectedDate],
  )

  const incomeDelta = useMemo(
    () => getDeltaMeta(dailyStats.totalIncome, prevDayStats.totalIncome),
    [dailyStats.totalIncome, prevDayStats.totalIncome],
  )

  const expenseDelta = useMemo(
    () => getDeltaMeta(dailyStats.totalExpense, prevDayStats.totalExpense, { invertTone: true }),
    [dailyStats.totalExpense, prevDayStats.totalExpense],
  )

  const profitDelta = useMemo(
    () => getDeltaMeta(dailyStats.grossProfit, prevDayStats.grossProfit),
    [dailyStats.grossProfit, prevDayStats.grossProfit],
  )

  const stockByCategory = useMemo(() => {
    return categories.map((cat) => {
      const catItems = items.filter((i) => i.categoryId === cat.id)
      const faultyCount = catItems.filter((i) => i.status === 'faulty').length
      const availableSlots = catItems.reduce((sum, i) => sum + getRemainingSlots(i), 0)
      const totalSlots = catItems
        .filter((i) => i.status !== 'faulty')
        .reduce((sum, i) => sum + i.totalSlots, 0)
      const soldSlots = Math.max(0, totalSlots - availableSlots)
      const readyItem = catItems.find((i) => getRemainingSlots(i) > 0)
      const lowStock = availableSlots <= cat.lowStockThreshold

      return {
        cat,
        faultyCount,
        availableSlots,
        totalSlots,
        soldSlots,
        readyItem,
        lowStock,
      }
    })
  }, [categories, items])

  const stockSummary = useMemo(() => {
    let availableSlots = 0
    let soldSlots = 0
    let lowStockCount = 0
    for (const row of stockByCategory) {
      availableSlots += row.availableSlots
      soldSlots += row.soldSlots
      if (row.lowStock) lowStockCount++
    }
    return { availableSlots, soldSlots, lowStockCount }
  }, [stockByCategory])

  const expiryRadar = useMemo(() => {
    const originAlerts: Array<{
      kind: 'origin'
      id: string
      item: InventoryItem
      days: number
      expiry: string
      state: 'soon' | 'expired'
    }> = []
    const customerAlerts: Array<{
      kind: 'customer'
      id: string
      item: InventoryItem
      customerName: string
      expiry: string
      days: number
      state: 'soon' | 'expired'
    }> = []

    for (const item of items) {
      if (item.status === 'faulty') continue
      if (item.originExpiry && getRemainingSlots(item) > 0) {
        const st = getExpiryState(item.originExpiry, settings.expiryWarningDays)
        const d = daysUntil(item.originExpiry)
        if ((st === 'soon' || st === 'expired') && d !== null) {
          originAlerts.push({
            kind: 'origin',
            id: `orig-${item.id}`,
            item,
            days: d,
            expiry: item.originExpiry,
            state: st,
          })
        }
      }
      for (const asg of getActiveAssignments(item)) {
        if (!asg.customerExpiry) continue
        const st = getExpiryState(asg.customerExpiry, settings.expiryWarningDays)
        const d = daysUntil(asg.customerExpiry)
        if ((st === 'soon' || st === 'expired') && d !== null) {
          customerAlerts.push({
            kind: 'customer',
            id: `cust-${item.id}-${asg.id}`,
            item,
            customerName: asg.customerName,
            expiry: asg.customerExpiry,
            days: d,
            state: st,
          })
        }
      }
    }

    originAlerts.sort((a, b) => a.days - b.days)
    customerAlerts.sort((a, b) => a.days - b.days)
    return { originAlerts, customerAlerts }
  }, [items, settings.expiryWarningDays])

  const chartData = useMemo(() => {
    const count = Number(chartRange)
    const byDate = new Map<string, { income: number; expense: number }>()
    for (const tx of transactions) {
      const entry = byDate.get(tx.date) ?? { income: 0, expense: 0 }
      if (tx.type === 'income') entry.income += tx.amount
      else entry.expense += tx.amount
      byDate.set(tx.date, entry)
    }

    const days: Array<{ date: string; label: string; income: number; expense: number }> = []
    let totalIncome = 0
    let totalExpense = 0

    for (let i = count - 1; i >= 0; i--) {
      const d = addDaysToDate(selectedDate, -i)
      const entry = byDate.get(d)
      const income = entry?.income ?? 0
      const expense = entry?.expense ?? 0
      totalIncome += income
      totalExpense += expense
      days.push({
        date: d,
        label: `${d.slice(8, 10)}/${d.slice(5, 7)}`,
        income,
        expense,
      })
    }

    const maxVal = Math.max(100_000, ...days.flatMap((d) => [d.income, d.expense]))
    return {
      days,
      maxVal,
      totalIncome,
      totalExpense,
      net: totalIncome - totalExpense,
    }
  }, [transactions, selectedDate, chartRange])

  const activeChartDay = useMemo(() => {
    const target = hoveredDate ?? selectedDate
    return chartData.days.find((d) => d.date === target) ?? chartData.days[chartData.days.length - 1]
  }, [chartData.days, hoveredDate, selectedDate])

  const xLabelStep = chartData.days.length <= 7 ? 1 : chartData.days.length <= 14 ? 2 : 5

  const shownTxs = useMemo(() => {
    if (txScope === 'day') return dailyStats.dayTxs
    return [...transactions]
      .sort((a, b) => b.timestamp.localeCompare(a.timestamp))
      .slice(0, 6)
  }, [txScope, dailyStats.dayTxs, transactions])

  const totalAlerts = expiryRadar.originAlerts.length + expiryRadar.customerAlerts.length

  const unpaidSummary = useMemo(() => {
    const list: Array<
      | {
          kind: 'account'
          id: string
          customerName: string
          customerContact?: string
          soldPrice: number
          soldAt: string
          primaryLabel: string
          subLabel?: string
          item: InventoryItem
          assignment: SlotAssignment
        }
      | {
          kind: 'mail'
          id: string
          customerName: string
          customerContact?: string
          soldPrice: number
          soldAt: string
          primaryLabel: string
          subLabel: string
          mail: MailEntry
        }
    > = []
    let totalAmount = 0
    for (const item of items) {
      const cat = catMap.get(item.categoryId)
      for (const asg of item.assignments) {
        if (isAssignmentUnpaid(asg)) {
          list.push({
            kind: 'account',
            id: asg.id,
            customerName: asg.customerName,
            customerContact: asg.customerContact,
            soldPrice: asg.soldPrice,
            soldAt: asg.soldAt,
            primaryLabel: getItemPrimaryLabel(item),
            subLabel: cat?.name,
            item,
            assignment: asg,
          })
          totalAmount += asg.soldPrice
        }
      }
    }
    for (const mail of mails) {
      if (mail.status === 'sold' && mail.directPaymentStatus === 'unpaid' && !mail.linkedItemId) {
        const price = mail.directSoldPrice ?? 0
        list.push({
          kind: 'mail',
          id: mail.id,
          customerName: mail.directCustomerName || 'Khách lẻ',
          customerContact: mail.directCustomerContact,
          soldPrice: price,
          soldAt: mail.directSoldAt ?? mail.updatedAt,
          primaryLabel: mail.email,
          subLabel: 'Bán mail lẻ',
          mail,
        })
        totalAmount += price
      }
    }
    list.sort((a, b) => b.soldAt.localeCompare(a.soldAt))
    return { list, totalAmount }
  }, [items, mails, catMap])

  const unusedMailCount = useMemo(
    () => mails.filter((m) => m.status === 'unused' && !m.linkedItemId).length,
    [mails],
  )

  const visibleAlerts = useMemo(() => {
    if (alertFilter === 'customer') return expiryRadar.customerAlerts
    if (alertFilter === 'origin') return expiryRadar.originAlerts
    return [...expiryRadar.customerAlerts, ...expiryRadar.originAlerts].sort((a, b) => a.days - b.days)
  }, [alertFilter, expiryRadar])

  return (
    <div className="flex flex-col gap-5">
      {/* Page Header — uniform 40px controls */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-neutral-900 sm:text-[28px] dark:text-white">
            Tổng quan
          </h1>
          <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
            Hiệu suất kinh doanh {isToday ? 'hôm nay' : `ngày ${formatDateVN(selectedDate)}`}, tồn kho và cảnh báo hạn.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <AppDatePicker
            surface="page"
            value={selectedDate}
            onChange={setSelectedDate}
            label="Chọn ngày xem báo cáo"
          />

          <AppMenu>
            <AppActionMenuTrigger label="Thao tác" />
            <AppMenuContent align="end">
              <AppMenuGroup>
                <AppMenuGroupLabel>Sổ Thu & Chi</AppMenuGroupLabel>
                <AppMenuItem onSelect={() => onOpenManualTx('income', selectedDate)}>
                  <AppMenuItemIcon>
                    <TrendingUp />
                  </AppMenuItemIcon>
                  <span>Ghi Khoản Thu (+)</span>
                </AppMenuItem>
                <AppMenuItem onSelect={() => onOpenManualTx('expense', selectedDate)}>
                  <AppMenuItemIcon>
                    <TrendingDown />
                  </AppMenuItemIcon>
                  <span>Ghi Khoản Chi (−)</span>
                </AppMenuItem>
              </AppMenuGroup>
              <AppMenuSeparator />
              <AppMenuGroup>
                <AppMenuGroupLabel>Kho hàng</AppMenuGroupLabel>
                <AppMenuItem onSelect={() => onOpenBulkImport()}>
                  <AppMenuItemIcon>
                    <Layers />
                  </AppMenuItemIcon>
                  <span>Nhập lô hàng loạt</span>
                </AppMenuItem>
                <AppMenuItem onSelect={() => onOpenAddItem()}>
                  <AppMenuItemIcon>
                    <Plus />
                  </AppMenuItemIcon>
                  <span>Thêm Acc / Key mới</span>
                </AppMenuItem>
              </AppMenuGroup>
            </AppMenuContent>
          </AppMenu>
        </div>
      </div>

      {/* Row 1: 4 Modern Admin KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {/* KPI 1: Tổng Thu */}
        <AppCard className="flex flex-col justify-between gap-3 p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
              Tổng Thu ({dailyStats.saleCount} đơn)
            </span>
            <span className="flex size-7 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
              <TrendingUp className="size-3.5" />
            </span>
          </div>
          <div className={`text-2xl font-semibold tracking-tight text-neutral-900 dark:text-white ${blurClass}`}>
            <span className="text-emerald-600 dark:text-emerald-400">+</span>
            <RollingCounter value={dailyStats.totalIncome} locales="vi-VN" /> ₫
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium ${incomeDelta.badgeClass}`}>
              {incomeDelta.text}
            </span>
            {unpaidSummary.list.length > 0 && (
              <button
                type="button"
                onClick={() => onNavigate('sales')}
                className={`inline-flex cursor-pointer items-center gap-1 rounded-full bg-amber-500/12 px-2 py-0.5 text-[11px] font-medium text-amber-700 transition hover:bg-amber-500/20 dark:text-amber-400 ${blurClass}`}
              >
                Chờ TT {formatVND(unpaidSummary.totalAmount)}
              </button>
            )}
          </div>
        </AppCard>

        {/* KPI 2: Tổng Chi */}
        <AppCard className="flex flex-col justify-between gap-3 p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
              Tổng Chi ({dailyStats.expenseCount} khoản)
            </span>
            <span className="flex size-7 items-center justify-center rounded-full bg-rose-500/10 text-rose-500">
              <TrendingDown className="size-3.5" />
            </span>
          </div>
          <div className={`text-2xl font-semibold tracking-tight text-neutral-900 dark:text-white ${blurClass}`}>
            <span className="text-rose-500">−</span>
            <RollingCounter value={dailyStats.totalExpense} locales="vi-VN" /> ₫
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium ${expenseDelta.badgeClass}`}>
              {expenseDelta.text}
            </span>
          </div>
        </AppCard>

        {/* KPI 3: Lãi gộp đơn bán */}
        <AppCard className="flex flex-col justify-between gap-3 p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
              Lãi gộp đơn bán (Biên {dailyStats.margin}%)
            </span>
            <span className="flex size-7 items-center justify-center rounded-full bg-[#007aff]/10 text-[#007aff]">
              <CircleDollarSign className="size-3.5" />
            </span>
          </div>
          <div className={`text-2xl font-semibold tracking-tight text-neutral-900 dark:text-white ${blurClass}`}>
            {dailyStats.grossProfit < 0 ? '−' : ''}
            <RollingCounter value={Math.abs(dailyStats.grossProfit)} locales="vi-VN" /> ₫
          </div>
          <div className="flex flex-wrap items-center justify-between gap-1.5 text-[11px]">
            <span className={`inline-flex items-center rounded-full px-2 py-0.5 font-medium ${profitDelta.badgeClass}`}>
              {profitDelta.text}
            </span>
            <span className={`font-mono text-neutral-500 dark:text-neutral-400 ${blurClass}`}>
              Ròng {formatVND(dailyStats.netCashflow, true)}
            </span>
          </div>
        </AppCard>

        {/* KPI 4: Tồn kho sẵn sàng */}
        <AppCard className="flex flex-col justify-between gap-3 p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
              Tồn kho sẵn sàng
            </span>
            <span className="flex size-7 items-center justify-center rounded-full bg-black/[0.05] text-neutral-700 dark:bg-white/[0.08] dark:text-neutral-200">
              <Package className="size-3.5" />
            </span>
          </div>
          <div className="flex items-baseline gap-2 text-2xl font-semibold tracking-tight text-neutral-900 dark:text-white">
            <RollingCounter value={stockSummary.availableSlots} locales="vi-VN" />
            <span className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
              acc / key sẵn
            </span>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <div className="flex flex-wrap items-center gap-2 text-neutral-500 dark:text-neutral-400">
              <span>{stockSummary.soldSlots} đang dùng</span>
              {unusedMailCount > 0 && (
                <button
                  type="button"
                  onClick={() => onNavigate('mails')}
                  className="cursor-pointer font-medium text-[#007aff] hover:underline"
                >
                  · {unusedMailCount} mail sạch
                </button>
              )}
            </div>
            {stockSummary.lowStockCount > 0 ? (
              <button
                type="button"
                onClick={() => onNavigate('inventory')}
                className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-amber-500/12 px-2 py-0.5 font-medium text-amber-700 transition hover:bg-amber-500/20 dark:text-amber-400"
              >
                <span className="size-1.5 rounded-full bg-amber-500" />
                {stockSummary.lowStockCount} SP sắp hết
              </button>
            ) : (
              <span className="inline-flex items-center rounded-full bg-emerald-500/12 px-2 py-0.5 font-medium text-emerald-700 dark:text-emerald-400">
                Kho ổn định
              </span>
            )}
          </div>
        </AppCard>
      </div>

      {/* Pending Payments Strip (shown only when customers are checking unpaid accounts) */}
      {unpaidSummary.list.length > 0 && (
        <AppCard className="p-5 sm:px-6 sm:py-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span className="flex size-7 items-center justify-center rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-400">
                <Clock className="size-3.5" />
              </span>
              <div>
                <h2 className="text-[14px] font-semibold tracking-tight text-neutral-900 dark:text-white">
                  Chờ thanh toán · Khách đang check acc ({unpaidSummary.list.length})
                </h2>
                <p className="text-xs text-neutral-500 dark:text-neutral-400">
                  Tổng chờ thu:{' '}
                  <strong className={`font-mono text-amber-700 dark:text-amber-400 ${blurClass}`}>
                    {formatVND(unpaidSummary.totalAmount)}
                  </strong>
                  {' · '}Chưa cộng vào Tổng Thu cho tới khi xác nhận.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('sales')}
              className="inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-[#007aff] transition hover:opacity-75"
            >
              Xem trong Đơn & BH <ArrowRight className="size-3.5" />
            </button>
          </div>

          <div className="mt-3 divide-y divide-black/[0.06] border-t border-black/[0.06] dark:divide-white/[0.08] dark:border-white/[0.08]">
            {unpaidSummary.list.slice(0, 4).map((entry) => (
              <div
                key={entry.id}
                className="flex flex-col gap-2 py-2.5 last:pb-0 sm:flex-row sm:items-center sm:justify-between sm:gap-3"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-[13px]">
                    <span className="font-semibold text-neutral-900 dark:text-white">
                      {entry.customerName}
                    </span>
                    {entry.customerContact && (
                      <span className="text-xs text-neutral-500 dark:text-neutral-400">
                        · {entry.customerContact}
                      </span>
                    )}
                    <span className={`font-mono text-xs font-semibold text-amber-700 dark:text-amber-400 ${blurClass}`}>
                      · {formatVND(entry.soldPrice)}
                    </span>
                  </div>
                  <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-neutral-500 dark:text-neutral-400">
                    <span className={`truncate font-mono ${blurClass}`}>{entry.primaryLabel}</span>
                    {entry.subLabel && <span>· {entry.subLabel}</span>}
                  </div>
                </div>

                <div className="flex shrink-0 items-center justify-end gap-2">
                  <AppButton
                    size="sm"
                    onClick={async () => {
                      if (entry.kind === 'account') {
                        await onCancelUnpaid(entry.item.id, entry.assignment.id)
                        toast.success('Đã thu hồi acc về Sẵn sàng.')
                      } else {
                        await onCancelUnpaidDirectMail(entry.mail.id)
                        toast.success('Đã thu hồi mail về Chưa sử dụng.')
                      }
                    }}
                    icon={<RotateCcw />}
                    iconPosition="start"
                  >
                    Thu hồi
                  </AppButton>
                  <AppButton
                    size="sm"
                    variant="primary"
                    onClick={async () => {
                      if (entry.kind === 'account') {
                        await onConfirmPayment(entry.item.id, entry.assignment.id)
                      } else {
                        await onConfirmDirectMailPayment(entry.mail.id)
                      }
                      toast.success(`Đã thu ${formatVND(entry.soldPrice)} vào Tổng Thu.`)
                    }}
                    icon={<Check />}
                    iconPosition="start"
                  >
                    Đã TT
                  </AppButton>
                </div>
              </div>
            ))}
          </div>
        </AppCard>
      )}

      {/* Row 2 (7 / 5 Split): Interactive Cashflow Chart + Quick Stock Inventory */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left (7 cols): Interactive Cashflow Chart */}
        <AppCard className="flex flex-col justify-between p-5 sm:p-6 lg:col-span-7">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-[15px] font-semibold tracking-tight text-neutral-900 dark:text-white">
                Dòng tiền {chartRange} ngày
              </h2>
              <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-neutral-500 dark:text-neutral-400">
                <span>
                  Thu{' '}
                  <strong className={`font-mono font-semibold text-neutral-900 dark:text-white ${blurClass}`}>
                    +{formatVND(chartData.totalIncome)}
                  </strong>
                </span>
                <span>·</span>
                <span>
                  Chi{' '}
                  <strong className={`font-mono font-semibold text-neutral-900 dark:text-white ${blurClass}`}>
                    −{formatVND(chartData.totalExpense)}
                  </strong>
                </span>
                <span>·</span>
                <span>
                  Ròng{' '}
                  <strong className={`font-mono font-semibold text-[#007aff] ${blurClass}`}>
                    {formatVND(chartData.net, true)}
                  </strong>
                </span>
              </div>
            </div>

            <AppTabs
              aria-label="Khoảng thời gian biểu đồ"
              size="sm"
              value={chartRange}
              onValueChange={setChartRange}
              options={[
                { value: '7', label: '7 ngày' },
                { value: '14', label: '14 ngày' },
                { value: '30', label: '30 ngày' },
              ]}
            />
          </div>

          {/* Interactive Legend + Active Day Hover Readout */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-black/[0.03] px-3.5 py-2 text-xs dark:bg-white/[0.04]">
            <div className="flex items-center gap-3.5 text-neutral-500 dark:text-neutral-400">
              <span className="flex items-center gap-1.5">
                <span className="size-2.5 rounded-[3px] bg-[#007aff]" /> Thu
              </span>
              <span className="flex items-center gap-1.5">
                <span className="size-2.5 rounded-[3px] bg-neutral-300 dark:bg-neutral-600" /> Chi
              </span>
            </div>

            {activeChartDay && (
              <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-neutral-700 dark:text-neutral-200">
                <span className="font-sans font-semibold text-neutral-900 dark:text-white">
                  {formatDateVN(activeChartDay.date)}
                </span>
                <span className={`text-emerald-600 dark:text-emerald-400 ${blurClass}`}>
                  +{formatVND(activeChartDay.income)}
                </span>
                <span className={`text-rose-500 ${blurClass}`}>
                  −{formatVND(activeChartDay.expense)}
                </span>
              </div>
            )}
          </div>

          {/* Grouped Bar Chart Plot */}
          <div className="mt-4 flex gap-2.5">
            {/* Y-Axis Scale Labels */}
            <div className="flex h-48 flex-col justify-between pb-6 text-right font-mono text-[10px] text-neutral-400 dark:text-neutral-500">
              <span>{formatCompactVND(chartData.maxVal)}</span>
              <span>{formatCompactVND(Math.round(chartData.maxVal / 2))}</span>
              <span>0</span>
            </div>

            {/* Plot + X-Axis */}
            <div className="relative flex min-w-0 flex-1 flex-col">
              {/* Background Horizontal Gridlines */}
              <div className="relative flex h-42 items-end border-b border-black/[0.08] dark:border-white/[0.1]">
                <div className="pointer-events-none absolute inset-0 flex flex-col justify-between">
                  <div className="border-t border-dashed border-black/[0.06] dark:border-white/[0.07]" />
                  <div className="border-t border-dashed border-black/[0.06] dark:border-white/[0.07]" />
                  <div />
                </div>

                {/* Columns */}
                <div
                  className="relative z-10 flex h-full w-full items-end gap-0.5 sm:gap-1"
                  onMouseLeave={() => setHoveredDate(null)}
                >
                  {chartData.days.map((d) => {
                    const incPct = d.income > 0 ? Math.max(4, Math.round((d.income / chartData.maxVal) * 100)) : 0
                    const expPct = d.expense > 0 ? Math.max(4, Math.round((d.expense / chartData.maxVal) * 100)) : 0
                    const isSelected = d.date === selectedDate
                    const isHovered = d.date === hoveredDate
                    const barW = chartRange === '30' ? 'max-w-[7px] sm:max-w-[9px]' : chartRange === '14' ? 'max-w-[11px]' : 'max-w-[16px]'

                    return (
                      <button
                        key={d.date}
                        type="button"
                        onMouseEnter={() => setHoveredDate(d.date)}
                        onFocus={() => setHoveredDate(d.date)}
                        onClick={() => setSelectedDate(d.date)}
                        aria-label={`${formatDateVN(d.date)}: Thu ${formatVND(d.income)}, Chi ${formatVND(d.expense)}`}
                        className={`flex h-full min-w-0 flex-1 cursor-pointer items-end justify-center gap-0.5 rounded-t-lg px-0.5 pt-2 transition-colors outline-none focus-visible:ring-2 focus-visible:ring-[#007aff] ${
                          isSelected
                            ? 'bg-[#007aff]/[0.09]'
                            : isHovered
                              ? 'bg-black/[0.04] dark:bg-white/[0.05]'
                              : ''
                        }`}
                      >
                        <div
                          className={`flex-1 ${barW} rounded-t-[4px] transition-all duration-300 ${
                            isSelected || isHovered
                              ? 'bg-[#007aff]'
                              : 'bg-[#007aff]/80 dark:bg-[#007aff]/75'
                          }`}
                          style={{
                            height: d.income > 0 ? `${incPct}%` : '2px',
                            opacity: d.income > 0 ? 1 : 0.25,
                          }}
                        />
                        <div
                          className={`flex-1 ${barW} rounded-t-[4px] bg-neutral-300 transition-all duration-300 dark:bg-neutral-600`}
                          style={{
                            height: d.expense > 0 ? `${expPct}%` : '2px',
                            opacity: d.expense > 0 ? 0.95 : 0.25,
                          }}
                        />
                      </button>
                    )
                  })}
                </div>
              </div>

              {/* X-Axis Dates */}
              <div className="mt-1.5 flex h-4.5 w-full items-center gap-0.5 sm:gap-1">
                {chartData.days.map((d, idx) => {
                  const isLast = idx === chartData.days.length - 1
                  const showLabel = idx % xLabelStep === 0 || isLast
                  const isSelected = d.date === selectedDate
                  return (
                    <div
                      key={`lbl-${d.date}`}
                      className={`min-w-0 flex-1 text-center font-mono text-[10px] ${
                        isSelected
                          ? 'font-semibold text-[#007aff]'
                          : 'text-neutral-400 dark:text-neutral-500'
                      }`}
                    >
                      {showLabel || isSelected ? d.label : ''}
                    </div>
                  )
                })}
              </div>
            </div>
          </div>
        </AppCard>

        {/* Right (5 cols): Quick Stock by Product */}
        <AppCard className="flex flex-col p-5 sm:p-6 lg:col-span-5">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-[15px] font-semibold tracking-tight text-neutral-900 dark:text-white">
                Tồn kho theo sản phẩm
              </h2>
              <p className="mt-0.5 text-xs text-neutral-500 dark:text-neutral-400">
                Nhập nhanh hoặc xuất bán trực tiếp 1 chạm.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('inventory')}
              className="inline-flex shrink-0 cursor-pointer items-center gap-1 text-xs font-medium text-[#007aff] transition hover:opacity-75"
            >
              Mở kho <ArrowRight className="size-3.5" />
            </button>
          </div>

          <div className="flex flex-1 flex-col justify-center divide-y divide-black/[0.06] dark:divide-white/[0.08]">
            {stockByCategory.map(({ cat, availableSlots, totalSlots, soldSlots, faultyCount, readyItem, lowStock }) => {
              const pct = totalSlots > 0 ? Math.round((availableSlots / totalSlots) * 100) : 0
              const unitLabel = cat.kind === 'key' ? 'key sẵn' : 'acc sẵn'

              return (
                <div key={cat.id} className="flex flex-col gap-2.5 py-3.5 first:pt-1 last:pb-1">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="truncate text-sm font-semibold text-neutral-900 dark:text-white">
                          {cat.name}
                        </span>
                        {lowStock && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/12 px-2 py-0.5 text-[10px] font-medium text-amber-600 dark:text-amber-400">
                            <span className="size-1.5 rounded-full bg-amber-500" />
                            Sắp hết
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 text-xs text-neutral-500 dark:text-neutral-400">
                        Giá bán <span className={`font-mono ${blurClass}`}>{formatVND(cat.defaultPrice)}</span>
                        {' · '}Đã bán {soldSlots}/{totalSlots}
                        {faultyCount > 0 ? ` · ${faultyCount} lỗi` : ''}
                      </div>
                    </div>

                    <div className="shrink-0 text-right">
                      <div className="text-lg font-semibold leading-none tabular-nums text-neutral-900 dark:text-white">
                        <RollingCounter value={availableSlots} locales="vi-VN" />
                      </div>
                      <div className="mt-1 text-[11px] text-neutral-500 dark:text-neutral-400">
                        {unitLabel}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-3">
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-black/[0.07] dark:bg-white/[0.1]">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{
                          width: `${pct}%`,
                          backgroundColor: lowStock ? '#f59e0b' : '#007aff',
                        }}
                      />
                    </div>

                    <AppButtonGroup aria-label={`Thao tác ${cat.name}`}>
                      <AppButtonGroupItem onClick={() => onOpenAddItem(cat.id)} className="gap-1 px-3 text-xs">
                        <Plus />
                        <span>Nhập</span>
                      </AppButtonGroupItem>
                      <AppButtonGroupSeparator />
                      <AppButtonGroupItem
                        disabled={!readyItem}
                        onClick={() => readyItem && onQuickSellItem(readyItem)}
                        className="gap-1 px-3 text-xs text-[#007aff]"
                      >
                        <Receipt />
                        <span>Bán</span>
                      </AppButtonGroupItem>
                    </AppButtonGroup>
                  </div>
                </div>
              )
            })}
          </div>
        </AppCard>
      </div>

      {/* Row 3: Stacks comfortably at 1024px (lg), splits 6/6 at >= 1280px (xl) */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        {/* Left (6 cols on xl): Recent Transactions Table */}
        <AppCard className="flex flex-col p-5 sm:p-6 xl:col-span-6">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2.5">
            <div>
              <h2 className="text-[15px] font-semibold tracking-tight text-neutral-900 dark:text-white">
                Hoạt động thu chi
              </h2>
              <p className="mt-0.5 text-xs text-neutral-500 dark:text-neutral-400">
                {txScope === 'day'
                  ? `Phát sinh ${isToday ? 'hôm nay' : formatDateVN(selectedDate)}`
                  : '6 giao dịch gần nhất trên hệ thống'}
              </p>
            </div>

            <AppTabs
              aria-label="Lọc danh sách giao dịch"
              size="sm"
              value={txScope}
              onValueChange={setTxScope}
              options={[
                { value: 'day', label: `Trong ngày (${dailyStats.dayTxs.length})` },
                { value: 'recent', label: 'Gần đây' },
              ]}
            />
          </div>

          {shownTxs.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-3 py-8 text-center">
              <p className="text-sm text-neutral-500 dark:text-neutral-400">
                Chưa có giao dịch nào {isToday ? 'hôm nay' : `ngày ${formatDateVN(selectedDate)}`}.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2">
                <AppButton size="sm" onClick={() => onOpenManualTx('income', selectedDate)}>
                  + Ghi Khoản Thu
                </AppButton>
                {transactions.length > 0 && txScope === 'day' && (
                  <AppButton size="sm" variant="ghost" onClick={() => setTxScope('recent')}>
                    Xem gần đây nhất
                  </AppButton>
                )}
              </div>
            </div>
          ) : (
            <div className="flex-1 overflow-x-hidden">
              <table className="w-full table-fixed border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-black/[0.06] text-[11px] font-semibold uppercase tracking-wider text-neutral-400 dark:border-white/[0.08] dark:text-neutral-500">
                    <th className="py-2 pr-2 sm:pr-3">Nội dung</th>
                    <th className="hidden w-28 py-2 pr-3 sm:table-cell">Loại</th>
                    <th className="w-24 py-2 text-right sm:w-28">Số tiền</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/[0.05] dark:divide-white/[0.07]">
                  {shownTxs.slice(0, 6).map((tx) => (
                    <tr key={tx.id} className="transition-colors hover:bg-black/[0.02] dark:hover:bg-white/[0.02]">
                      <td className="min-w-0 py-2.5 pr-2 align-middle sm:pr-3">
                        <div className="truncate text-[13px] font-medium text-neutral-900 dark:text-white">
                          {tx.title}
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[11px] text-neutral-500 dark:text-neutral-400">
                          <span>
                            {txScope === 'recent' ? `${formatDateVN(tx.date)} · ` : ''}
                            {formatDateTimeVN(tx.timestamp).split(' ')[0]}
                          </span>
                          <span className="sm:hidden">· {TX_CATEGORY_LABELS[tx.category]}</span>
                          {tx.customerName && <span className="truncate">· {tx.customerName}</span>}
                          {tx.cogs !== undefined && tx.cogs > 0 && (
                            <span className={`font-mono ${blurClass}`}>
                              · Lãi {formatVND(tx.amount - tx.cogs)}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="hidden py-2.5 pr-3 align-middle whitespace-nowrap sm:table-cell">
                        <span className="inline-flex rounded-full bg-black/[0.05] px-2 py-0.5 text-[11px] font-medium text-neutral-600 dark:bg-white/[0.08] dark:text-neutral-300">
                          {TX_CATEGORY_LABELS[tx.category]}
                        </span>
                      </td>
                      <td
                        className={`py-2.5 text-right align-middle font-mono text-[13px] font-semibold whitespace-nowrap text-neutral-900 dark:text-white ${blurClass}`}
                      >
                        <span className={tx.type === 'income' ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-500'}>
                          {tx.type === 'income' ? '+' : '−'}
                        </span>
                        {formatVND(tx.amount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="mt-3 flex items-center justify-between border-t border-black/[0.06] pt-3 text-xs dark:border-white/[0.08]">
            <span className="text-neutral-500 dark:text-neutral-400">
              {txScope === 'day'
                ? `${dailyStats.dayTxs.length} giao dịch trong ngày`
                : `Tổng ${transactions.length} giao dịch`}
            </span>
            <button
              type="button"
              onClick={() => onNavigate('finance')}
              className="inline-flex cursor-pointer items-center gap-1 font-medium text-[#007aff] transition hover:opacity-75"
            >
              Mở Sổ Thu/Chi <ArrowRight className="size-3.5" />
            </button>
          </div>
        </AppCard>

        {/* Right (6 cols on xl): Expiry Alerts with Quick Filters & Actions */}
        <AppCard className="flex flex-col p-5 sm:p-6 xl:col-span-6">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2.5">
            <div>
              <h2 className="text-[15px] font-semibold tracking-tight text-neutral-900 dark:text-white">
                Cảnh báo hạn dùng (≤ {settings.expiryWarningDays} ngày)
              </h2>
              <p className="mt-0.5 text-xs text-neutral-500 dark:text-neutral-400">
                Ưu tiên mục quá hạn & sắp hết trước.
              </p>
            </div>

            <AppTabs
              aria-label="Lọc cảnh báo hạn dùng"
              size="sm"
              value={alertFilter}
              onValueChange={setAlertFilter}
              options={[
                { value: 'all', label: `Tất cả (${totalAlerts})` },
                { value: 'customer', label: `Khách (${expiryRadar.customerAlerts.length})` },
                { value: 'origin', label: `Kho (${expiryRadar.originAlerts.length})` },
              ]}
            />
          </div>

          {visibleAlerts.length === 0 ? (
            <div className="flex flex-1 items-center justify-center py-8 text-center text-sm text-neutral-500 dark:text-neutral-400">
              Không có tài khoản, key hoặc khách hàng nào cần xử lý hạn.
            </div>
          ) : (
            <div className="flex-1 divide-y divide-black/[0.05] dark:divide-white/[0.07]">
              {visibleAlerts.slice(0, 6).map((alert) => {
                const isExpired = alert.state === 'expired'
                const catName = catMap.get(alert.item.categoryId)?.name

                return (
                  <div
                    key={alert.id}
                    className="flex flex-col gap-2 py-2.5 first:pt-1 last:pb-1 sm:flex-row sm:items-center sm:justify-between sm:gap-3"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span
                          className={`inline-flex shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                            alert.kind === 'customer'
                              ? 'bg-[#007aff]/12 text-[#007aff]'
                              : 'bg-black/[0.06] text-neutral-600 dark:bg-white/[0.1] dark:text-neutral-300'
                          }`}
                        >
                          {alert.kind === 'customer' ? 'Hạn khách' : 'Hạn kho'}
                        </span>
                        <span className="truncate text-[13px] font-medium text-neutral-900 dark:text-white">
                          {alert.kind === 'customer'
                            ? alert.customerName
                            : getItemPrimaryLabel(alert.item)}
                        </span>
                      </div>
                      <div className="mt-0.5 flex items-center gap-1.5 truncate text-[11px] text-neutral-500 dark:text-neutral-400">
                        {alert.kind === 'customer' ? (
                          <span className={`truncate font-mono ${blurClass}`}>
                            {getItemPrimaryLabel(alert.item)}
                            {catName ? ` · ${catName}` : ''}
                          </span>
                        ) : (
                          <span>
                            {catName}
                            {alert.expiry ? ` · HSD ${formatDateVN(alert.expiry)}` : ''}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center justify-between gap-2.5 sm:justify-end">
                      <span
                        className={`text-xs font-semibold ${
                          isExpired
                            ? 'text-rose-500'
                            : 'text-amber-600 dark:text-amber-400'
                        }`}
                      >
                        {formatExpiryLabel(alert.expiry)}
                      </span>
                      <AppButton
                        size="sm"
                        onClick={() =>
                          alert.kind === 'customer'
                            ? onNavigate('sales')
                            : onQuickSellItem(alert.item)
                        }
                      >
                        {alert.kind === 'customer' ? 'Gia hạn' : 'Bán ngay'}
                      </AppButton>
                    </div>
                  </div>
                )
              })}
            </div>
          )}

          <div className="mt-3 flex items-center justify-between border-t border-black/[0.06] pt-3 text-xs dark:border-white/[0.08]">
            <span className="text-neutral-500 dark:text-neutral-400">
              {totalAlerts} mục sắp hết hạn hoặc quá hạn
            </span>
            <button
              type="button"
              onClick={() => onNavigate('sales')}
              className="inline-flex cursor-pointer items-center gap-1 font-medium text-[#007aff] transition hover:opacity-75"
            >
              Mở Đơn & BH <ArrowRight className="size-3.5" />
            </button>
          </div>
        </AppCard>
      </div>
    </div>
  )
}
