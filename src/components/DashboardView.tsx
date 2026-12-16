import {
  ArrowRight,
  Check,
  CircleDollarSign,
  Layers,
  Mail,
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

function computeDayMetrics(transactions: CashTransaction[], date: string) {
  let totalIncome = 0
  let totalExpense = 0
  let salesRevenue = 0
  let salesCogs = 0
  let saleCount = 0
  let expenseCount = 0

  for (const tx of transactions) {
    if (tx.date !== date) continue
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
    totalIncome,
    totalExpense,
    netCashflow,
    grossProfit,
    margin,
    saleCount,
    expenseCount,
  }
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
  const today = todayDateStr()
  const isToday = selectedDate === today
  const blurClass = settings.privacyMode ? 'privacy-blur' : ''

  const catMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories])

  const dailyStats = useMemo(
    () => computeDayMetrics(transactions, selectedDate),
    [transactions, selectedDate],
  )

  const stockByCategory = useMemo(() => {
    return categories.map((cat) => {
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
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-neutral-900 sm:text-[28px] dark:text-white">
            Tổng quan
          </h1>
          <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
            {isToday ? `Hôm nay, ${formatDateVN(selectedDate)}` : `Ngày ${formatDateVN(selectedDate)}`}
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

      {/* 4 Minimalist Apple KPI Cards */}
      <section
        aria-label="Chỉ số chính trong ngày"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        {/* 1. Tổng Thu */}
        <AppCard className="flex flex-col justify-between gap-2.5 p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
              Tổng Thu
            </span>
            <span className="flex size-7 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
              <TrendingUp className="size-3.5" />
            </span>
          </div>
          <div className={`text-2xl font-semibold tracking-tight text-neutral-900 dark:text-white ${blurClass}`}>
            <span className="text-emerald-600 dark:text-emerald-400">+</span>
            <RollingCounter value={dailyStats.totalIncome} locales="vi-VN" /> ₫
          </div>
          <div className="flex flex-wrap items-center gap-x-1.5 text-xs text-neutral-500 dark:text-neutral-400">
            <span>{dailyStats.saleCount} đơn</span>
            {unpaidSummary.list.length > 0 && (
              <button
                type="button"
                onClick={() => handleAttentionTabChange('unpaid')}
                className={`cursor-pointer font-medium text-amber-600 hover:underline dark:text-amber-400 ${blurClass}`}
              >
                · Chờ TT {formatVND(unpaidSummary.totalAmount)}
              </button>
            )}
          </div>
        </AppCard>

        {/* 2. Tổng Chi */}
        <AppCard className="flex flex-col justify-between gap-2.5 p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
              Tổng Chi
            </span>
            <span className="flex size-7 items-center justify-center rounded-full bg-rose-500/10 text-rose-500">
              <TrendingDown className="size-3.5" />
            </span>
          </div>
          <div className={`text-2xl font-semibold tracking-tight text-neutral-900 dark:text-white ${blurClass}`}>
            <span className="text-rose-500">−</span>
            <RollingCounter value={dailyStats.totalExpense} locales="vi-VN" /> ₫
          </div>
          <span className="text-xs text-neutral-500 dark:text-neutral-400">
            {dailyStats.expenseCount} khoản chi
          </span>
        </AppCard>

        {/* 3. Lãi gộp */}
        <AppCard className="flex flex-col justify-between gap-2.5 p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
              Lãi gộp
            </span>
            <span className="flex size-7 items-center justify-center rounded-full bg-[#007aff]/10 text-[#007aff]">
              <CircleDollarSign className="size-3.5" />
            </span>
          </div>
          <div className={`text-2xl font-semibold tracking-tight text-neutral-900 dark:text-white ${blurClass}`}>
            {dailyStats.grossProfit < 0 ? '−' : ''}
            <RollingCounter value={Math.abs(dailyStats.grossProfit)} locales="vi-VN" /> ₫
          </div>
          <span className={`text-xs text-neutral-500 dark:text-neutral-400 ${blurClass}`}>
            Biên {dailyStats.margin}% · Ròng {formatVND(dailyStats.netCashflow, true)}
          </span>
        </AppCard>

        {/* 4. Tồn kho sẵn sàng */}
        <AppCard className="flex flex-col justify-between gap-2.5 p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
              Tồn kho sẵn sàng
            </span>
            <span className="flex size-7 items-center justify-center rounded-full bg-black/[0.05] text-neutral-700 dark:bg-white/[0.08] dark:text-neutral-200">
              <Package className="size-3.5" />
            </span>
          </div>
          <div className="flex items-baseline gap-1.5 text-2xl font-semibold tracking-tight text-neutral-900 dark:text-white">
            <RollingCounter value={stockSummary.availableSlots} locales="vi-VN" />
            <span className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
              acc / key
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-x-1.5 text-xs text-neutral-500 dark:text-neutral-400">
            <span>{stockSummary.soldSlots} đang dùng</span>
            <button
              type="button"
              onClick={() => onNavigate('mails')}
              className="cursor-pointer font-medium text-[#007aff] hover:underline"
            >
              · {unusedMailCount} mail sạch
            </button>
          </div>
        </AppCard>
      </section>

      {/* Main 2-Column Workspace: Left Quick Stock | Right Needs Attention */}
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
                const unitLabel = cat.kind === 'key' ? 'key' : 'acc'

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
                      <div className={`mt-0.5 font-mono text-xs text-neutral-500 dark:text-neutral-400 ${blurClass}`}>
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

          {/* Clean Mail Inventory Quick Link */}
          <div className="mt-4 flex items-center justify-between gap-2 border-t border-black/[0.06] pt-3.5 text-xs dark:border-white/[0.08]">
            <span className="inline-flex items-center gap-1.5 text-neutral-500 dark:text-neutral-400">
              <Mail className="size-3.5 opacity-75" />
              <span>
                Kho Mail: <strong className="text-neutral-900 dark:text-white">{unusedMailCount}</strong> mail chưa dùng
              </span>
            </span>
            <button
              type="button"
              onClick={() => onNavigate('mails')}
              className="inline-flex cursor-pointer items-center gap-1 font-medium text-[#007aff] transition hover:opacity-75"
            >
              Mở Kho Mail <ArrowRight className="size-3.5" />
            </button>
          </div>
        </AppCard>

        {/* Right (7 cols): Needs Attention (Unpaid Checks + Expiring Soon) */}
        <AppCard className="flex flex-col justify-between p-5 sm:p-6 lg:col-span-7">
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
                  { value: 'unpaid', label: `Chờ TT (${unpaidSummary.list.length})` },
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
                          <span className={`font-mono text-xs font-semibold text-amber-600 dark:text-amber-400 ${blurClass}`}>
                            {formatVND(entry.soldPrice)}
                          </span>
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-xs text-neutral-500 dark:text-neutral-400">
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
                              : getItemPrimaryLabel(alert.item)}
                          </span>
                        </div>
                        <div className="mt-0.5 truncate text-xs text-neutral-500 dark:text-neutral-400">
                          {alert.kind === 'customer' ? (
                            <span className={`font-mono ${blurClass}`}>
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
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-black/[0.06] pt-3.5 text-xs dark:border-white/[0.08]">
            <span className="text-neutral-500 dark:text-neutral-400">
              {attentionTab === 'unpaid'
                ? unpaidSummary.list.length > 0
                  ? `Tổng chờ thu: ${formatVND(unpaidSummary.totalAmount)}`
                  : 'Đã thu đủ các đơn'
                : `Cảnh báo trước ${settings.expiryWarningDays} ngày`}
            </span>
            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={() => onNavigate('finance')}
                className="inline-flex cursor-pointer items-center gap-1 font-medium text-neutral-600 transition hover:text-neutral-900 dark:text-neutral-300 dark:hover:text-white"
              >
                Sổ Thu/Chi
              </button>
              <button
                type="button"
                onClick={() => onNavigate('sales')}
                className="inline-flex cursor-pointer items-center gap-1 font-medium text-[#007aff] transition hover:opacity-75"
              >
                Mở Đơn & BH <ArrowRight className="size-3.5" />
              </button>
            </div>
          </div>
        </AppCard>
      </div>
    </div>
  )
}
