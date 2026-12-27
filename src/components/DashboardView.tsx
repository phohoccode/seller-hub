import {
  Check,
  CircleDollarSign,
  Clock,
  Package,
  Receipt,
  RotateCcw,
  TrendingUp,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  AppButton,
  AppCard,
  AppTabs,
  PendingConfirmAlert,
  RollingCounter,
  toast,
  type ConfirmPrompt,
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

export function DashboardView({
  categories,
  items,
  transactions,
  mails,
  serviceOrders,
  settings,
  onNavigate,
  onQuickSellItem,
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
  onConfirmPayment: (itemId: string, assignmentId: string) => Promise<unknown>
  onCancelUnpaid: (itemId: string, assignmentId: string) => Promise<void>
  onConfirmDirectMailPayment: (mailId: string) => Promise<unknown>
  onCancelUnpaidDirectMail: (mailId: string) => Promise<void>
  onConfirmServicePayment: (orderId: string) => Promise<unknown>
  onCancelServiceOrder: (orderId: string, revertThirdPartyExpense?: boolean) => Promise<void>
}) {
  const [pendingConfirm, setPendingConfirm] = useState<ConfirmPrompt | null>(null)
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

  return (
    <div className="flex flex-col gap-6">
      {/* Header — Always live operational view, distinct from Finance ledger */}
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-neutral-900 sm:text-[28px] dark:text-white">
          Tổng quan
        </h1>
        <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
          Hôm nay, {formatDateVN(today)}
        </p>
      </div>

      {/* Unified 4 Operational KPI Strip — matches FinanceView summary strip */}
      <AppCard aria-label="Chỉ số vận hành hôm nay">
        <div className="grid grid-cols-2 xl:grid-cols-4">
          {/* 1. Doanh thu hôm nay */}
          <div className="flex flex-col justify-between gap-1.5 p-3.5 sm:gap-2 sm:p-5">
            <div className="flex items-center justify-between gap-1.5">
              <span className="text-[11px] font-medium text-neutral-500 sm:text-xs dark:text-neutral-400">
                Doanh thu hôm nay
              </span>
              <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-600 sm:size-6 dark:text-emerald-400">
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
          </div>

          {/* 2. Lãi bán hàng */}
          <div className="flex flex-col justify-between gap-1.5 border-l border-black/[0.06] p-3.5 sm:gap-2 sm:p-5 dark:border-white/[0.08]">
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
              {todayStats.grossProfit < 0 && <span className="text-rose-500">−</span>}
              <RollingCounter value={Math.abs(todayStats.grossProfit)} locales="vi-VN" /> ₫
            </div>
            <div
              className={`flex flex-wrap items-center gap-x-1.5 text-[11px] leading-snug text-neutral-500 sm:text-xs dark:text-neutral-400 ${blurClass}`}
            >
              <span className="whitespace-nowrap">Tỉ lệ lãi {todayStats.margin}%</span>
              <span className="whitespace-nowrap">· Vốn {formatVND(todayStats.salesCogs)}</span>
            </div>
          </div>

          {/* 3. Chờ thanh toán */}
          <div className="flex flex-col justify-between gap-1.5 border-t border-black/[0.06] p-3.5 sm:gap-2 sm:p-5 xl:border-t-0 xl:border-l dark:border-white/[0.08]">
            <div className="flex items-center justify-between gap-1.5">
              <span className="text-[11px] font-medium text-neutral-500 sm:text-xs dark:text-neutral-400">
                Chờ thanh toán
              </span>
              <span
                className={`flex size-5 shrink-0 items-center justify-center rounded-full sm:size-6 ${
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
                <span className="font-medium text-amber-600 dark:text-amber-400">
                  {unpaidSummary.list.length} đơn chưa thu
                </span>
              ) : (
                <span>Đã thu đủ công nợ</span>
              )}
            </div>
          </div>

          {/* 4. Tồn kho sẵn sàng */}
          <div className="flex flex-col justify-between gap-1.5 border-t border-l border-black/[0.06] p-3.5 sm:gap-2 sm:p-5 xl:border-t-0 dark:border-white/[0.08]">
            <div className="flex items-center justify-between gap-1.5">
              <span className="text-[11px] font-medium text-neutral-500 sm:text-xs dark:text-neutral-400">
                Tồn kho sẵn sàng
              </span>
              <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-black/[0.05] text-neutral-700 sm:size-6 dark:bg-white/[0.08] dark:text-neutral-200">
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
              <span>· {unusedMailCount} mail chưa dùng</span>
              {expiryAlerts.length > 0 && (
                <span className="font-medium text-rose-500">· {expiryAlerts.length} hết hạn</span>
              )}
            </div>
          </div>
        </div>
      </AppCard>

      {/* Main Workspace: unified 1-card divided grid (2 cols on lg, 3 equal cols on xl+) */}
      <AppCard>
        <div className="grid grid-cols-1 lg:grid-cols-12">
          {/* Quick Stock by Product */}
          <div className="flex flex-col justify-between p-4 sm:p-6 lg:col-span-5 xl:col-span-4">
          <div>
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2 className="text-[15px] font-semibold tracking-tight text-neutral-900 dark:text-white">
                Tồn kho nhanh
              </h2>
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
          </div>

          {/* Needs Attention (Unpaid Checks + Expiring Soon) */}
          <div className="flex flex-col justify-between border-t border-black/[0.06] p-4 sm:p-6 lg:col-span-7 lg:border-t-0 lg:border-l xl:col-span-4 dark:border-white/[0.08]">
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
                            onClick={() => {
                              if (entry.kind === 'service') {
                                setPendingConfirm({
                                  title: 'Hủy đơn Add Slot?',
                                  description: (
                                    <>
                                      Hủy đơn của <b>{entry.customerName}</b> (
                                      <span className="font-mono">{entry.primaryLabel}</span>) và
                                      hoàn tác phiếu chi bên thứ 3 nếu có?
                                    </>
                                  ),
                                  confirmLabel: 'Hủy đơn',
                                  confirmVariant: 'destructive',
                                  onConfirm: async () => {
                                    await onCancelServiceOrder(entry.order.id, true)
                                    toast.success('Đã hủy đơn Add Slot.')
                                  },
                                })
                                return
                              }
                              if (entry.kind === 'mail') {
                                setPendingConfirm({
                                  title: 'Thu hồi mail về Chưa sử dụng?',
                                  description: (
                                    <>
                                      Thu hồi đơn chờ thanh toán của <b>{entry.customerName}</b>{' '}
                                      cho mail <span className="font-mono">{entry.primaryLabel}</span>?
                                    </>
                                  ),
                                  confirmLabel: 'Thu hồi',
                                  confirmVariant: 'destructive',
                                  onConfirm: async () => {
                                    await onCancelUnpaidDirectMail(entry.mail.id)
                                    toast.success('Đã thu hồi mail về Chưa sử dụng.')
                                  },
                                })
                                return
                              }
                              setPendingConfirm({
                                title: 'Thu hồi tài khoản về kho?',
                                description: (
                                  <>
                                    Hủy đơn chờ thanh toán của <b>{entry.customerName}</b> (
                                    <span className="font-mono">{entry.primaryLabel}</span>)?{' '}
                                    {entry.item.status === 'faulty'
                                      ? 'Tài khoản sẽ giữ nguyên trạng thái Bị lỗi.'
                                      : 'Tài khoản sẽ trở về trạng thái Sẵn sàng trong kho.'}
                                  </>
                                ),
                                confirmLabel: 'Thu hồi',
                                confirmVariant: 'destructive',
                                onConfirm: async () => {
                                  await onCancelUnpaid(entry.item.id, entry.assignment.id)
                                  toast.success(
                                    entry.item.status === 'faulty'
                                      ? 'Đã thu hồi đơn (tài khoản giữ trạng thái Bị lỗi).'
                                      : 'Đã thu hồi tài khoản về kho Sẵn sàng.',
                                  )
                                },
                              })
                            }}
                            icon={<RotateCcw />}
                            iconPosition="start"
                          >
                            {entry.kind === 'service' ? 'Hủy đơn' : 'Thu hồi'}
                          </AppButton>
                          <AppButton
                            size="sm"
                            variant="primary"
                            onClick={() =>
                              setPendingConfirm({
                                title: 'Xác nhận đã thu tiền?',
                                description: (
                                  <>
                                    Xác nhận đã thu{' '}
                                    <span className="font-mono font-semibold text-neutral-900 dark:text-white">
                                      {formatVND(entry.soldPrice)}
                                    </span>{' '}
                                    từ khách <b>{entry.customerName}</b> (
                                    <span className="font-mono">{entry.primaryLabel}</span>) và ghi
                                    vào Doanh thu hôm nay?
                                  </>
                                ),
                                confirmLabel: `Thu ${formatVND(entry.soldPrice)}`,
                                confirmVariant: 'solid',
                                onConfirm: async () => {
                                  if (entry.kind === 'account') {
                                    await onConfirmPayment(entry.item.id, entry.assignment.id)
                                  } else if (entry.kind === 'mail') {
                                    await onConfirmDirectMailPayment(entry.mail.id)
                                  } else {
                                    await onConfirmServicePayment(entry.order.id)
                                  }
                                  toast.success(`Đã thu ${formatVND(entry.soldPrice)} vào Doanh thu.`)
                                },
                              })
                            }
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
          </div>

          {/* Top Products (7 Days) */}
          <div className="flex flex-col justify-between border-t border-black/[0.06] p-4 sm:p-6 lg:col-span-12 xl:col-span-4 xl:border-t-0 xl:border-l dark:border-white/[0.08]">
            <div>
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-[15px] font-semibold tracking-tight text-neutral-900 dark:text-white">
                  Top sản phẩm (7 ngày)
                </h2>
                <span className="text-xs text-neutral-500 dark:text-neutral-400">
                  {formatDateVN(start7Days)} – {formatDateVN(today)}
                </span>
              </div>

              {topProducts7d.list.length === 0 ? (
                <div className="py-10 text-center text-sm text-neutral-500 dark:text-neutral-400">
                  Chưa phát sinh doanh thu bán hàng trong 7 ngày qua.
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 xl:grid-cols-1">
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
          </div>
        </div>
      </AppCard>

      <PendingConfirmAlert prompt={pendingConfirm} onClose={() => setPendingConfirm(null)} />
    </div>
  )
}
