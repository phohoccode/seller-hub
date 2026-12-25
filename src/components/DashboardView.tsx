import {
  ArrowRight,
  BarChart3,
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
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  AppActionMenuTrigger,
  AppButton,
  AppCard,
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
  AccentColor,
  ActiveTab,
  AppSettings,
  CashTransaction,
  InventoryItem,
  MailEntry,
  ProductCategory,
  ServiceOrder,
  SlotAssignment,
} from '@/types/seller'
import {
  ACCENT_STYLES,
  addDaysToDate,
  daysUntil,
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

type AttentionTab = 'unpaid' | 'expiry'

interface DaySalesMetrics {
  date: string
  businessRevenue: number
  saleRevenue: number
  serviceRevenue: number
  salesCogs: number
  grossProfit: number
  margin: number
  saleCount: number
  serviceCount: number
}

function computeSalesMetricsForDate(transactions: CashTransaction[], date: string): DaySalesMetrics {
  let saleRevenue = 0
  let serviceRevenue = 0
  let salesCogs = 0
  let saleCount = 0
  let serviceCount = 0

  for (const tx of transactions) {
    if (tx.date !== date || tx.type !== 'income') continue
    if (tx.category === 'sale') {
      saleRevenue += tx.amount
      salesCogs += tx.cogs ?? 0
      saleCount++
    } else if (tx.category === 'service') {
      serviceRevenue += tx.amount
      serviceCount++
    }
  }

  const businessRevenue = saleRevenue + serviceRevenue
  const grossProfit = saleRevenue - salesCogs
  const margin = saleRevenue > 0 ? Math.round((grossProfit / saleRevenue) * 100) : 0

  return {
    date,
    businessRevenue,
    saleRevenue,
    serviceRevenue,
    salesCogs,
    grossProfit,
    margin,
    saleCount,
    serviceCount,
  }
}

function formatShortDayLabel(dateStr: string): string {
  const [, m, d] = dateStr.split('-')
  return `${d}/${m}`
}

export function DashboardView({
  categories,
  items,
  transactions,
  mails,
  serviceOrders,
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
  onConfirmServicePayment,
  onCancelServiceOrder,
}: {
  categories: ProductCategory[]
  items: InventoryItem[]
  transactions: CashTransaction[]
  mails: MailEntry[]
  serviceOrders: ServiceOrder[]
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
  onConfirmServicePayment: (orderId: string) => Promise<unknown>
  onCancelServiceOrder: (orderId: string, revertThirdPartyExpense?: boolean) => Promise<void>
}) {
  const today = todayDateStr()
  const yesterday = addDaysToDate(today, -1)
  const start7Days = addDaysToDate(today, -6)
  const blurClass = settings.privacyMode ? 'privacy-blur' : ''

  const catMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories])
  const itemMap = useMemo(() => new Map(items.map((i) => [i.id, i])), [items])

  const todayStats = useMemo(
    () => computeSalesMetricsForDate(transactions, today),
    [transactions, today],
  )
  const yesterdayStats = useMemo(
    () => computeSalesMetricsForDate(transactions, yesterday),
    [transactions, yesterday],
  )

  const revenueDeltaPct = useMemo(() => {
    if (yesterdayStats.businessRevenue <= 0) return null
    return Math.round(
      ((todayStats.businessRevenue - yesterdayStats.businessRevenue) /
        yesterdayStats.businessRevenue) *
        100,
    )
  }, [todayStats.businessRevenue, yesterdayStats.businessRevenue])

  const weeklyTrend = useMemo(() => {
    const days: DaySalesMetrics[] = []
    for (let offset = -6; offset <= 0; offset++) {
      days.push(computeSalesMetricsForDate(transactions, addDaysToDate(today, offset)))
    }
    let totalRevenue = 0
    let totalProfit = 0
    let totalOrders = 0
    let maxVal = 1
    for (const d of days) {
      totalRevenue += d.businessRevenue
      totalProfit += d.grossProfit
      totalOrders += d.saleCount + d.serviceCount
      maxVal = Math.max(maxVal, d.businessRevenue, Math.max(0, d.grossProfit))
    }
    return { days, totalRevenue, totalProfit, totalOrders, maxVal }
  }, [transactions, today])

  const [inspectedDay, setInspectedDay] = useState<string | null>(null)

  const inspectedDayData = useMemo(
    () => (inspectedDay ? weeklyTrend.days.find((d) => d.date === inspectedDay) ?? null : null),
    [weeklyTrend.days, inspectedDay],
  )

  const topProducts7d = useMemo(() => {
    const buckets = new Map<
      string,
      { id: string; name: string; color: AccentColor; revenue: number; count: number }
    >()

    const addBucket = (id: string, name: string, color: AccentColor, amount: number) => {
      const existing = buckets.get(id)
      if (existing) {
        existing.revenue += amount
        existing.count += 1
      } else {
        buckets.set(id, { id, name, color, revenue: amount, count: 1 })
      }
    }

    for (const tx of transactions) {
      if (tx.type !== 'income') continue
      if (tx.date < start7Days || tx.date > today) continue
      if (tx.category !== 'sale' && tx.category !== 'service') continue

      if (tx.relatedItemId) {
        const linkedItem = itemMap.get(tx.relatedItemId)
        const cat = linkedItem ? catMap.get(linkedItem.categoryId) : undefined
        if (cat) {
          addBucket(cat.id, cat.name, cat.color, tx.amount)
          continue
        }
      }

      if (tx.title.toLowerCase().includes('mail lẻ')) {
        addBucket('direct_mail', 'Bán mail lẻ', 'sky', tx.amount)
        continue
      }

      if (tx.category === 'service') {
        addBucket('service', 'Dịch vụ / Nâng hộ', 'violet', tx.amount)
        continue
      }

      const matchedCat = categories.find((c) => tx.title.includes(c.name))
      if (matchedCat) {
        addBucket(matchedCat.id, matchedCat.name, matchedCat.color, tx.amount)
      } else {
        addBucket('other_sale', 'Bán lẻ khác', 'emerald', tx.amount)
      }
    }

    const list = Array.from(buckets.values()).sort((a, b) => b.revenue - a.revenue)
    const maxRevenue = list[0]?.revenue ?? 1
    return { list: list.slice(0, 5), maxRevenue }
  }, [transactions, start7Days, today, itemMap, catMap, categories])

  const stockByCategory = useMemo(() => {
    return categories
      .filter((cat) => cat.kind !== 'service')
      .map((cat) => {
        const catItems = items.filter((i) => i.categoryId === cat.id)
        const availableSlots = catItems.reduce((sum, i) => sum + getRemainingSlots(i), 0)
        const totalSlots = catItems
          .filter((i) => i.status !== 'faulty')
          .reduce((sum, i) => sum + i.totalSlots, 0)
        const soldSlots = Math.max(0, totalSlots - availableSlots)
        const readyItem = catItems.find((i) => getRemainingSlots(i) > 0)
        const lowStock = availableSlots <= cat.lowStockThreshold

        return {
          cat,
          availableSlots,
          soldSlots,
          readyItem,
          lowStock,
        }
      })
  }, [categories, items])

  const stockSummary = useMemo(() => {
    let availableSlots = 0
    let soldSlots = 0
    for (const row of stockByCategory) {
      availableSlots += row.availableSlots
      soldSlots += row.soldSlots
    }
    return { availableSlots, soldSlots }
  }, [stockByCategory])

  const unusedMailCount = useMemo(
    () => mails.filter((m) => m.status === 'unused' && !m.linkedItemId).length,
    [mails],
  )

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
      | {
          kind: 'service'
          id: string
          customerName: string
          customerContact?: string
          soldPrice: number
          soldAt: string
          primaryLabel: string
          subLabel: string
          order: ServiceOrder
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
            primaryLabel: getItemPrimaryLabel(item, cat),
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
    for (const order of serviceOrders) {
      if (
        (order.status === 'pending_slot' || order.status === 'completed') &&
        order.paymentStatus === 'unpaid'
      ) {
        list.push({
          kind: 'service',
          id: order.id,
          customerName: order.customerName,
          customerContact: order.customerContact,
          soldPrice: order.soldPrice,
          soldAt: order.soldAt,
          primaryLabel: order.customerEmail,
          subLabel: `${catMap.get(order.categoryId)?.name ?? 'Add Slot'} (Add Slot)`,
          order,
        })
        totalAmount += order.soldPrice
      }
    }
    list.sort((a, b) => b.soldAt.localeCompare(a.soldAt))
    return { list, totalAmount }
  }, [items, mails, serviceOrders, catMap])

  const expiryAlerts = useMemo(() => {
    const list: Array<
      | {
          kind: 'origin'
          id: string
          item: InventoryItem
          days: number
          expiry: string
          state: 'soon' | 'expired'
        }
      | {
          kind: 'customer'
          id: string
          item: InventoryItem
          customerName: string
          days: number
          expiry: string
          state: 'soon' | 'expired'
        }
    > = []

    for (const item of items) {
      if (item.status === 'faulty') continue
      if (item.originExpiry && getRemainingSlots(item) > 0) {
        const st = getExpiryState(item.originExpiry, settings.expiryWarningDays)
        const d = daysUntil(item.originExpiry)
        if ((st === 'soon' || st === 'expired') && d !== null) {
          list.push({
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
          list.push({
            kind: 'customer',
            id: `cust-${item.id}-${asg.id}`,
            item,
            customerName: asg.customerName,
            days: d,
            expiry: asg.customerExpiry,
            state: st,
          })
        }
      }
    }

    list.sort((a, b) => a.days - b.days)
    return list
  }, [items, settings.expiryWarningDays])

  const userPickedTabRef = useRef(false)
  const attentionRef = useRef<HTMLDivElement>(null)
  const [attentionTab, setAttentionTab] = useState<AttentionTab>(() =>
    unpaidSummary.list.length > 0 ? 'unpaid' : 'expiry',
  )

  useEffect(() => {
    if (userPickedTabRef.current) return
    setAttentionTab(unpaidSummary.list.length > 0 ? 'unpaid' : 'expiry')
  }, [unpaidSummary.list.length])

  const handleAttentionTabChange = (next: AttentionTab) => {
    userPickedTabRef.current = true
    setAttentionTab(next)
  }

  const jumpToAttention = (tab: AttentionTab) => {
    handleAttentionTabChange(tab)
    attentionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Header — Always live operational view, distinct from Finance ledger */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-neutral-900 sm:text-[28px] dark:text-white">
            Tổng quan
          </h1>
          <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
            Hôm nay, {formatDateVN(today)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <AppMenu>
            <AppActionMenuTrigger label="Thao tác" />
            <AppMenuContent align="end">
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
                  <span>Thêm Tài khoản / Key mới</span>
                </AppMenuItem>
              </AppMenuGroup>
              <AppMenuSeparator />
              <AppMenuGroup>
                <AppMenuGroupLabel>Ghi nhanh Thu & Chi</AppMenuGroupLabel>
                <AppMenuItem onSelect={() => onOpenManualTx('income', today)}>
                  <AppMenuItemIcon>
                    <TrendingUp />
                  </AppMenuItemIcon>
                  <span>Ghi Khoản Thu (+)</span>
                </AppMenuItem>
                <AppMenuItem onSelect={() => onOpenManualTx('expense', today)}>
                  <AppMenuItemIcon>
                    <TrendingDown />
                  </AppMenuItemIcon>
                  <span>Ghi Khoản Chi (−)</span>
                </AppMenuItem>
              </AppMenuGroup>
            </AppMenuContent>
          </AppMenu>
        </div>
      </div>

      {/* 4 Operational KPI Cards */}
      <section
        aria-label="Chỉ số vận hành hôm nay"
        className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4"
      >
        {/* 1. Doanh thu hôm nay */}
        <AppCard className="flex flex-col justify-between gap-2 p-3.5 sm:gap-2.5 sm:p-5">
          <div className="flex items-center justify-between gap-1.5">
            <span className="text-[11px] font-medium text-neutral-500 sm:text-xs dark:text-neutral-400">
              Doanh thu hôm nay
            </span>
            <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-600 sm:size-7 dark:text-emerald-400">
              <TrendingUp className="size-3 sm:size-3.5" />
            </span>
          </div>
          <div
            className={`whitespace-nowrap text-lg font-semibold tracking-tight text-neutral-900 sm:text-2xl dark:text-white ${blurClass}`}
          >
            <span className="text-emerald-600 dark:text-emerald-400">+</span>
            <RollingCounter value={todayStats.businessRevenue} locales="vi-VN" /> ₫
          </div>
          <div className="flex flex-wrap items-center gap-x-1.5 text-[11px] leading-snug text-neutral-500 sm:text-xs dark:text-neutral-400">
            <span>{todayStats.saleCount} đơn</span>
            {todayStats.serviceCount > 0 && <span>· {todayStats.serviceCount} dịch vụ</span>}
            {revenueDeltaPct !== null && (
              <span
                className={
                  revenueDeltaPct >= 0
                    ? 'font-medium text-emerald-600 dark:text-emerald-400'
                    : 'font-medium text-rose-500'
                }
              >
                · {revenueDeltaPct >= 0 ? `+${revenueDeltaPct}%` : `${revenueDeltaPct}%`} vs hôm qua
              </span>
            )}
          </div>
        </AppCard>

        {/* 2. Lãi bán hàng */}
        <AppCard className="flex flex-col justify-between gap-2 p-3.5 sm:gap-2.5 sm:p-5">
          <div className="flex items-center justify-between gap-1.5">
            <span className="text-[11px] font-medium text-neutral-500 sm:text-xs dark:text-neutral-400">
              Lãi bán hàng
            </span>
            <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-[#007aff]/10 text-[#007aff] sm:size-7">
              <CircleDollarSign className="size-3 sm:size-3.5" />
            </span>
          </div>
          <div
            className={`whitespace-nowrap text-lg font-semibold tracking-tight text-neutral-900 sm:text-2xl dark:text-white ${blurClass}`}
          >
            {todayStats.grossProfit < 0 ? '−' : ''}
            <RollingCounter value={Math.abs(todayStats.grossProfit)} locales="vi-VN" /> ₫
          </div>
          <div
            className={`flex flex-wrap items-center gap-x-1.5 text-[11px] leading-snug text-neutral-500 sm:text-xs dark:text-neutral-400 ${blurClass}`}
          >
            <span className="whitespace-nowrap">Tỉ lệ lãi {todayStats.margin}%</span>
            <span className="whitespace-nowrap">· Vốn {formatVND(todayStats.salesCogs)}</span>
          </div>
        </AppCard>

        {/* 3. Chờ thanh toán */}
        <AppCard className="flex flex-col justify-between gap-2 p-3.5 sm:gap-2.5 sm:p-5">
          <div className="flex items-center justify-between gap-1.5">
            <span className="text-[11px] font-medium text-neutral-500 sm:text-xs dark:text-neutral-400">
              Chờ thanh toán
            </span>
            <span
              className={`flex size-6 shrink-0 items-center justify-center rounded-full sm:size-7 ${
                unpaidSummary.list.length > 0
                  ? 'bg-amber-500/12 text-amber-600 dark:text-amber-400'
                  : 'bg-black/[0.05] text-neutral-500 dark:bg-white/[0.08] dark:text-neutral-400'
              }`}
            >
              <Clock className="size-3 sm:size-3.5" />
            </span>
          </div>
          <div
            className={`whitespace-nowrap text-lg font-semibold tracking-tight sm:text-2xl ${
              unpaidSummary.list.length > 0
                ? 'text-amber-600 dark:text-amber-400'
                : 'text-neutral-900 dark:text-white'
            } ${blurClass}`}
          >
            <RollingCounter value={unpaidSummary.totalAmount} locales="vi-VN" /> ₫
          </div>
          <div className="flex flex-wrap items-center gap-x-1.5 text-[11px] leading-snug text-neutral-500 sm:text-xs dark:text-neutral-400">
            {unpaidSummary.list.length > 0 ? (
              <button
                type="button"
                onClick={() => jumpToAttention('unpaid')}
                className="cursor-pointer font-medium text-amber-600 hover:underline dark:text-amber-400"
              >
                {unpaidSummary.list.length} đơn chưa thu · Xử lý →
              </button>
            ) : (
              <span>Đã thu đủ công nợ</span>
            )}
          </div>
        </AppCard>

        {/* 4. Tồn kho sẵn sàng */}
        <AppCard className="flex flex-col justify-between gap-2 p-3.5 sm:gap-2.5 sm:p-5">
          <div className="flex items-center justify-between gap-1.5">
            <span className="text-[11px] font-medium text-neutral-500 sm:text-xs dark:text-neutral-400">
              Tồn kho sẵn sàng
            </span>
            <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-black/[0.05] text-neutral-700 sm:size-7 dark:bg-white/[0.08] dark:text-neutral-200">
              <Package className="size-3 sm:size-3.5" />
            </span>
          </div>
          <div className="flex flex-wrap items-baseline gap-x-1.5 text-lg font-semibold tracking-tight text-neutral-900 sm:text-2xl dark:text-white">
            <RollingCounter value={stockSummary.availableSlots} locales="vi-VN" />
            <span className="text-[11px] font-medium text-neutral-500 sm:text-xs dark:text-neutral-400">
              tài khoản / key
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-x-1.5 text-[11px] leading-snug text-neutral-500 sm:text-xs dark:text-neutral-400">
            <span>{stockSummary.soldSlots} đang dùng</span>
            <button
              type="button"
              onClick={() => onNavigate('mails')}
              className="cursor-pointer font-medium text-[#007aff] hover:underline"
            >
              · {unusedMailCount} mail chưa dùng
            </button>
            {expiryAlerts.length > 0 && (
              <button
                type="button"
                onClick={() => jumpToAttention('expiry')}
                className="cursor-pointer font-medium text-rose-500 hover:underline"
              >
                · {expiryAlerts.length} hết hạn
              </button>
            )}
          </div>
        </AppCard>
      </section>

      {/* Middle 2-Column Workspace: Left Quick Stock | Right Needs Attention */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left (5 cols): Quick Stock by Product */}
        <AppCard className="flex flex-col justify-between p-5 sm:p-6 lg:col-span-5">
          <div>
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2 className="text-[15px] font-semibold tracking-tight text-neutral-900 dark:text-white">
                Tồn kho nhanh
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('inventory')}
                className="inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-[#007aff] transition hover:opacity-75"
              >
                Mở kho <ArrowRight className="size-3.5" />
              </button>
            </div>

            <div className="divide-y divide-black/[0.06] dark:divide-white/[0.08]">
              {stockByCategory.map(({ cat, availableSlots, readyItem, lowStock }) => {
                const unitLabel = cat.kind === 'key' ? 'key' : 'tài khoản'

                return (
                  <div
                    key={cat.id}
                    className="flex items-center justify-between gap-3 py-3 first:pt-1 last:pb-1"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="truncate text-sm font-medium text-neutral-900 dark:text-white">
                          {cat.name}
                        </span>
                        {lowStock && (
                          <span
                            title="Sắp hết hàng"
                            className="inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-500/12 px-1.5 py-0.5 text-[10px] font-semibold text-amber-600 dark:text-amber-400"
                          >
                            Sắp hết
                          </span>
                        )}
                      </div>
                      <div
                        className={`mt-0.5 font-mono text-xs text-neutral-500 dark:text-neutral-400 ${blurClass}`}
                      >
                        {formatVND(cat.defaultPrice)}
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-3">
                      <div className="text-right tabular-nums">
                        <span className="text-base font-semibold text-neutral-900 dark:text-white">
                          <RollingCounter value={availableSlots} locales="vi-VN" />
                        </span>
                        <span className="ml-1 text-xs text-neutral-500 dark:text-neutral-400">
                          {unitLabel}
                        </span>
                      </div>

                      <AppButton
                        size="sm"
                        disabled={!readyItem}
                        onClick={() => readyItem && onQuickSellItem(readyItem)}
                        icon={<Receipt />}
                        iconPosition="start"
                        className="text-[#007aff]"
                      >
                        Bán
                      </AppButton>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        </AppCard>

        {/* Right (7 cols): Needs Attention (Unpaid Checks + Expiring Soon) */}
        <div ref={attentionRef} className="lg:col-span-7">
          <AppCard className="flex h-full flex-col justify-between p-5 sm:p-6">
            <div>
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2.5">
                <h2 className="text-[15px] font-semibold tracking-tight text-neutral-900 dark:text-white">
                  Cần xử lý ngay
                </h2>

                <AppTabs
                  aria-label="Phân loại mục cần xử lý"
                  size="sm"
                  value={attentionTab}
                  onValueChange={handleAttentionTabChange}
                  options={[
                    { value: 'unpaid', label: `Chờ thanh toán (${unpaidSummary.list.length})` },
                    { value: 'expiry', label: `Sắp hết hạn (${expiryAlerts.length})` },
                  ]}
                />
              </div>

              {attentionTab === 'unpaid' ? (
                unpaidSummary.list.length === 0 ? (
                  <div className="py-10 text-center text-sm text-neutral-500 dark:text-neutral-400">
                    Không có tài khoản hay mail nào đang chờ khách thanh toán.
                  </div>
                ) : (
                  <div className="divide-y divide-black/[0.06] dark:divide-white/[0.08]">
                    {unpaidSummary.list.slice(0, 6).map((entry) => (
                      <div
                        key={entry.id}
                        className="flex flex-col gap-2 py-3 first:pt-1 last:pb-1 sm:flex-row sm:items-center sm:justify-between sm:gap-3"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-x-2 text-sm">
                            <span className="font-medium text-neutral-900 dark:text-white">
                              {entry.customerName}
                            </span>
                            <span
                              className={`font-mono text-xs font-semibold text-amber-600 dark:text-amber-400 ${blurClass}`}
                            >
                              {formatVND(entry.soldPrice)}
                            </span>
                            {entry.kind === 'account' && entry.item.status === 'faulty' && (
                              <span
                                title={entry.item.faultReason}
                                className="inline-flex items-center rounded-full bg-rose-500/15 px-2 py-0.5 text-[10px] font-semibold text-rose-600 dark:text-rose-400"
                              >
                                Bị lỗi
                              </span>
                            )}
                          </div>
                          <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-xs text-neutral-500 dark:text-neutral-400">
                            <span className={`truncate font-mono ${blurClass}`}>
                              {entry.primaryLabel}
                            </span>
                            {entry.subLabel && <span>· {entry.subLabel}</span>}
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center justify-end gap-2">
                          <AppButton
                            size="sm"
                            onClick={async () => {
                              if (entry.kind === 'account') {
                                await onCancelUnpaid(entry.item.id, entry.assignment.id)
                                toast.success(
                                  entry.item.status === 'faulty'
                                    ? 'Đã thu hồi đơn (tài khoản giữ trạng thái Bị lỗi).'
                                    : 'Đã thu hồi tài khoản về kho Sẵn sàng.',
                                )
                              } else if (entry.kind === 'mail') {
                                await onCancelUnpaidDirectMail(entry.mail.id)
                                toast.success('Đã thu hồi mail về Chưa sử dụng.')
                              } else {
                                await onCancelServiceOrder(entry.order.id, true)
                                toast.success('Đã hủy đơn Add Slot.')
                              }
                            }}
                            icon={<RotateCcw />}
                            iconPosition="start"
                          >
                            {entry.kind === 'service' ? 'Hủy đơn' : 'Thu hồi'}
                          </AppButton>
                          <AppButton
                            size="sm"
                            variant="primary"
                            onClick={async () => {
                              if (entry.kind === 'account') {
                                await onConfirmPayment(entry.item.id, entry.assignment.id)
                              } else if (entry.kind === 'mail') {
                                await onConfirmDirectMailPayment(entry.mail.id)
                              } else {
                                await onConfirmServicePayment(entry.order.id)
                              }
                              toast.success(`Đã thu ${formatVND(entry.soldPrice)} vào Doanh thu.`)
                            }}
                            icon={<Check />}
                            iconPosition="start"
                          >
                            Đã thu tiền
                          </AppButton>
                        </div>
                      </div>
                    ))}
                  </div>
                )
              ) : expiryAlerts.length === 0 ? (
                <div className="py-10 text-center text-sm text-neutral-500 dark:text-neutral-400">
                  Không có mục nào sắp hết hạn (≤ {settings.expiryWarningDays} ngày).
                </div>
              ) : (
                <div className="divide-y divide-black/[0.06] dark:divide-white/[0.08]">
                  {expiryAlerts.slice(0, 6).map((alert) => {
                    const isExpired = alert.state === 'expired'
                    const catName = catMap.get(alert.item.categoryId)?.name

                    return (
                      <div
                        key={alert.id}
                        className="flex flex-col gap-2 py-3 first:pt-1 last:pb-1 sm:flex-row sm:items-center sm:justify-between sm:gap-3"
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
                              {alert.kind === 'customer' ? 'Khách' : 'Kho'}
                            </span>
                            <span className="truncate text-sm font-medium text-neutral-900 dark:text-white">
                              {alert.kind === 'customer'
                                ? alert.customerName
                                : getItemPrimaryLabel(alert.item, catMap.get(alert.item.categoryId))}
                            </span>
                          </div>
                          <div className="mt-0.5 truncate text-xs text-neutral-500 dark:text-neutral-400">
                            {alert.kind === 'customer' ? (
                              <span className={`font-mono ${blurClass}`}>
                                {getItemPrimaryLabel(alert.item, catMap.get(alert.item.categoryId))}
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
            </div>

            <div className="mt-4 flex items-center justify-end border-t border-black/[0.06] pt-3.5 text-xs dark:border-white/[0.08]">
              <button
                type="button"
                onClick={() => onNavigate('sales')}
                className="inline-flex cursor-pointer items-center gap-1 font-medium text-[#007aff] transition hover:opacity-75"
              >
                Mở Đơn hàng <ArrowRight className="size-3.5" />
              </button>
            </div>
          </AppCard>
        </div>
      </div>

      {/* Bottom 2-Column Business Picture: 7-Day Trend | Top Products */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left (7 cols): 7-Day Sales & Profit Trend */}
        <AppCard className="flex flex-col justify-between p-5 sm:p-6 lg:col-span-7">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <h2 className="text-[15px] font-semibold tracking-tight text-neutral-900 dark:text-white">
                  Xu hướng 7 ngày
                </h2>
                <span className="text-xs text-neutral-500 dark:text-neutral-400">
                  {formatShortDayLabel(start7Days)} – {formatShortDayLabel(today)}
                </span>
              </div>

              <div className="flex items-center gap-3 text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
                <span className="inline-flex items-center gap-1.5">
                  <span className="size-2 rounded-full bg-[#007aff]" />
                  Doanh thu
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="size-2 rounded-full bg-emerald-500" />
                  Lãi bán hàng
                </span>
              </div>
            </div>

            {/* 7-Day Totals Strip */}
            <div className="mt-4 grid grid-cols-3 gap-3 rounded-2xl bg-black/[0.025] px-3.5 py-2.5 dark:bg-white/[0.03]">
              <div>
                <div className="text-[11px] text-neutral-500 dark:text-neutral-400">
                  Doanh thu 7 ngày
                </div>
                <div
                  className={`mt-0.5 text-sm font-semibold text-neutral-900 sm:text-base dark:text-white ${blurClass}`}
                >
                  {formatVND(weeklyTrend.totalRevenue)}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-neutral-500 dark:text-neutral-400">
                  Lãi 7 ngày
                </div>
                <div
                  className={`mt-0.5 text-sm font-semibold text-emerald-600 sm:text-base dark:text-emerald-400 ${blurClass}`}
                >
                  {formatVND(weeklyTrend.totalProfit)}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-neutral-500 dark:text-neutral-400">
                  Lượt bán 7 ngày
                </div>
                <div className="mt-0.5 text-sm font-semibold text-neutral-900 sm:text-base dark:text-white">
                  {weeklyTrend.totalOrders} lượt bán
                </div>
              </div>
            </div>

            {/* Bar Chart */}
            <div
              onMouseLeave={() => setInspectedDay(null)}
              className="mt-5 grid h-36 grid-cols-7 items-end gap-2 sm:gap-3"
            >
              {weeklyTrend.days.map((day) => {
                const isSelected = inspectedDayData?.date === day.date
                const isTodayBar = day.date === today
                const revHeightPct =
                  day.businessRevenue > 0
                    ? Math.max(8, Math.round((day.businessRevenue / weeklyTrend.maxVal) * 100))
                    : 3
                const profitHeightPct =
                  day.grossProfit > 0
                    ? Math.max(6, Math.round((day.grossProfit / weeklyTrend.maxVal) * 100))
                    : 0

                return (
                  <button
                    key={day.date}
                    type="button"
                    onMouseEnter={() => setInspectedDay(day.date)}
                    onFocus={() => setInspectedDay(day.date)}
                    onClick={() =>
                      setInspectedDay((prev) => (prev === day.date ? null : day.date))
                    }
                    className={`group flex h-full cursor-pointer flex-col items-center justify-end gap-1.5 rounded-xl px-1 pt-2 pb-1 transition-colors outline-none ${
                      isSelected
                        ? 'bg-black/[0.04] dark:bg-white/[0.06]'
                        : 'hover:bg-black/[0.025] dark:hover:bg-white/[0.03]'
                    }`}
                  >
                    <div className="flex w-full flex-1 items-end justify-center gap-1">
                      <div
                        className={`w-2.5 rounded-t-md transition-all sm:w-3 ${
                          day.businessRevenue > 0
                            ? 'bg-[#007aff]/85 group-hover:bg-[#007aff]'
                            : 'bg-black/[0.08] dark:bg-white/[0.1]'
                        }`}
                        style={{ height: `${revHeightPct}%` }}
                      />
                      {profitHeightPct > 0 && (
                        <div
                          className="w-2.5 rounded-t-md bg-emerald-500/85 transition-all group-hover:bg-emerald-500 sm:w-3"
                          style={{ height: `${profitHeightPct}%` }}
                        />
                      )}
                    </div>
                    <span
                      className={`text-[11px] tabular-nums ${
                        isTodayBar
                          ? 'font-semibold text-[#007aff]'
                          : isSelected
                            ? 'font-medium text-neutral-900 dark:text-white'
                            : 'text-neutral-500 dark:text-neutral-400'
                      }`}
                    >
                      {isTodayBar ? 'Nay' : formatShortDayLabel(day.date)}
                    </span>
                  </button>
                )
              })}
            </div>
          </div>

          {/* Active Day Detail Strip — only when a day is hovered/selected */}
          {inspectedDayData && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-black/[0.06] pt-3.5 text-xs dark:border-white/[0.08]">
              <span className="inline-flex items-center gap-1.5 font-medium text-neutral-700 dark:text-neutral-300">
                <BarChart3 className="size-3.5 text-[#007aff]" />
                {inspectedDayData.date === today
                  ? `Hôm nay (${formatDateVN(inspectedDayData.date)})`
                  : `Ngày ${formatDateVN(inspectedDayData.date)}`}
              </span>
              <div
                className={`flex flex-wrap items-center gap-x-3 gap-y-1 text-neutral-500 dark:text-neutral-400 ${blurClass}`}
              >
                <span>
                  Thu:{' '}
                  <strong className="font-mono text-neutral-900 dark:text-white">
                    {formatVND(inspectedDayData.businessRevenue)}
                  </strong>
                </span>
                <span>
                  Lãi:{' '}
                  <strong className="font-mono text-emerald-600 dark:text-emerald-400">
                    {formatVND(inspectedDayData.grossProfit)}
                  </strong>
                </span>
                <span>{inspectedDayData.saleCount + inspectedDayData.serviceCount} lượt</span>
              </div>
            </div>
          )}
        </AppCard>

        {/* Right (5 cols): Top Products (7 Days) */}
        <AppCard className="flex flex-col justify-between p-5 sm:p-6 lg:col-span-5">
          <div>
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2 className="text-[15px] font-semibold tracking-tight text-neutral-900 dark:text-white">
                Top sản phẩm (7 ngày)
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('sales')}
                className="inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-[#007aff] transition hover:opacity-75"
              >
                Xem đơn <ArrowRight className="size-3.5" />
              </button>
            </div>

            {topProducts7d.list.length === 0 ? (
              <div className="py-12 text-center text-sm text-neutral-500 dark:text-neutral-400">
                Chưa phát sinh doanh thu bán hàng trong 7 ngày qua.
              </div>
            ) : (
              <div className="flex flex-col gap-3.5">
                {topProducts7d.list.map((row) => {
                  const pct = Math.max(6, Math.round((row.revenue / topProducts7d.maxRevenue) * 100))
                  const accent = ACCENT_STYLES[row.color] ?? ACCENT_STYLES.sky

                  return (
                    <div key={row.id} className="flex flex-col gap-1.5">
                      <div className="flex items-center justify-between gap-3 text-sm">
                        <div className="flex min-w-0 items-center gap-2">
                          <span className={`size-2 shrink-0 rounded-full ${accent.dot}`} />
                          <span className="truncate font-medium text-neutral-900 dark:text-white">
                            {row.name}
                          </span>
                          <span className="shrink-0 text-xs text-neutral-500 dark:text-neutral-400">
                            ({row.count})
                          </span>
                        </div>
                        <span
                          className={`shrink-0 font-mono text-xs font-semibold text-neutral-900 dark:text-white ${blurClass}`}
                        >
                          {formatVND(row.revenue)}
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/[0.05] dark:bg-white/[0.08]">
                        <div
                          className="h-full rounded-full transition-all duration-300"
                          style={{ width: `${pct}%`, backgroundColor: accent.hex }}
                        />
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </AppCard>
      </div>
    </div>
  )
}
