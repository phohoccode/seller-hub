import {
  CalendarPlus,
  Check,
  MoreHorizontal,
  RotateCcw,
  Search,
  Send,
  ShieldAlert,
  UserMinus,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import {
  AppButton,
  AppButtonGroup,
  AppButtonGroupItem,
  AppButtonGroupSeparator,
  AppInput,
  AppMenu,
  AppMenuContent,
  AppMenuItem,
  AppMenuItemIcon,
  AppMenuSeparator,
  AppMenuTrigger,
  AppPopover,
  AppPopoverContent,
  AppPopoverTitle,
  AppPopoverTrigger,
  AppTabs,
  toast,
} from '@/components/ui'
import type { ManualTxInput } from '@/hooks/useSellerStore'
import type {
  AppSettings,
  InventoryItem,
  ProductCategory,
  SlotAssignment,
} from '@/types/seller'
import {
  addDaysToDate,
  daysUntil,
  formatDateTimeVN,
  formatDateVN,
  formatExpiryLabel,
  formatVND,
  getExpiryState,
  getItemPrimaryLabel,
  isAssignmentUnpaid,
  renderDeliveryMessage,
  todayDateStr,
} from '@/utils/format'

type SalesFilter = 'active' | 'unpaid' | 'expiring' | 'expired' | 'history'

interface FlattenedSale {
  item: InventoryItem
  category: ProductCategory | undefined
  assignment: SlotAssignment
}

function RenewPopover({
  sale,
  onConfirm,
}: {
  sale: FlattenedSale
  onConfirm: (days: number, price: number) => Promise<void>
}) {
  const [open, setOpen] = useState(false)
  const [days, setDays] = useState(String(sale.category?.defaultWarrantyDays ?? 30))
  const [price, setPrice] = useState(String(sale.category?.defaultPrice ?? sale.assignment.soldPrice))
  const [busy, setBusy] = useState(false)

  return (
    <AppPopover open={open} onOpenChange={setOpen}>
      <AppPopoverTrigger
        render={
          <AppButton variant="ghost" size="md" className="font-semibold text-[#007aff]" icon={<CalendarPlus />}>
            Gia hạn
          </AppButton>
        }
      />
      <AppPopoverContent side="bottom" align="end" sideOffset={6} className="w-76 space-y-3">
        <AppPopoverTitle>Gia hạn cho {sale.assignment.customerName}</AppPopoverTitle>
        <div className="flex flex-col gap-3 text-left text-xs">
          <div className="flex flex-col gap-1.5">
            <span className="font-medium opacity-70">Cộng thêm (ngày)</span>
            <AppInput
              type="number"
              min={1}
              clearable={false}
              value={days}
              onValueChange={setDays}
              className="w-full"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <span className="font-medium opacity-70">Tiền gia hạn thu thêm (VNĐ)</span>
            <AppInput
              type="number"
              min={0}
              step={1000}
              clearable={false}
              value={price}
              onValueChange={setPrice}
              className="w-full"
            />
          </div>
          <AppButton
            variant="primary"
            size="md"
            disabled={busy}
            onClick={async () => {
              setBusy(true)
              try {
                await onConfirm(
                  Math.max(1, Number(days) || 30),
                  Math.max(0, Number(price) || 0),
                )
                setOpen(false)
              } finally {
                setBusy(false)
              }
            }}
            className="w-full"
          >
            {busy ? 'Đang lưu...' : 'Xác nhận gia hạn'}
          </AppButton>
        </div>
      </AppPopoverContent>
    </AppPopover>
  )
}

export function SalesView({
  categories,
  items,
  settings,
  onUpdateAssignment,
  onConfirmPayment,
  onCancelUnpaid,
  onAddManualTx,
  onOpenWarranty,
  onShowDelivery,
}: {
  categories: ProductCategory[]
  items: InventoryItem[]
  settings: AppSettings
  onUpdateAssignment: (
    itemId: string,
    assignmentId: string,
    patch: Partial<SlotAssignment>,
  ) => Promise<void>
  onConfirmPayment: (itemId: string, assignmentId: string) => Promise<unknown>
  onCancelUnpaid: (itemId: string, assignmentId: string) => Promise<void>
  onAddManualTx: (input: ManualTxInput) => Promise<unknown>
  onOpenWarranty: (item: InventoryItem, assignment: SlotAssignment) => void
  onShowDelivery: (message: string, title: string, subtitle?: string) => void
}) {
  const [filter, setFilter] = useState<SalesFilter>('active')
  const [search, setSearch] = useState('')

  const catMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories])
  const blurClass = settings.privacyMode ? 'privacy-blur' : ''

  const allSales = useMemo<FlattenedSale[]>(() => {
    const list: FlattenedSale[] = []
    for (const item of items) {
      const cat = catMap.get(item.categoryId)
      for (const assignment of item.assignments) {
        list.push({ item, category: cat, assignment })
      }
    }
    return list.sort((a, b) => b.assignment.soldAt.localeCompare(a.assignment.soldAt))
  }, [items, catMap])

  const counts = useMemo(() => {
    let active = 0
    let unpaid = 0
    let unpaidAmount = 0
    let expiring = 0
    let expired = 0
    let history = 0
    for (const s of allSales) {
      if (s.assignment.status === 'active') {
        active++
        if (isAssignmentUnpaid(s.assignment)) {
          unpaid++
          unpaidAmount += s.assignment.soldPrice
        }
        const st = getExpiryState(s.assignment.customerExpiry, settings.expiryWarningDays)
        if (st === 'soon') expiring++
        if (st === 'expired') expired++
      } else {
        history++
      }
    }
    return { active, unpaid, unpaidAmount, expiring, expired, history }
  }, [allSales, settings.expiryWarningDays])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return allSales.filter(({ item, category, assignment }) => {
      if (filter === 'active' && assignment.status !== 'active') return false
      if (filter === 'unpaid' && !isAssignmentUnpaid(assignment)) return false
      if (filter === 'history' && assignment.status === 'active') return false
      if (filter === 'expiring') {
        if (assignment.status !== 'active') return false
        if (getExpiryState(assignment.customerExpiry, settings.expiryWarningDays) !== 'soon') return false
      }
      if (filter === 'expired') {
        if (assignment.status !== 'active') return false
        if (getExpiryState(assignment.customerExpiry, settings.expiryWarningDays) !== 'expired') return false
      }
      if (!q) return true
      const hay = [
        assignment.customerName,
        assignment.customerContact,
        assignment.note,
        item.email,
        item.keyCode,
        category?.name,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
      return hay.includes(q)
    })
  }, [allSales, filter, search, settings.expiryWarningDays])

  const handleRenew = async (sale: FlattenedSale, days: number, price: number) => {
    const base =
      sale.assignment.customerExpiry && (daysUntil(sale.assignment.customerExpiry) ?? -1) >= 0
        ? sale.assignment.customerExpiry
        : todayDateStr()
    const nextExpiry = addDaysToDate(base, days)

    await onUpdateAssignment(sale.item.id, sale.assignment.id, {
      customerExpiry: nextExpiry,
      soldPrice: sale.assignment.soldPrice + price,
    })

    if (price > 0) {
      await onAddManualTx({
        type: 'income',
        category: 'sale',
        amount: price,
        date: todayDateStr(),
        title: `Gia hạn ${sale.category?.name ?? 'gói'} (+${days} ngày) — ${sale.assignment.customerName}`,
        customerName: sale.assignment.customerName,
        note: getItemPrimaryLabel(sale.item),
      })
    }

    toast.success(`Đã gia hạn đến ${formatDateVN(nextExpiry)}.`)
  }

  const reclaimSlot = async (sale: FlattenedSale) => {
    if (isAssignmentUnpaid(sale.assignment)) {
      await onCancelUnpaid(sale.item.id, sale.assignment.id)
      toast.success('Đã thu hồi — acc trở về Sẵn sàng trong kho.')
      return
    }
    await onUpdateAssignment(sale.item.id, sale.assignment.id, { status: 'expired' })
    toast.success('Đã thu hồi — sản phẩm sẵn sàng bán lại cho khách mới.')
  }

  const handleConfirmPaid = async (sale: FlattenedSale) => {
    await onConfirmPayment(sale.item.id, sale.assignment.id)
    toast.success(`Đã xác nhận thanh toán · +${formatVND(sale.assignment.soldPrice)}`)
  }

  const handleCopyDelivery = (sale: FlattenedSale) => {
    const tpl =
      sale.category?.deliveryTemplate ??
      'Thông tin {{product}}:\n{{email}}{{keyCode}}\nPass: {{password}}\nHạn: {{customerExpiry}}'
    const msg = renderDeliveryMessage(tpl, sale.item, sale.category, sale.assignment)
    onShowDelivery(msg, 'Tin nhắn giao khách', `${sale.assignment.customerName} · ${getItemPrimaryLabel(sale.item)}`)
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-neutral-900 sm:text-[28px] dark:text-white">
          Đơn hàng & Bảo hành
        </h1>
        <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
          Theo dõi hạn sử dụng của từng khách, gia hạn, thu hồi và đổi bảo hành.
        </p>
      </div>

      {/* Flat Filter Strip — uniform 40px height */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <AppInput
          surface="page"
          value={search}
          onValueChange={setSearch}
          placeholder="Tìm khách hàng, Zalo, email, mã key..."
          clearLabel="Xóa"
          start={<Search />}
          className="w-full lg:w-80"
        />

        <AppTabs
          aria-label="Lọc đơn hàng"
          value={filter}
          onValueChange={setFilter}
          size="md"
          mobileGrid
          options={[
            { value: 'active', label: `Đang dùng (${counts.active})` },
            { value: 'unpaid', label: `Chờ TT (${counts.unpaid})` },
            { value: 'expiring', label: `Sắp hết (${counts.expiring})` },
            { value: 'expired', label: `Quá hạn (${counts.expired})` },
            { value: 'history', label: `Lịch sử (${counts.history})` },
          ]}
        />
      </div>

      {counts.unpaid > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-500/25 bg-amber-500/[0.07] px-4 py-2.5 text-xs">
          <div className="flex flex-wrap items-center gap-1.5 text-amber-800 dark:text-amber-300">
            <span className="size-2 rounded-full bg-amber-500" />
            <span>
              Đang có <b>{counts.unpaid}</b> tài khoản khách kiểm tra chưa thanh toán · Chờ thu{' '}
              <strong className={`font-mono ${blurClass}`}>{formatVND(counts.unpaidAmount)}</strong>
            </span>
          </div>
          {filter !== 'unpaid' && (
            <button
              type="button"
              onClick={() => setFilter('unpaid')}
              className="cursor-pointer font-semibold text-amber-700 hover:underline dark:text-amber-300"
            >
              Lọc Chờ TT ({counts.unpaid})
            </button>
          )}
        </div>
      )}

      {/* Flat Sales Table — fits cleanly without horizontal scroll */}
      {filtered.length === 0 ? (
        <div className="border-y border-black/[0.07] py-14 text-center text-sm text-neutral-500 dark:border-white/[0.08]">
          Chưa có đơn hàng nào trong mục này.
        </div>
      ) : (
        <div className="overflow-x-auto border-y border-black/[0.07] lg:overflow-x-visible dark:border-white/[0.08]">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-black/[0.06] text-[11px] font-semibold uppercase tracking-wider text-neutral-500 dark:border-white/[0.08] dark:text-neutral-400">
                <th className="py-3 pr-3">Khách hàng</th>
                <th className="py-3 pr-3">Sản phẩm & Tài khoản</th>
                <th className="py-3 pr-3">Hạn khách</th>
                <th className="py-3 pr-3 text-right">Giá bán</th>
                <th className="py-3 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/[0.06] dark:divide-white/[0.07]">
              {filtered.map((sale) => {
                const { item, category, assignment } = sale
                const expiryState = getExpiryState(assignment.customerExpiry, settings.expiryWarningDays)
                const unpaid = isAssignmentUnpaid(assignment)

                return (
                  <tr
                    key={assignment.id}
                    className="transition-colors hover:bg-[#eceef2] dark:hover:bg-[#141418]"
                  >
                    <td className="min-w-[140px] py-3 pr-3 align-middle">
                      <div className="font-medium text-neutral-900 dark:text-white">
                        {assignment.customerName}
                      </div>
                      <div className="mt-0.5 text-xs text-neutral-500 dark:text-neutral-400">
                        {assignment.customerContact || formatDateTimeVN(assignment.soldAt)}
                      </div>
                    </td>

                    <td className="py-3 pr-3 align-middle">
                      <div className={`max-w-[230px] truncate font-mono text-[13px] font-medium text-neutral-900 dark:text-white ${blurClass}`}>
                        {getItemPrimaryLabel(item)}
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-neutral-500 dark:text-neutral-400">
                        <span>{category?.name ?? 'Sản phẩm'}</span>
                        {unpaid && (
                          <span className="inline-flex items-center rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-700 dark:text-amber-400">
                            Chờ TT · Đang check
                          </span>
                        )}
                        {assignment.status !== 'active' && (
                          <span className="font-medium text-neutral-600 dark:text-neutral-300">
                            ·{' '}
                            {assignment.status === 'replaced'
                              ? 'Đã đổi BH'
                              : assignment.status === 'refunded'
                                ? 'Đã hoàn tiền'
                                : assignment.status === 'cancelled'
                                  ? 'Đã thu hồi (Chưa TT)'
                                  : 'Đã thu hồi'}
                          </span>
                        )}
                      </div>
                    </td>

                    <td className="py-3 pr-3 align-middle whitespace-nowrap text-xs">
                      {assignment.customerExpiry ? (
                        <div>
                          <div className="font-medium text-neutral-900 dark:text-white">
                            {formatDateVN(assignment.customerExpiry)}
                          </div>
                          <div
                            className={`text-[11px] ${
                              expiryState === 'expired'
                                ? 'font-semibold text-rose-500'
                                : expiryState === 'soon'
                                  ? 'font-semibold text-amber-600 dark:text-amber-400'
                                  : 'text-neutral-500 dark:text-neutral-400'
                            }`}
                          >
                            {formatExpiryLabel(assignment.customerExpiry)}
                          </div>
                        </div>
                      ) : (
                        <span className="text-neutral-400">Không giới hạn</span>
                      )}
                    </td>

                    <td className={`py-3 pr-3 text-right align-middle font-mono text-xs font-semibold text-neutral-900 whitespace-nowrap dark:text-white ${blurClass}`}>
                      {formatVND(assignment.soldPrice)}
                    </td>

                    <td className="py-3 text-right align-middle whitespace-nowrap">
                      <div className="inline-flex items-center justify-end gap-2">
                        {assignment.status === 'active' ? (
                          <>
                            {unpaid ? (
                              <AppButton
                                size="md"
                                variant="primary"
                                onClick={() => handleConfirmPaid(sale)}
                                icon={<Check />}
                                iconPosition="start"
                              >
                                Đã TT
                              </AppButton>
                            ) : (
                              <RenewPopover
                                sale={sale}
                                onConfirm={(d, p) => handleRenew(sale, d, p)}
                              />
                            )}
                            <AppMenu>
                              <AppButtonGroup aria-label="Thao tác đơn hàng">
                                <AppButtonGroupItem
                                  onClick={() => handleCopyDelivery(sale)}
                                  className="gap-1.5 px-3"
                                >
                                  <Send />
                                  <span>Giao</span>
                                </AppButtonGroupItem>
                                <AppButtonGroupSeparator />
                                <AppMenuTrigger
                                  render={
                                    <AppButtonGroupItem aria-label="Thêm thao tác">
                                      <MoreHorizontal />
                                    </AppButtonGroupItem>
                                  }
                                />
                              </AppButtonGroup>
                              <AppMenuContent align="end">
                                {unpaid && (
                                  <>
                                    <AppMenuItem onSelect={() => handleConfirmPaid(sale)}>
                                      <AppMenuItemIcon>
                                        <Check />
                                      </AppMenuItemIcon>
                                      <span>Xác nhận Đã thanh toán ({formatVND(assignment.soldPrice)})</span>
                                    </AppMenuItem>
                                    <AppMenuItem onSelect={() => reclaimSlot(sale)}>
                                      <AppMenuItemIcon>
                                        <RotateCcw />
                                      </AppMenuItemIcon>
                                      <span>Thu hồi về kho (Khách không lấy)</span>
                                    </AppMenuItem>
                                    <AppMenuSeparator />
                                  </>
                                )}
                                <AppMenuItem onSelect={() => onOpenWarranty(item, assignment)}>
                                  <AppMenuItemIcon>
                                    <ShieldAlert />
                                  </AppMenuItemIcon>
                                  <span>{unpaid ? 'Báo lỗi / Đổi acc khác' : 'Đổi bảo hành / Hoàn tiền'}</span>
                                </AppMenuItem>
                                {!unpaid && (
                                  <>
                                    <AppMenuSeparator />
                                    <AppMenuItem onSelect={() => reclaimSlot(sale)}>
                                      <AppMenuItemIcon>
                                        <UserMinus />
                                      </AppMenuItemIcon>
                                      <span>Thu hồi / Hết hạn</span>
                                    </AppMenuItem>
                                  </>
                                )}
                              </AppMenuContent>
                            </AppMenu>
                          </>
                        ) : (
                          <AppButton
                            size="md"
                            onClick={() => handleCopyDelivery(sale)}
                            icon={<Send />}
                            iconPosition="start"
                          >
                            Copy giao
                          </AppButton>
                        )}
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
