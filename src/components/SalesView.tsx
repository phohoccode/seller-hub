import {
  BellRing,
  CalendarPlus,
  Check,
  CheckCircle2,
  ClipboardList,
  Copy,
  Edit3,
  Eye,
  MoreHorizontal,
  Plus,
  RotateCcw,
  Search,
  Send,
  ShieldAlert,
  UserMinus,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { LiveTotpRow } from '@/components/LiveTotpRow'
import { EditOrderModal, type EditOrderTarget } from '@/components/modals/EditOrderModal'
import {
  AppButton,
  AppButtonGroup,
  AppButtonGroupItem,
  AppButtonGroupSeparator,
  AppDialog,
  AppDialogBody,
  AppDialogClose,
  AppDialogContent,
  AppDialogDescription,
  AppDialogFooter,
  AppDialogHeader,
  AppDialogTitle,
  AppInput,
  AppMenu,
  AppMenuContent,
  AppMenuItem,
  AppMenuItemIcon,
  AppMenuSeparator,
  AppMenuTrigger,
  AppPagination,
  AppPopover,
  AppPopoverContent,
  AppPopoverTitle,
  AppPopoverTrigger,
  AppSelect,
  PendingConfirmAlert,
  toast,
  usePagination,
  type ConfirmPrompt,
} from '@/components/ui'
import type { ManualTxInput } from '@/hooks/useSellerStore'
import type {
  AppSettings,
  InventoryItem,
  ProductCategory,
  ServiceOrder,
  SlotAssignment,
} from '@/types/seller'
import { getItemFieldEntries } from '@/utils/accountFormats'
import {
  addDaysToDate,
  daysUntil,
  formatDateVN,
  formatExpiryLabel,
  formatVND,
  getAssignmentSaleDate,
  getExpiryState,
  getItemPrimaryLabel,
  getItemSearchText,
  isAssignmentUnpaid,
  renderDeliveryMessage,
  renderRenewalReminderMessage,
  renderServiceOrderMessage,
  renderSupplierOrderMessage,
  todayDateStr,
} from '@/utils/format'

type SalesFilter = 'active' | 'pending_slot' | 'unpaid' | 'expiry_alert' | 'history'
type SalesSort = 'newest' | 'expiry_asc'

interface InventorySaleRow {
  rowKind: 'inventory'
  id: string
  soldAt: string
  item: InventoryItem
  category: ProductCategory | undefined
  assignment: SlotAssignment
}

interface ServiceSaleRow {
  rowKind: 'service'
  id: string
  soldAt: string
  order: ServiceOrder
  category: ProductCategory | undefined
}

type UnifiedSaleRow = InventorySaleRow | ServiceSaleRow

function RenewPopover({
  customerName,
  defaultDays,
  defaultPrice,
  onConfirm,
}: {
  customerName: string
  defaultDays: number
  defaultPrice: number
  onConfirm: (days: number, price: number) => Promise<void>
}) {
  const [open, setOpen] = useState(false)
  const [days, setDays] = useState(String(defaultDays))
  const [price, setPrice] = useState(String(defaultPrice))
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
        <AppPopoverTitle>Gia hạn cho {customerName}</AppPopoverTitle>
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
  serviceOrders,
  settings,
  onOpenNewServiceOrder,
  onUpdateAssignment,
  onConfirmPayment,
  onCancelUnpaid,
  onCompleteServiceOrder,
  onConfirmServicePayment,
  onCancelServiceOrder,
  onRefundServiceOrder,
  onUpdateServiceOrder,
  onAddManualTx,
  onOpenWarranty,
  onShowDelivery,
}: {
  categories: ProductCategory[]
  items: InventoryItem[]
  serviceOrders: ServiceOrder[]
  settings: AppSettings
  onOpenNewServiceOrder: () => void
  onUpdateAssignment: (
    itemId: string,
    assignmentId: string,
    patch: Partial<SlotAssignment>,
  ) => Promise<void>
  onConfirmPayment: (itemId: string, assignmentId: string) => Promise<unknown>
  onCancelUnpaid: (itemId: string, assignmentId: string) => Promise<void>
  onCompleteServiceOrder: (orderId: string) => Promise<void>
  onConfirmServicePayment: (orderId: string) => Promise<unknown>
  onCancelServiceOrder: (orderId: string, revertThirdPartyExpense?: boolean) => Promise<void>
  onRefundServiceOrder: (orderId: string, refundAmount: number, reason?: string) => Promise<void>
  onUpdateServiceOrder: (orderId: string, patch: Partial<ServiceOrder>) => Promise<void>
  onAddManualTx: (input: ManualTxInput) => Promise<unknown>
  onOpenWarranty: (item: InventoryItem, assignment: SlotAssignment) => void
  onShowDelivery: (message: string, title: string, subtitle?: string) => void
}) {
  const [filter, setFilter] = useState<SalesFilter>('active')
  const [categoryFilter, setCategoryFilter] = useState<string>('all')
  const [sortBy, setSortBy] = useState<SalesSort>('newest')
  const [search, setSearch] = useState('')
  const [copiedKey, setCopiedKey] = useState<string | null>(null)
  const [refundTarget, setRefundTarget] = useState<ServiceOrder | null>(null)
  const [refundAmount, setRefundAmount] = useState('0')
  const [refundReason, setRefundReason] = useState('')
  const [refundBusy, setRefundBusy] = useState(false)
  const [editTarget, setEditTarget] = useState<EditOrderTarget | null>(null)
  const [inspectTarget, setInspectTarget] = useState<InventorySaleRow | null>(null)
  const [pendingConfirm, setPendingConfirm] = useState<ConfirmPrompt | null>(null)

  const catMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories])
  const blurClass = settings.privacyMode ? 'privacy-blur' : ''

  const allSales = useMemo<UnifiedSaleRow[]>(() => {
    const list: UnifiedSaleRow[] = []
    for (const item of items) {
      const cat = catMap.get(item.categoryId)
      for (const assignment of item.assignments) {
        list.push({
          rowKind: 'inventory',
          id: assignment.id,
          soldAt: assignment.soldAt,
          item,
          category: cat,
          assignment,
        })
      }
    }
    for (const order of serviceOrders) {
      list.push({
        rowKind: 'service',
        id: order.id,
        soldAt: order.soldAt,
        order,
        category: catMap.get(order.categoryId),
      })
    }
    return list.sort((a, b) => b.soldAt.localeCompare(a.soldAt))
  }, [items, serviceOrders, catMap])

  const counts = useMemo(() => {
    let active = 0
    let pendingSlot = 0
    let unpaid = 0
    let unpaidAmount = 0
    let expiryAlert = 0
    let history = 0

    for (const row of allSales) {
      if (row.rowKind === 'inventory') {
        if (row.assignment.status === 'active') {
          active++
          if (isAssignmentUnpaid(row.assignment)) {
            unpaid++
            unpaidAmount += row.assignment.soldPrice
          }
          const st = getExpiryState(row.assignment.customerExpiry, settings.expiryWarningDays)
          if (st === 'soon' || st === 'expired') expiryAlert++
        } else {
          history++
        }
      } else {
        const isLive = row.order.status === 'pending_slot' || row.order.status === 'completed'
        if (isLive) {
          active++
          if (row.order.status === 'pending_slot') pendingSlot++
          if (row.order.paymentStatus === 'unpaid') {
            unpaid++
            unpaidAmount += row.order.soldPrice
          }
          const st = getExpiryState(row.order.customerExpiry, settings.expiryWarningDays)
          if (st === 'soon' || st === 'expired') expiryAlert++
        } else {
          history++
        }
      }
    }
    return { active, pendingSlot, unpaid, unpaidAmount, expiryAlert, history }
  }, [allSales, settings.expiryWarningDays])

  const categoryOptions = useMemo(() => {
    const usedIds = new Set<string>()
    for (const row of allSales) {
      const cid = row.rowKind === 'inventory' ? row.item.categoryId : row.order.categoryId
      if (cid) usedIds.add(cid)
    }
    return [
      { value: 'all', label: 'Tất cả sản phẩm' },
      ...categories
        .filter((c) => usedIds.has(c.id))
        .map((c) => ({ value: c.id, label: c.name })),
    ]
  }, [allSales, categories])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    const rows = allSales.filter((row) => {
      if (categoryFilter !== 'all') {
        const cid = row.rowKind === 'inventory' ? row.item.categoryId : row.order.categoryId
        if (cid !== categoryFilter) return false
      }

      if (row.rowKind === 'inventory') {
        const { item, category, assignment } = row
        if (filter === 'pending_slot') return false
        if (filter === 'active' && assignment.status !== 'active') return false
        if (filter === 'unpaid' && !isAssignmentUnpaid(assignment)) return false
        if (filter === 'history' && assignment.status === 'active') return false
        if (filter === 'expiry_alert') {
          if (assignment.status !== 'active') return false
          const st = getExpiryState(assignment.customerExpiry, settings.expiryWarningDays)
          if (st !== 'soon' && st !== 'expired') return false
        }
        if (!q) return true
        const hay = [
          assignment.customerName,
          assignment.customerContact,
          assignment.note,
          getItemSearchText(item, category),
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase()
        return hay.includes(q)
      }

      const { order, category } = row
      const isLive = order.status === 'pending_slot' || order.status === 'completed'
      if (filter === 'active' && !isLive) return false
      if (filter === 'pending_slot' && order.status !== 'pending_slot') return false
      if (filter === 'unpaid' && (!isLive || order.paymentStatus !== 'unpaid')) return false
      if (filter === 'history' && isLive) return false
      if (filter === 'expiry_alert') {
        if (!isLive) return false
        const st = getExpiryState(order.customerExpiry, settings.expiryWarningDays)
        if (st !== 'soon' && st !== 'expired') return false
      }
      if (!q) return true
      const hay = [
        order.customerName,
        order.customerContact,
        order.customerEmail,
        order.supplierName,
        order.note,
        category?.name,
        ...(order.customFields ? Object.values(order.customFields) : []),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
      return hay.includes(q)
    })

    if (sortBy === 'expiry_asc') {
      return [...rows].sort((a, b) => {
        const expA =
          a.rowKind === 'inventory'
            ? a.assignment.customerExpiry || '9999-12-31'
            : a.order.customerExpiry || '9999-12-31'
        const expB =
          b.rowKind === 'inventory'
            ? b.assignment.customerExpiry || '9999-12-31'
            : b.order.customerExpiry || '9999-12-31'
        if (expA !== expB) return expA.localeCompare(expB)
        return b.soldAt.localeCompare(a.soldAt)
      })
    }

    return rows
  }, [allSales, categoryFilter, filter, search, sortBy, settings.expiryWarningDays])

  const pagination = usePagination(
    filtered,
    `${filter}|${categoryFilter}|${sortBy}|${search}`,
  )
  const pagedSales = pagination.pagedItems

  const copyQuickText = async (key: string, value: string, msg: string) => {
    try {
      await navigator.clipboard.writeText(value)
      setCopiedKey(key)
      toast.success(msg)
      setTimeout(() => setCopiedKey(null), 1600)
    } catch {
      toast.error('Không thể tự động sao chép.')
    }
  }

  const handleRenewInventory = async (sale: InventorySaleRow, days: number, price: number) => {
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
        note: getItemPrimaryLabel(sale.item, sale.category),
      })
    }

    toast.success(`Đã gia hạn đến ${formatDateVN(nextExpiry)}.`)
  }

  const handleRenewService = async (row: ServiceSaleRow, days: number, price: number) => {
    const base =
      row.order.customerExpiry && (daysUntil(row.order.customerExpiry) ?? -1) >= 0
        ? row.order.customerExpiry
        : todayDateStr()
    const nextExpiry = addDaysToDate(base, days)

    await onUpdateServiceOrder(row.order.id, {
      customerExpiry: nextExpiry,
      soldPrice: row.order.soldPrice + price,
    })

    if (price > 0) {
      await onAddManualTx({
        type: 'income',
        category: 'sale',
        amount: price,
        date: todayDateStr(),
        title: `Gia hạn Add Slot ${row.category?.name ?? ''} (+${days} ngày) — ${row.order.customerName}`,
        customerName: row.order.customerName,
        note: row.order.customerEmail,
      })
    }

    toast.success(`Đã gia hạn đến ${formatDateVN(nextExpiry)}.`)
  }

  const reclaimSlot = (sale: InventorySaleRow) => {
    const unpaid = isAssignmentUnpaid(sale.assignment)
    setPendingConfirm({
      title: unpaid ? 'Thu hồi về kho?' : 'Thu hồi / Kết thúc đơn này?',
      description: unpaid ? (
        <>
          Hủy đơn chờ thanh toán của <b>{sale.assignment.customerName}</b>?{' '}
          {sale.item.status === 'faulty'
            ? 'Tài khoản vẫn giữ nguyên trạng thái Bị lỗi.'
            : 'Tài khoản sẽ trở về trạng thái Sẵn sàng trong kho.'}
        </>
      ) : (
        <>
          Đánh dấu đơn của <b>{sale.assignment.customerName}</b> đã kết thúc / hết hạn và thu hồi
          slot về kho để bán lại cho khách mới?
        </>
      ),
      confirmLabel: unpaid ? 'Thu hồi về kho' : 'Thu hồi đơn',
      confirmVariant: 'destructive',
      onConfirm: async () => {
        if (unpaid) {
          await onCancelUnpaid(sale.item.id, sale.assignment.id)
          toast.success(
            sale.item.status === 'faulty'
              ? 'Đã thu hồi đơn (tài khoản giữ trạng thái Bị lỗi).'
              : 'Đã thu hồi — tài khoản trở về Sẵn sàng trong kho.',
          )
          return
        }
        await onUpdateAssignment(sale.item.id, sale.assignment.id, { status: 'expired' })
        toast.success(
          sale.item.status === 'faulty'
            ? 'Đã thu hồi đơn (tài khoản giữ trạng thái Bị lỗi).'
            : 'Đã thu hồi — sản phẩm sẵn sàng bán lại cho khách mới.',
        )
      },
    })
  }

  const handleConfirmPaid = (sale: InventorySaleRow) => {
    setPendingConfirm({
      title: 'Xác nhận đã thu tiền?',
      description: (
        <>
          Xác nhận đã thu{' '}
          <span className="font-mono font-semibold text-neutral-900 dark:text-white">
            {formatVND(sale.assignment.soldPrice)}
          </span>{' '}
          từ khách <b>{sale.assignment.customerName}</b> và ghi vào Doanh thu hôm nay?
        </>
      ),
      confirmLabel: `Thu ${formatVND(sale.assignment.soldPrice)}`,
      confirmVariant: 'solid',
      onConfirm: async () => {
        await onConfirmPayment(sale.item.id, sale.assignment.id)
        toast.success(`Đã xác nhận thanh toán · +${formatVND(sale.assignment.soldPrice)}`)
      },
    })
  }

  const requestCompleteServiceOrder = (order: ServiceOrder) => {
    setPendingConfirm({
      title: 'Xác nhận đã lên slot xong?',
      description: (
        <>
          Xác nhận bên thứ 3 đã lên slot thành công cho email{' '}
          <span className="font-mono font-semibold text-neutral-900 dark:text-white">
            {order.customerEmail}
          </span>{' '}
          (khách <b>{order.customerName}</b>)?
        </>
      ),
      confirmLabel: 'Đã lên slot',
      confirmVariant: 'solid',
      onConfirm: async () => {
        await onCompleteServiceOrder(order.id)
        toast.success('Đã xác nhận lên slot xong.')
      },
    })
  }

  const requestConfirmServicePayment = (order: ServiceOrder) => {
    setPendingConfirm({
      title: 'Xác nhận đã thu tiền đơn Add Slot?',
      description: (
        <>
          Xác nhận đã thu{' '}
          <span className="font-mono font-semibold text-neutral-900 dark:text-white">
            {formatVND(order.soldPrice)}
          </span>{' '}
          từ khách <b>{order.customerName}</b> (<span className="font-mono">{order.customerEmail}</span>)
          và ghi vào Doanh thu hôm nay?
        </>
      ),
      confirmLabel: `Thu ${formatVND(order.soldPrice)}`,
      confirmVariant: 'solid',
      onConfirm: async () => {
        await onConfirmServicePayment(order.id)
        toast.success(`Đã thu ${formatVND(order.soldPrice)}.`)
      },
    })
  }

  const requestCancelServiceOrder = (order: ServiceOrder) => {
    setPendingConfirm({
      title: 'Hủy đơn Add Slot?',
      description: (
        <>
          Hủy đơn Add Slot của <b>{order.customerName}</b> (
          <span className="font-mono">{order.customerEmail}</span>)
          {order.thirdPartyCost > 0
            ? ` và xóa luôn phiếu chi bên thứ 3 (${formatVND(order.thirdPartyCost)}) trong Sổ Thu & Chi?`
            : '?'}
        </>
      ),
      confirmLabel: 'Hủy đơn',
      confirmVariant: 'destructive',
      onConfirm: async () => {
        await onCancelServiceOrder(order.id, true)
        toast.success('Đã hủy đơn Add Slot.')
      },
    })
  }

  const handleCopyDelivery = (sale: InventorySaleRow) => {
    const tpl =
      sale.category?.deliveryTemplate ??
      'Thông tin {{product}}:\n{{email}}{{keyCode}}\nPass: {{password}}\nHạn: {{customerExpiry}}'
    const msg = renderDeliveryMessage(tpl, sale.item, sale.category, sale.assignment)
    onShowDelivery(msg, 'Tin nhắn giao khách', `${sale.assignment.customerName} · ${getItemPrimaryLabel(sale.item, sale.category)}`)
  }

  const handleCopyServiceDelivery = (row: ServiceSaleRow) => {
    const tpl =
      row.category?.deliveryTemplate ??
      '✅ Đã lên slot {{product}} cho {{customerName}}:\n• Email đã nâng cấp: {{email}}\n• Bảo hành đến: {{customerExpiry}}'
    const msg = renderServiceOrderMessage(tpl, row.order, row.category)
    onShowDelivery(msg, 'Tin nhắn báo khách', `${row.order.customerName} · ${row.order.customerEmail}`)
  }

  const openRefundModal = (order: ServiceOrder) => {
    setRefundTarget(order)
    setRefundAmount(String(order.soldPrice))
    setRefundReason('Bên thứ 3 không lên được slot')
  }

  const renderServiceMenuContent = (
    row: ServiceSaleRow,
    unpaid: boolean,
    expiryState: ReturnType<typeof getExpiryState>,
  ) => {
    const { order, category } = row
    const showReminder = expiryState === 'soon' || expiryState === 'expired'
    return (
      <AppMenuContent align="end">
        <AppMenuItem onSelect={() => handleCopyServiceDelivery(row)}>
          <AppMenuItemIcon>
            <Send />
          </AppMenuItemIcon>
          <span>Copy tin báo khách</span>
        </AppMenuItem>
        <AppMenuItem
          onSelect={() =>
            void copyQuickText(
              `${order.id}-supplier-msg`,
              renderSupplierOrderMessage(order, category),
              'Đã copy tin đặt hàng gửi bên thứ 3.',
            )
          }
        >
          <AppMenuItemIcon>
            <ClipboardList />
          </AppMenuItemIcon>
          <span>Copy tin gửi bên thứ 3</span>
        </AppMenuItem>
        {showReminder && (
          <AppMenuItem
            onSelect={() =>
              void copyQuickText(
                `${order.id}-renew-msg`,
                renderRenewalReminderMessage({
                  customerName: order.customerName,
                  productName: category?.name,
                  targetLabel: order.customerEmail,
                  expiry: order.customerExpiry,
                  isExpired: expiryState === 'expired',
                }),
                `Đã copy tin nhắc gia hạn cho ${order.customerName}.`,
              )
            }
          >
            <AppMenuItemIcon>
              <BellRing />
            </AppMenuItemIcon>
            <span>Copy tin nhắc gia hạn</span>
          </AppMenuItem>
        )}
        {unpaid && order.status === 'pending_slot' && (
          <AppMenuItem onSelect={() => requestConfirmServicePayment(order)}>
            <AppMenuItemIcon>
              <Check />
            </AppMenuItemIcon>
            <span>Xác nhận đã thu ({formatVND(order.soldPrice)})</span>
          </AppMenuItem>
        )}
        <AppMenuItem onSelect={() => setEditTarget({ rowKind: 'service', order, category })}>
          <AppMenuItemIcon>
            <Edit3 />
          </AppMenuItemIcon>
          <span>Chỉnh sửa thông tin đơn</span>
        </AppMenuItem>
        <AppMenuSeparator />
        {order.paymentStatus === 'paid' && (
          <AppMenuItem onSelect={() => openRefundModal(order)}>
            <AppMenuItemIcon>
              <ShieldAlert />
            </AppMenuItemIcon>
            <span>Hoàn tiền (Bên thứ 3 lỗi)</span>
          </AppMenuItem>
        )}
        <AppMenuItem destructive onSelect={() => requestCancelServiceOrder(order)}>
          <AppMenuItemIcon>
            <RotateCcw />
          </AppMenuItemIcon>
          <span>Hủy đơn</span>
        </AppMenuItem>
      </AppMenuContent>
    )
  }

  const renderInventoryMenuContent = (
    row: InventorySaleRow,
    unpaid: boolean,
    expiryState: ReturnType<typeof getExpiryState>,
  ) => {
    const { item, category, assignment } = row
    const showReminder = expiryState === 'soon' || expiryState === 'expired'
    return (
      <AppMenuContent align="end">
        {unpaid && (
          <>
            <AppMenuItem onSelect={() => reclaimSlot(row)}>
              <AppMenuItemIcon>
                <RotateCcw />
              </AppMenuItemIcon>
              <span>Thu hồi về kho (Khách không lấy)</span>
            </AppMenuItem>
            <AppMenuSeparator />
          </>
        )}
        <AppMenuItem onSelect={() => setInspectTarget(row)}>
          <AppMenuItemIcon>
            <Eye />
          </AppMenuItemIcon>
          <span>Xem tài khoản / Mã 2FA</span>
        </AppMenuItem>
        {showReminder && (
          <AppMenuItem
            onSelect={() =>
              void copyQuickText(
                `${assignment.id}-renew-msg`,
                renderRenewalReminderMessage({
                  customerName: assignment.customerName,
                  productName: category?.name,
                  targetLabel: getItemPrimaryLabel(item, category),
                  expiry: assignment.customerExpiry,
                  isExpired: expiryState === 'expired',
                }),
                `Đã copy tin nhắc gia hạn cho ${assignment.customerName}.`,
              )
            }
          >
            <AppMenuItemIcon>
              <BellRing />
            </AppMenuItemIcon>
            <span>Copy tin nhắc gia hạn</span>
          </AppMenuItem>
        )}
        <AppMenuItem
          onSelect={() => setEditTarget({ rowKind: 'inventory', item, category, assignment })}
        >
          <AppMenuItemIcon>
            <Edit3 />
          </AppMenuItemIcon>
          <span>Chỉnh sửa thông tin đơn</span>
        </AppMenuItem>
        <AppMenuItem onSelect={() => onOpenWarranty(item, assignment)}>
          <AppMenuItemIcon>
            <ShieldAlert />
          </AppMenuItemIcon>
          <span>{unpaid ? 'Báo lỗi / Đổi tài khoản khác' : 'Đổi bảo hành / Hoàn tiền'}</span>
        </AppMenuItem>
        {!unpaid && (
          <>
            <AppMenuSeparator />
            <AppMenuItem onSelect={() => reclaimSlot(row)}>
              <AppMenuItemIcon>
                <UserMinus />
              </AppMenuItemIcon>
              <span>Thu hồi / Hết hạn</span>
            </AppMenuItem>
          </>
        )}
      </AppMenuContent>
    )
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-neutral-900 sm:text-[28px] dark:text-white">
            Đơn hàng & Bảo hành
          </h1>
          <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
            {counts.active} đang dùng
            {counts.pendingSlot > 0 ? (
              <span className="font-medium text-sky-600 dark:text-sky-400">
                {' '}
                · {counts.pendingSlot} chờ lên slot
              </span>
            ) : null}
            {counts.unpaid > 0 ? (
              <span className="font-medium text-amber-600 dark:text-amber-400">
                {' '}
                · {counts.unpaid} chờ thanh toán (
                <span className={`font-mono ${blurClass}`}>{formatVND(counts.unpaidAmount)}</span>)
              </span>
            ) : null}
          </p>
        </div>

        <AppButton
          size="responsive"
          variant="primary"
          onClick={onOpenNewServiceOrder}
          icon={<Plus />}
          iconPosition="start"
        >
          Tạo đơn Add Slot
        </AppButton>
      </div>

      {/* Flat Filter Strip — uniform 40px height */}
      <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
        <AppInput
          surface="page"
          value={search}
          onValueChange={setSearch}
          placeholder="Tìm khách hàng, Zalo, email, bên thứ 3..."
          clearLabel="Xóa"
          start={<Search />}
          className="w-full lg:max-w-sm"
        />

        <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
          <div className="col-span-2 sm:w-52">
            <AppSelect
              surface="page"
              value={filter}
              onValueChange={(v) => v && setFilter(v as SalesFilter)}
              options={[
                { value: 'active', label: `Đang dùng (${counts.active})` },
                { value: 'pending_slot', label: `Chờ lên slot (${counts.pendingSlot})` },
                { value: 'unpaid', label: `Chờ thanh toán (${counts.unpaid})` },
                { value: 'expiry_alert', label: `Sắp / Quá hạn (${counts.expiryAlert})` },
                { value: 'history', label: `Lịch sử (${counts.history})` },
              ]}
            />
          </div>
          <div className="min-w-0 w-full sm:w-44">
            <AppSelect
              surface="page"
              value={categoryFilter}
              onValueChange={(v) => v && setCategoryFilter(v)}
              options={categoryOptions}
            />
          </div>
          <div className="min-w-0 w-full sm:w-40">
            <AppSelect
              surface="page"
              value={sortBy}
              onValueChange={(v) => v && setSortBy(v as SalesSort)}
              options={[
                { value: 'newest', label: 'Mới bán nhất' },
                { value: 'expiry_asc', label: 'Hạn gần nhất' },
              ]}
            />
          </div>
        </div>
      </div>

      {/* Mobile Stacked Cards + Desktop Flat Table */}
      {filtered.length === 0 ? (
        <div className="border-y border-black/[0.07] py-14 text-center text-sm text-neutral-500 dark:border-white/[0.08]">
          Chưa có đơn hàng nào trong mục này.
        </div>
      ) : (
        <>
          {/* Mobile Cards (< md) */}
          <div className="flex flex-col gap-2.5 md:hidden">
            {pagedSales.map((row) => {
              if (row.rowKind === 'service') {
                const { order, category } = row
                const expiryState = getExpiryState(order.customerExpiry, settings.expiryWarningDays)
                const unpaid = order.paymentStatus === 'unpaid'
                const isLive = order.status === 'pending_slot' || order.status === 'completed'

                return (
                  <div
                    key={order.id}
                    className="flex flex-col gap-2.5 rounded-2xl border border-black/[0.08] bg-white p-3.5 dark:border-white/[0.1] dark:bg-[#141417]"
                  >
                    {/* Header: Customer + Sold Price */}
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="truncate text-sm font-semibold text-neutral-900 dark:text-white">
                          {order.customerName}
                        </div>
                        <div className="text-xs text-neutral-500 dark:text-neutral-400">
                          {order.customerContact
                            ? `${order.customerContact} · ${formatDateVN(order.saleDate)}`
                            : `Bán: ${formatDateVN(order.saleDate)}`}
                        </div>
                      </div>
                      <span className={`shrink-0 font-mono text-sm font-semibold text-neutral-900 dark:text-white ${blurClass}`}>
                        {formatVND(order.soldPrice)}
                      </span>
                    </div>

                    {/* Email + Copy */}
                    <div className="flex items-center gap-1.5 rounded-xl bg-black/[0.03] px-2.5 py-1.5 dark:bg-white/[0.04]">
                      <span className={`min-w-0 flex-1 truncate font-mono text-[13px] font-medium text-neutral-900 dark:text-white ${blurClass}`}>
                        {order.customerEmail}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          copyQuickText(
                            `${order.id}-m-email`,
                            order.customerEmail,
                            'Đã copy email khách để gửi bên thứ 3.',
                          )
                        }
                        title="Copy nhanh email khách gửi bên thứ 3"
                        className="shrink-0 cursor-pointer rounded p-1 text-neutral-400 transition hover:text-[#007aff]"
                      >
                        {copiedKey === `${order.id}-m-email` ? (
                          <Check className="size-3.5 text-emerald-500" />
                        ) : (
                          <Copy className="size-3.5" />
                        )}
                      </button>
                    </div>

                    {/* Badges + Meta + Expiry */}
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex flex-wrap items-center gap-1.5 text-neutral-500 dark:text-neutral-400">
                        <span className="font-medium text-neutral-700 dark:text-neutral-300">
                          {category?.name ?? 'Add Slot'}
                        </span>
                        {order.status === 'pending_slot' && (
                          <span className="inline-flex items-center rounded-full bg-sky-500/15 px-2 py-0.5 text-[10px] font-semibold text-sky-600 dark:text-sky-400">
                            Chờ lên slot
                          </span>
                        )}
                        {order.status === 'completed' && (
                          <span className="inline-flex items-center rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
                            Đã lên slot
                          </span>
                        )}
                        {order.status === 'cancelled' && (
                          <span className="font-medium text-neutral-500">· Đã hủy</span>
                        )}
                        {order.status === 'refunded' && (
                          <span className="font-medium text-rose-500">· Đã hoàn tiền</span>
                        )}
                        {unpaid && isLive && (
                          <span className="inline-flex items-center rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-700 dark:text-amber-400">
                            Chờ thanh toán
                          </span>
                        )}
                        {order.supplierName && <span>· {order.supplierName}</span>}
                        {order.thirdPartyCost > 0 && (
                          <span className={blurClass}>· Chi {formatVND(order.thirdPartyCost)}</span>
                        )}
                      </div>

                      {order.customerExpiry && (
                        <span
                          className={`text-[11px] ${
                            expiryState === 'expired'
                              ? 'font-semibold text-rose-500'
                              : expiryState === 'soon'
                                ? 'font-semibold text-amber-600 dark:text-amber-400'
                                : 'text-neutral-500 dark:text-neutral-400'
                          }`}
                        >
                          {formatExpiryLabel(order.customerExpiry)}
                        </span>
                      )}
                    </div>

                    {order.note && (
                      <div className="truncate text-xs text-neutral-500 dark:text-neutral-400">
                        Ghi chú: {order.note}
                      </div>
                    )}

                    {/* Actions */}
                    <div className="flex flex-wrap items-center justify-end gap-2 border-t border-black/[0.06] pt-2.5 dark:border-white/[0.08]">
                      {isLive ? (
                        <>
                          {order.status === 'pending_slot' ? (
                            <AppButton
                              size="sm"
                              variant="primary"
                              onClick={() => requestCompleteServiceOrder(order)}
                              icon={<CheckCircle2 />}
                              iconPosition="start"
                            >
                              Đã lên slot
                            </AppButton>
                          ) : unpaid ? (
                            <AppButton
                              size="sm"
                              variant="primary"
                              onClick={() => requestConfirmServicePayment(order)}
                              icon={<Check />}
                              iconPosition="start"
                            >
                              Đã thu tiền
                            </AppButton>
                          ) : (
                            <RenewPopover
                              customerName={order.customerName}
                              defaultDays={category?.defaultWarrantyDays ?? 30}
                              defaultPrice={category?.defaultPrice ?? order.soldPrice}
                              onConfirm={(d, p) => handleRenewService(row, d, p)}
                            />
                          )}

                          <AppMenu>
                            <AppButtonGroup aria-label="Thao tác đơn Add Slot">
                              <AppButtonGroupItem
                                onClick={() =>
                                  copyQuickText(
                                    `${order.id}-m-email-btn`,
                                    order.customerEmail,
                                    'Đã copy email khách gửi bên thứ 3.',
                                  )
                                }
                                className="gap-1.5 px-3"
                              >
                                <Copy />
                                <span>Copy mail</span>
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
                            {renderServiceMenuContent(row, unpaid, expiryState)}
                          </AppMenu>
                        </>
                      ) : (
                        <AppButton
                          size="sm"
                          onClick={() => handleCopyServiceDelivery(row)}
                          icon={<Send />}
                          iconPosition="start"
                        >
                          Sao chép tin giao
                        </AppButton>
                      )}
                    </div>
                  </div>
                )
              }

              const { item, category, assignment } = row
              const expiryState = getExpiryState(assignment.customerExpiry, settings.expiryWarningDays)
              const unpaid = isAssignmentUnpaid(assignment)

              return (
                <div
                  key={assignment.id}
                  className="flex flex-col gap-2.5 rounded-2xl border border-black/[0.08] bg-white p-3.5 dark:border-white/[0.1] dark:bg-[#141417]"
                >
                  {/* Header: Customer + Price */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="truncate text-sm font-semibold text-neutral-900 dark:text-white">
                        {assignment.customerName}
                      </div>
                      <div className="text-xs text-neutral-500 dark:text-neutral-400">
                        {assignment.customerContact
                          ? `${assignment.customerContact} · Xuất ${formatDateVN(getAssignmentSaleDate(assignment))}`
                          : `Xuất: ${formatDateVN(getAssignmentSaleDate(assignment))}`}
                      </div>
                    </div>
                    <span className={`shrink-0 font-mono text-sm font-semibold text-neutral-900 dark:text-white ${blurClass}`}>
                      {formatVND(assignment.soldPrice)}
                    </span>
                  </div>

                  {/* Product + Primary Label */}
                  <div className="min-w-0">
                    <div className={`truncate font-mono text-[13px] font-medium text-neutral-900 dark:text-white ${blurClass}`}>
                      {getItemPrimaryLabel(item, category)}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex flex-wrap items-center gap-1.5 text-neutral-500 dark:text-neutral-400">
                        <span>{category?.name ?? 'Sản phẩm'}</span>
                        {item.status === 'faulty' && (
                          <span className="inline-flex items-center rounded-full bg-rose-500/15 px-2 py-0.5 text-[10px] font-semibold text-rose-600 dark:text-rose-400">
                            Bị lỗi / Hỏng
                          </span>
                        )}
                        {unpaid && (
                          <span className="inline-flex items-center rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-700 dark:text-amber-400">
                            Chờ thanh toán
                          </span>
                        )}
                        {assignment.status !== 'active' && (
                          <span className="font-medium text-neutral-600 dark:text-neutral-300">
                            ·{' '}
                            {assignment.status === 'replaced'
                              ? 'Đã đổi bảo hành'
                              : assignment.status === 'refunded'
                                ? 'Đã hoàn tiền'
                                : assignment.status === 'cancelled'
                                  ? 'Đã thu hồi (Khách chưa trả)'
                                  : 'Đã thu hồi'}
                          </span>
                        )}
                      </div>

                      {assignment.customerExpiry && (
                        <span
                          className={`text-[11px] ${
                            expiryState === 'expired'
                              ? 'font-semibold text-rose-500'
                              : expiryState === 'soon'
                                ? 'font-semibold text-amber-600 dark:text-amber-400'
                                : 'text-neutral-500 dark:text-neutral-400'
                          }`}
                        >
                          {formatExpiryLabel(assignment.customerExpiry)}
                        </span>
                      )}
                    </div>
                    {assignment.note && (
                      <div className="mt-1 truncate text-xs text-neutral-500 dark:text-neutral-400">
                        Ghi chú: {assignment.note}
                      </div>
                    )}
                  </div>

                  {/* Actions */}
                  <div className="flex flex-wrap items-center justify-end gap-2 border-t border-black/[0.06] pt-2.5 dark:border-white/[0.08]">
                    {assignment.status === 'active' ? (
                      <>
                        {unpaid ? (
                          <AppButton
                            size="sm"
                            variant="primary"
                            onClick={() => handleConfirmPaid(row)}
                            icon={<Check />}
                            iconPosition="start"
                          >
                            Đã thu tiền
                          </AppButton>
                        ) : (
                          <RenewPopover
                            customerName={assignment.customerName}
                            defaultDays={category?.defaultWarrantyDays ?? 30}
                            defaultPrice={category?.defaultPrice ?? assignment.soldPrice}
                            onConfirm={(d, p) => handleRenewInventory(row, d, p)}
                          />
                        )}
                        <AppMenu>
                          <AppButtonGroup aria-label="Thao tác đơn hàng">
                            <AppButtonGroupItem
                              onClick={() => handleCopyDelivery(row)}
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
                          {renderInventoryMenuContent(row, unpaid, expiryState)}
                        </AppMenu>
                      </>
                    ) : (
                      <AppButton
                        size="sm"
                        onClick={() => handleCopyDelivery(row)}
                        icon={<Send />}
                        iconPosition="start"
                      >
                        Sao chép tin giao
                      </AppButton>
                    )}
                  </div>
                </div>
              )
            })}
          </div>

          {/* Desktop Table (>= md) */}
          <div className="hidden overflow-x-auto border-y border-black/[0.07] md:block dark:border-white/[0.08]">
          <table className="w-full min-w-[680px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-black/[0.06] text-[11px] font-semibold uppercase tracking-wider text-neutral-500 dark:border-white/[0.08] dark:text-neutral-400">
                <th className="py-2.5 pr-3">Khách hàng</th>
                <th className="py-2.5 pr-3">Sản phẩm & Tài khoản</th>
                <th className="py-2.5 pr-3">Hạn khách</th>
                <th className="py-2.5 pr-3 text-right">Giá bán</th>
                <th className="py-2.5 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/[0.06] dark:divide-white/[0.07]">
              {pagedSales.map((row) => {
                if (row.rowKind === 'service') {
                  const { order, category } = row
                  const expiryState = getExpiryState(order.customerExpiry, settings.expiryWarningDays)
                  const unpaid = order.paymentStatus === 'unpaid'
                  const isLive = order.status === 'pending_slot' || order.status === 'completed'

                  return (
                    <tr
                      key={order.id}
                      className="transition-colors hover:bg-black/[0.025] dark:hover:bg-white/[0.03]"
                    >
                      <td className="min-w-[140px] py-3 pr-3 align-middle">
                        <div className="font-medium text-neutral-900 dark:text-white">
                          {order.customerName}
                        </div>
                        <div className="mt-0.5 text-xs text-neutral-500 dark:text-neutral-400">
                          {order.customerContact
                            ? `${order.customerContact} · ${formatDateVN(order.saleDate)}`
                            : `Bán: ${formatDateVN(order.saleDate)}`}
                        </div>
                      </td>

                      <td className="py-3 pr-3 align-middle">
                        <div className="flex items-center gap-1.5">
                          <span className={`max-w-[230px] truncate font-mono text-[13px] font-medium text-neutral-900 dark:text-white ${blurClass}`}>
                            {order.customerEmail}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              copyQuickText(
                                `${order.id}-email`,
                                order.customerEmail,
                                'Đã copy email khách để gửi bên thứ 3.',
                              )
                            }
                            title="Copy nhanh email khách gửi bên thứ 3"
                            className="cursor-pointer rounded p-1 text-neutral-400 transition hover:text-[#007aff]"
                          >
                            {copiedKey === `${order.id}-email` ? (
                              <Check className="size-3.5 text-emerald-500" />
                            ) : (
                              <Copy className="size-3.5" />
                            )}
                          </button>
                        </div>

                        <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-neutral-500 dark:text-neutral-400">
                          <span>{category?.name ?? 'Add Slot'}</span>
                          {order.status === 'pending_slot' && (
                            <span className="inline-flex items-center rounded-full bg-sky-500/15 px-2 py-0.5 text-[10px] font-semibold text-sky-600 dark:text-sky-400">
                              Chờ lên slot
                            </span>
                          )}
                          {order.status === 'completed' && (
                            <span className="inline-flex items-center rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
                              Đã lên slot
                            </span>
                          )}
                          {order.status === 'cancelled' && (
                            <span className="font-medium text-neutral-500">· Đã hủy đơn</span>
                          )}
                          {order.status === 'refunded' && (
                            <span className="font-medium text-rose-500">· Đã hoàn tiền</span>
                          )}
                          {unpaid && isLive && (
                            <span className="inline-flex items-center rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-700 dark:text-amber-400">
                              Chờ thanh toán
                            </span>
                          )}
                          {order.supplierName && <span>· {order.supplierName}</span>}
                          {order.thirdPartyCost > 0 && (
                            <span className={blurClass}>· Chi {formatVND(order.thirdPartyCost)}</span>
                          )}
                        </div>
                        {order.note && (
                          <div className="mt-0.5 max-w-[340px] truncate text-xs text-neutral-500 dark:text-neutral-400">
                            {order.note}
                          </div>
                        )}
                      </td>

                      <td className="py-3 pr-3 align-middle whitespace-nowrap text-xs">
                        {order.customerExpiry ? (
                          <div>
                            <div className="font-medium text-neutral-900 dark:text-white">
                              {formatDateVN(order.customerExpiry)}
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
                              {formatExpiryLabel(order.customerExpiry)}
                            </div>
                          </div>
                        ) : (
                          <span className="text-neutral-400">Không giới hạn</span>
                        )}
                      </td>

                      <td className={`py-3 pr-3 text-right align-middle font-mono text-xs font-semibold text-neutral-900 whitespace-nowrap dark:text-white ${blurClass}`}>
                        {formatVND(order.soldPrice)}
                      </td>

                      <td className="py-3 text-right align-middle whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-2">
                          {isLive ? (
                            <>
                              {order.status === 'pending_slot' ? (
                                <AppButton
                                  size="md"
                                  variant="primary"
                                  onClick={() => requestCompleteServiceOrder(order)}
                                  icon={<CheckCircle2 />}
                                  iconPosition="start"
                                >
                                  Đã lên slot
                                </AppButton>
                              ) : unpaid ? (
                                <AppButton
                                  size="md"
                                  variant="primary"
                                  onClick={() => requestConfirmServicePayment(order)}
                                  icon={<Check />}
                                  iconPosition="start"
                                >
                                  Đã thu tiền
                                </AppButton>
                              ) : (
                                <RenewPopover
                                  customerName={order.customerName}
                                  defaultDays={category?.defaultWarrantyDays ?? 30}
                                  defaultPrice={category?.defaultPrice ?? order.soldPrice}
                                  onConfirm={(d, p) => handleRenewService(row, d, p)}
                                />
                              )}

                              <AppMenu>
                                <AppButtonGroup aria-label="Thao tác đơn Add Slot">
                                  <AppButtonGroupItem
                                    onClick={() =>
                                      copyQuickText(
                                        `${order.id}-email-btn`,
                                        order.customerEmail,
                                        'Đã copy email khách gửi bên thứ 3.',
                                      )
                                    }
                                    className="gap-1.5 px-3"
                                  >
                                    <Copy />
                                    <span>Copy mail</span>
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
                                {renderServiceMenuContent(row, unpaid, expiryState)}
                              </AppMenu>
                            </>
                          ) : (
                            <AppButton
                              size="md"
                              onClick={() => handleCopyServiceDelivery(row)}
                              icon={<Send />}
                              iconPosition="start"
                            >
                              Sao chép tin giao
                            </AppButton>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                }

                const { item, category, assignment } = row
                const expiryState = getExpiryState(assignment.customerExpiry, settings.expiryWarningDays)
                const unpaid = isAssignmentUnpaid(assignment)

                return (
                  <tr
                    key={assignment.id}
                    className="transition-colors hover:bg-black/[0.025] dark:hover:bg-white/[0.03]"
                  >
                    <td className="min-w-[140px] py-3 pr-3 align-middle">
                      <div className="font-medium text-neutral-900 dark:text-white">
                        {assignment.customerName}
                      </div>
                      <div className="mt-0.5 text-xs text-neutral-500 dark:text-neutral-400">
                        {assignment.customerContact
                          ? `${assignment.customerContact} · Xuất ${formatDateVN(getAssignmentSaleDate(assignment))}`
                          : `Xuất: ${formatDateVN(getAssignmentSaleDate(assignment))}`}
                      </div>
                    </td>

                    <td className="py-3 pr-3 align-middle">
                      <div className={`max-w-[230px] truncate font-mono text-[13px] font-medium text-neutral-900 dark:text-white ${blurClass}`}>
                        {getItemPrimaryLabel(item, category)}
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-neutral-500 dark:text-neutral-400">
                        <span>{category?.name ?? 'Sản phẩm'}</span>
                        {item.status === 'faulty' && (
                          <span
                            title={item.faultReason}
                            className="inline-flex items-center rounded-full bg-rose-500/15 px-2 py-0.5 text-[10px] font-semibold text-rose-600 dark:text-rose-400"
                          >
                            Bị lỗi / Hỏng
                          </span>
                        )}
                        {unpaid && (
                          <span className="inline-flex items-center rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-700 dark:text-amber-400">
                            Chờ thanh toán
                          </span>
                        )}
                        {assignment.status !== 'active' && (
                          <span className="font-medium text-neutral-600 dark:text-neutral-300">
                            ·{' '}
                            {assignment.status === 'replaced'
                              ? 'Đã đổi bảo hành'
                              : assignment.status === 'refunded'
                                ? 'Đã hoàn tiền'
                                : assignment.status === 'cancelled'
                                  ? 'Đã thu hồi (Khách chưa trả)'
                                  : 'Đã thu hồi'}
                          </span>
                        )}
                      </div>
                      {assignment.note && (
                        <div className="mt-0.5 max-w-[320px] truncate text-xs text-neutral-500 dark:text-neutral-400">
                          {assignment.note}
                        </div>
                      )}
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
                                onClick={() => handleConfirmPaid(row)}
                                icon={<Check />}
                                iconPosition="start"
                              >
                                Đã thu tiền
                              </AppButton>
                            ) : (
                              <RenewPopover
                                customerName={assignment.customerName}
                                defaultDays={category?.defaultWarrantyDays ?? 30}
                                defaultPrice={category?.defaultPrice ?? assignment.soldPrice}
                                onConfirm={(d, p) => handleRenewInventory(row, d, p)}
                              />
                            )}
                            <AppMenu>
                              <AppButtonGroup aria-label="Thao tác đơn hàng">
                                <AppButtonGroupItem
                                  onClick={() => handleCopyDelivery(row)}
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
                              {renderInventoryMenuContent(row, unpaid, expiryState)}
                            </AppMenu>
                          </>
                        ) : (
                          <AppButton
                            size="md"
                            onClick={() => handleCopyDelivery(row)}
                            icon={<Send />}
                            iconPosition="start"
                          >
                            Sao chép tin giao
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

      {/* Refund Dialog for Add Slot Service Order */}
      <AppDialog
        open={Boolean(refundTarget)}
        onOpenChange={(open) => {
          if (!open) setRefundTarget(null)
        }}
      >
        <AppDialogContent className="md:max-w-md">
          <AppDialogHeader>
            <AppDialogTitle>Hoàn tiền đơn Add Slot</AppDialogTitle>
            {refundTarget && (
              <AppDialogDescription className="truncate font-mono text-xs">
                {refundTarget.customerEmail} · {refundTarget.customerName}
              </AppDialogDescription>
            )}
          </AppDialogHeader>
          <form
            onSubmit={async (e) => {
              e.preventDefault()
              if (!refundTarget) return
              setRefundBusy(true)
              try {
                const amt = Math.max(0, Number(refundAmount.replace(/[^\d]/g, '')) || 0)
                await onRefundServiceOrder(refundTarget.id, amt, refundReason)
                toast.success(`Đã hoàn ${formatVND(amt)} cho đơn Add Slot.`)
                setRefundTarget(null)
              } finally {
                setRefundBusy(false)
              }
            }}
            className="flex flex-col"
          >
            <AppDialogBody className="space-y-3">
              <div className="flex flex-col gap-1.5">
                <span className="text-xs font-medium opacity-70">Số tiền hoàn lại cho khách (VNĐ)</span>
                <AppInput
                  type="number"
                  min={0}
                  step={1000}
                  clearable={false}
                  value={refundAmount}
                  onValueChange={setRefundAmount}
                  className="w-full"
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <span className="text-xs font-medium opacity-70">Lý do hoàn tiền</span>
                <AppInput
                  value={refundReason}
                  onValueChange={setRefundReason}
                  placeholder="VD: Bên thứ 3 không lên được slot..."
                  clearLabel="Xóa"
                  className="w-full"
                />
              </div>
            </AppDialogBody>
            <AppDialogFooter>
              <AppDialogClose variant="quiet">Hủy</AppDialogClose>
              <AppButton variant="primary" type="submit" disabled={refundBusy}>
                {refundBusy ? 'Đang xử lý...' : 'Xác nhận hoàn tiền'}
              </AppButton>
            </AppDialogFooter>
          </form>
        </AppDialogContent>
      </AppDialog>
      <AppDialog
        open={Boolean(inspectTarget)}
        onOpenChange={(open) => {
          if (!open) setInspectTarget(null)
        }}
      >
        <AppDialogContent className="md:max-w-lg">
          <AppDialogHeader>
            <AppDialogTitle>
              {inspectTarget?.category?.name
                ? `Chi tiết · ${inspectTarget.category.name}`
                : 'Thông tin tài khoản'}
            </AppDialogTitle>
            {inspectTarget && (
              <AppDialogDescription className="truncate text-xs">
                Khách: {inspectTarget.assignment.customerName}
                {inspectTarget.assignment.customerContact
                  ? ` · ${inspectTarget.assignment.customerContact}`
                  : ''}
              </AppDialogDescription>
            )}
          </AppDialogHeader>

          <AppDialogBody className="space-y-2 text-xs">
            {inspectTarget &&
              (() => {
                const fieldEntries = getItemFieldEntries(
                  inspectTarget.item,
                  inspectTarget.category,
                )
                return (
                  <>
                    {fieldEntries.length === 0 ? (
                      <p className="py-2 opacity-60">Chưa có thông tin chi tiết.</p>
                    ) : (
                      fieldEntries.map(({ field, value }) => {
                        const isSecret = field.type === 'secret' || field.type === '2fa'
                        const isLong = field.type === 'multiline' || field.type === 'url'
                        return (
                          <div key={field.key} className="space-y-1.5">
                            <div className="flex items-start justify-between gap-3 rounded-xl bg-black/[0.04] px-3 py-2 dark:bg-white/[0.06]">
                              <span className="shrink-0 opacity-65">{field.label}</span>
                              <button
                                type="button"
                                onClick={() =>
                                  void copyQuickText(
                                    `${inspectTarget.item.id}-${field.key}`,
                                    value,
                                    `Đã sao chép ${field.label}.`,
                                  )
                                }
                                className={`min-w-0 cursor-pointer text-right font-mono font-medium hover:text-[#007aff] ${
                                  isLong ? 'break-all' : 'truncate'
                                } ${isSecret ? blurClass : ''}`}
                              >
                                {value}
                              </button>
                            </div>
                            {field.type === '2fa' && (
                              <LiveTotpRow secret={value} blurClass={blurClass} />
                            )}
                          </div>
                        )
                      })
                    )}
                    {inspectTarget.assignment.note && (
                      <div className="rounded-xl bg-black/[0.04] px-3 py-2 text-neutral-600 dark:bg-white/[0.06] dark:text-neutral-300">
                        <span className="opacity-65">Ghi chú đơn: </span>
                        {inspectTarget.assignment.note}
                      </div>
                    )}
                  </>
                )
              })()}
          </AppDialogBody>

          <AppDialogFooter>
            <AppDialogClose variant="quiet">Đóng</AppDialogClose>
            {inspectTarget && (
              <AppButton
                variant="primary"
                onClick={() => {
                  const target = inspectTarget
                  setInspectTarget(null)
                  handleCopyDelivery(target)
                }}
                icon={<Send />}
                iconPosition="start"
              >
                Copy tin giao
              </AppButton>
            )}
          </AppDialogFooter>
        </AppDialogContent>
      </AppDialog>

      <EditOrderModal
        target={editTarget}
        onOpenChange={(open) => {
          if (!open) setEditTarget(null)
        }}
        onSaveInventoryOrder={onUpdateAssignment}
        onSaveServiceOrder={onUpdateServiceOrder}
      />

      <PendingConfirmAlert prompt={pendingConfirm} onClose={() => setPendingConfirm(null)} />
    </div>
  )
}
