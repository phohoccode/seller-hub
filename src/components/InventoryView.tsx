import {
  Check,
  Copy,
  Edit3,
  Eye,
  Layers,
  MoreHorizontal,
  Plus,
  Receipt,
  RotateCcw,
  Search,
  Send,
  ShieldAlert,
  Trash2,
  Users,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { LiveTotpRow } from '@/components/LiveTotpRow'
import {
  AppButton,
  AppButtonGroup,
  AppButtonGroupItem,
  AppButtonGroupSeparator,
  AppCheckbox,
  AppConfirmAlert,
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
import type { AppSettings, InventoryItem, ProductCategory, SlotAssignment } from '@/types/seller'
import { getItemFieldEntries, getItemTwoFactorSecret } from '@/utils/accountFormats'
import {
  ITEM_STATUS_META,
  formatDateVN,
  formatExpiryLabel,
  formatVND,
  getActiveAssignments,
  getAssignmentSaleDate,
  getExpiryState,
  getItemImportDate,
  getItemPrimaryLabel,
  getItemSearchText,
  getRemainingSlots,
  getUnpaidAssignments,
  isAssignmentUnpaid,
  maskSecret,
  renderDeliveryMessage,
} from '@/utils/format'

type StatusFilter = 'all' | 'ready' | 'sold' | 'unpaid' | 'expiring' | 'faulty'

const STATUS_OPTIONS = [
  { value: 'all', label: 'Mọi trạng thái' },
  { value: 'ready', label: 'Còn hàng' },
  { value: 'sold', label: 'Đã bán / Đang dùng' },
  { value: 'unpaid', label: 'Chờ thanh toán' },
  { value: 'expiring', label: 'Sắp hết hạn' },
  { value: 'faulty', label: 'Bị lỗi / Hỏng' },
]

export function InventoryView({
  categories,
  items,
  settings,
  onOpenAdd,
  onOpenBulk,
  onEditItem,
  onSellItem,
  onWarrantyItem,
  onRestoreFaulty,
  onDeleteItem,
  onBulkDelete,
  onBulkMarkFaulty,
  onConfirmPayment,
  onCancelUnpaid,
  onShowDelivery,
}: {
  categories: ProductCategory[]
  items: InventoryItem[]
  settings: AppSettings
  onOpenAdd: (categoryId?: string) => void
  onOpenBulk: (categoryId?: string) => void
  onEditItem: (item: InventoryItem) => void
  onSellItem: (item: InventoryItem) => void
  onWarrantyItem: (item: InventoryItem) => void
  onRestoreFaulty: (itemId: string) => Promise<void>
  onDeleteItem: (item: InventoryItem) => Promise<void>
  onBulkDelete: (ids: string[]) => Promise<void>
  onBulkMarkFaulty: (ids: string[], reason: string) => Promise<void>
  onConfirmPayment: (itemId: string, assignmentId: string) => Promise<unknown>
  onCancelUnpaid: (itemId: string, assignmentId: string) => Promise<void>
  onShowDelivery: (message: string, title: string, subtitle?: string) => void
}) {
  const [search, setSearch] = useState('')
  const [categoryFilter, setCategoryFilter] = useState<string>('all')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [copiedKey, setCopiedKey] = useState<string | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<
    { type: 'single'; item: InventoryItem } | { type: 'bulk'; items: InventoryItem[] } | null
  >(null)
  const [pendingConfirm, setPendingConfirm] = useState<ConfirmPrompt | null>(null)

  const catMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories])
  const blurClass = settings.privacyMode ? 'privacy-blur' : ''

  const categoryOptions = useMemo(
    () => [
      { value: 'all', label: `Tất cả (${items.length})` },
      ...categories
        .filter((c) => c.kind !== 'service' || items.some((i) => i.categoryId === c.id))
        .map((c) => ({
          value: c.id,
          label: `${c.name} (${items.filter((i) => i.categoryId === c.id).length})`,
        })),
    ],
    [categories, items],
  )

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase()
    return items.filter((item) => {
      if (categoryFilter !== 'all' && item.categoryId !== categoryFilter) return false
      if (statusFilter === 'ready' && getRemainingSlots(item) <= 0) return false
      if (statusFilter === 'sold' && item.status !== 'sold' && item.status !== 'partial') return false
      if (statusFilter === 'unpaid' && getUnpaidAssignments(item).length === 0) return false
      if (statusFilter === 'faulty' && item.status !== 'faulty') return false
      if (statusFilter === 'expiring') {
        const origState = getExpiryState(item.originExpiry, settings.expiryWarningDays)
        const hasCustExpiring = getActiveAssignments(item).some((a) => {
          const st = getExpiryState(a.customerExpiry, settings.expiryWarningDays)
          return st === 'soon' || st === 'expired'
        })
        if (origState !== 'soon' && origState !== 'expired' && !hasCustExpiring) return false
      }
      if (!q) return true
      return getItemSearchText(item, catMap.get(item.categoryId)).includes(q)
    })
  }, [items, categoryFilter, statusFilter, search, catMap, settings.expiryWarningDays])

  const stats = useMemo(() => {
    const readySlots = items.reduce((s, it) => s + getRemainingSlots(it), 0)
    const soldSlots = items.reduce((s, it) => s + getActiveAssignments(it).length, 0)
    const unpaidSlots = items.reduce((s, it) => s + getUnpaidAssignments(it).length, 0)
    const faulty = items.filter((it) => it.status === 'faulty').length
    return { total: items.length, readySlots, soldSlots, unpaidSlots, faulty }
  }, [items])

  const pagination = usePagination(
    filteredItems,
    `${categoryFilter}|${statusFilter}|${search}`,
  )
  const pagedItems = pagination.pagedItems

  const allPageSelected =
    pagedItems.length > 0 && pagedItems.every((it) => selectedIds.has(it.id))

  const toggleSelectAll = (checked: boolean) => {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      for (const it of pagedItems) {
        if (checked) next.add(it.id)
        else next.delete(it.id)
      }
      return next
    })
  }

  const toggleRow = (id: string, checked: boolean) => {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (checked) next.add(id)
      else next.delete(id)
      return next
    })
  }

  const copyText = async (key: string, value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value)
      setCopiedKey(key)
      toast.success(`Đã sao chép ${label}.`)
      setTimeout(() => setCopiedKey(null), 1500)
    } catch {
      toast.error('Không thể tự động sao chép.')
    }
  }

  const handleOpenDelivery = (item: InventoryItem) => {
    const cat = catMap.get(item.categoryId)
    const active = getActiveAssignments(item)
    const latest = active[active.length - 1] ?? {
      id: 'preview',
      customerName: 'Bạn',
      soldPrice: cat?.defaultPrice ?? 0,
      soldAt: new Date().toISOString(),
      customerExpiry: item.originExpiry,
      status: 'active' as const,
    }
    const msg = renderDeliveryMessage(
      cat?.deliveryTemplate ?? '{{product}}\n{{email}}{{keyCode}}\nPass: {{password}}',
      item,
      cat,
      latest,
    )
    onShowDelivery(msg, 'Tin nhắn giao khách', `${cat?.name ?? ''} · ${getItemPrimaryLabel(item, cat)}`)
  }

  const selectedArray = useMemo(
    () => items.filter((it) => selectedIds.has(it.id)),
    [items, selectedIds],
  )

  const requestConfirmPayment = (item: InventoryItem, target: SlotAssignment) => {
    const label = getItemPrimaryLabel(item, catMap.get(item.categoryId))
    setPendingConfirm({
      title: 'Xác nhận đã thu tiền?',
      description: (
        <>
          Xác nhận đã thu{' '}
          <span className="font-mono font-semibold text-neutral-900 dark:text-white">
            {formatVND(target.soldPrice)}
          </span>{' '}
          từ khách <b>{target.customerName}</b> (<span className="font-mono">{label}</span>) và ghi
          vào Doanh thu hôm nay?
        </>
      ),
      confirmLabel: `Thu ${formatVND(target.soldPrice)}`,
      confirmVariant: 'solid',
      onConfirm: async () => {
        await onConfirmPayment(item.id, target.id)
        toast.success(`Đã xác nhận thanh toán · +${formatVND(target.soldPrice)}`)
      },
    })
  }

  const requestCancelUnpaid = (item: InventoryItem, target: SlotAssignment) => {
    const label = getItemPrimaryLabel(item, catMap.get(item.categoryId))
    setPendingConfirm({
      title: 'Thu hồi tài khoản về kho?',
      description: (
        <>
          Hủy đơn chờ thanh toán của <b>{target.customerName}</b> cho{' '}
          <span className="font-mono font-semibold text-neutral-900 dark:text-white">{label}</span>?{' '}
          {item.status === 'faulty'
            ? 'Tài khoản vẫn giữ trạng thái Bị lỗi.'
            : 'Tài khoản sẽ quay về trạng thái Sẵn sàng.'}
        </>
      ),
      confirmLabel: 'Thu hồi về kho',
      confirmVariant: 'destructive',
      onConfirm: async () => {
        await onCancelUnpaid(item.id, target.id)
        toast.success(
          item.status === 'faulty'
            ? 'Đã thu hồi đơn (tài khoản giữ trạng thái Bị lỗi).'
            : 'Đã thu hồi tài khoản về trạng thái Sẵn sàng.',
        )
      },
    })
  }

  const requestRestoreFaulty = (item: InventoryItem) => {
    const label = getItemPrimaryLabel(item, catMap.get(item.categoryId))
    setPendingConfirm({
      title: 'Khôi phục sản phẩm về kho?',
      description: (
        <>
          Gỡ đánh dấu Bị lỗi cho{' '}
          <span className="font-mono font-semibold text-neutral-900 dark:text-white">{label}</span>{' '}
          và mở bán trở lại?
        </>
      ),
      confirmLabel: 'Khôi phục',
      confirmVariant: 'solid',
      onConfirm: async () => {
        await onRestoreFaulty(item.id)
        toast.success('Đã khôi phục sản phẩm về kho.')
      },
    })
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Flat Header — unified 40px buttons */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-neutral-900 sm:text-[28px] dark:text-white">
            Kho hàng
          </h1>
          <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
            {stats.total} mục · <span className="font-medium text-neutral-900 dark:text-white">{stats.readySlots} sẵn sàng</span> ·{' '}
            {stats.soldSlots} đang dùng
            {stats.unpaidSlots > 0 ? (
              <span className="font-medium text-amber-600 dark:text-amber-400"> · {stats.unpaidSlots} chờ thanh toán</span>
            ) : null}
            {stats.faulty > 0 ? ` · ${stats.faulty} bị lỗi` : ''}
          </p>
        </div>

        <div className="flex flex-nowrap items-center gap-2 md:gap-2.5">
          <AppButton
            size="responsive"
            onClick={() => onOpenBulk(categoryFilter !== 'all' ? categoryFilter : undefined)}
            icon={<Layers />}
            iconPosition="start"
          >
            Nhập lô
          </AppButton>

          <AppButton
            size="responsive"
            variant="primary"
            onClick={() => onOpenAdd(categoryFilter !== 'all' ? categoryFilter : undefined)}
            icon={<Plus />}
            iconPosition="start"
          >
            Thêm mới
          </AppButton>
        </div>
      </div>

      {/* Flat Filter Controls — all exact 40px (h-10) */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <AppInput
          surface="page"
          value={search}
          onValueChange={setSearch}
          placeholder="Tìm email, mã key, khách hàng, nguồn nhập..."
          clearLabel="Xóa"
          start={<Search />}
          className="w-full lg:w-88"
        />

        <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
          <div className="min-w-0 w-full sm:w-64">
            <AppSelect
              surface="page"
              options={categoryOptions}
              value={categoryFilter}
              onValueChange={(v) => v && setCategoryFilter(v)}
            />
          </div>
          <div className="min-w-0 w-full sm:w-52">
            <AppSelect
              surface="page"
              options={STATUS_OPTIONS}
              value={statusFilter}
              onValueChange={(v) => v && setStatusFilter(v as StatusFilter)}
            />
          </div>
        </div>
      </div>

      {/* Flat Batch Action Strip */}
      {selectedArray.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-y border-[#007aff]/20 bg-[#007aff]/[0.05] px-3 py-2.5 dark:border-[#007aff]/25 dark:bg-[#007aff]/[0.08]">
          <span className="text-sm font-medium">
            Đã chọn <span className="font-semibold text-[#007aff]">{selectedArray.length}</span> mục
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <AppButton
              size="md"
              onClick={() => {
                const count = selectedArray.length
                setPendingConfirm({
                  title: `Đánh dấu lỗi ${count} mục?`,
                  description: (
                    <>
                      Đánh dấu Bị lỗi cho <b>{count}</b> tài khoản / key đã chọn (và tự động đồng
                      bộ khóa bán sang Kho Mail nếu có liên kết). Bạn vẫn có thể khôi phục lại sau.
                    </>
                  ),
                  confirmLabel: `Báo lỗi (${count})`,
                  confirmVariant: 'destructive',
                  onConfirm: async () => {
                    await onBulkMarkFaulty(
                      selectedArray.map((i) => i.id),
                      'Đánh dấu lỗi hàng loạt',
                    )
                    setSelectedIds(new Set())
                    toast.success(`Đã đánh dấu lỗi ${count} mục.`)
                  },
                })
              }}
              icon={<ShieldAlert />}
              iconPosition="start"
            >
              Báo lỗi ({selectedArray.length})
            </AppButton>
            <AppButton
              size="md"
              onClick={() => setDeleteTarget({ type: 'bulk', items: selectedArray })}
              icon={<Trash2 />}
              iconPosition="start"
              className="text-rose-600 dark:text-rose-400"
            >
              Xóa ({selectedArray.length})
            </AppButton>
            <button
              type="button"
              onClick={() => setSelectedIds(new Set())}
              className="h-10 cursor-pointer px-3 text-sm font-medium opacity-65 transition hover:opacity-100"
            >
              Bỏ chọn
            </button>
          </div>
        </div>
      )}

      {/* Mobile Stacked Cards + Desktop Flat Table */}
      {filteredItems.length === 0 ? (
        <div className="border-y border-black/[0.07] py-14 text-center dark:border-white/[0.08]">
          <p className="text-sm font-medium text-neutral-600 dark:text-neutral-300">
            Không có sản phẩm nào khớp bộ lọc.
          </p>
          <p className="mt-1 text-xs text-neutral-500">
            Thử thay đổi bộ lọc hoặc bấm Thêm mới / Nhập lô.
          </p>
        </div>
      ) : (
        <>
          {/* Mobile Cards (< md) */}
          <div className="flex flex-col gap-2.5 md:hidden">
            <div className="flex items-center justify-between px-1 py-0.5">
              <AppCheckbox
                checked={allPageSelected}
                onChange={toggleSelectAll}
                label={`Chọn tất cả (${pagedItems.length})`}
              />
            </div>

            {pagedItems.map((item) => {
              const cat = catMap.get(item.categoryId)
              const statusMeta = ITEM_STATUS_META[item.status]
              const activeAssignments = getActiveAssignments(item)
              const unpaidAssignments = activeAssignments.filter(isAssignmentUnpaid)
              const hasUnpaid = unpaidAssignments.length > 0
              const remaining = getRemainingSlots(item)
              const primaryLabel = getItemPrimaryLabel(item, cat)
              const fieldEntries = getItemFieldEntries(item, cat)
              const twoFactorSecret = getItemTwoFactorSecret(item, cat)
              const originState = getExpiryState(item.originExpiry, settings.expiryWarningDays)
              const isSelected = selectedIds.has(item.id)

              return (
                <div
                  key={item.id}
                  className={`flex flex-col gap-2.5 rounded-2xl border p-3.5 transition-colors ${
                    isSelected
                      ? 'border-[#007aff]/40 bg-[#e8f1ff]/65 dark:border-[#007aff]/50 dark:bg-[#0e1b2e]/80'
                      : 'border-black/[0.08] bg-white dark:border-white/[0.1] dark:bg-[#141417]'
                  }`}
                >
                  {/* Top row: Checkbox + Primary ID + Copy + Xem + 2FA */}
                  <div className="flex items-center gap-2">
                    <AppCheckbox
                      checked={isSelected}
                      onChange={(checked) => toggleRow(item.id, checked)}
                    />
                    <span className={`min-w-0 flex-1 truncate font-mono text-[13px] font-semibold text-neutral-900 dark:text-white ${blurClass}`}>
                      {item.kind === 'key' && item.keyCode ? maskSecret(primaryLabel, 6) : primaryLabel}
                    </span>
                    <button
                      type="button"
                      onClick={() => copyText(`${item.id}-m-id`, primaryLabel, 'thông tin chính')}
                      title="Sao chép nhanh"
                      className="shrink-0 cursor-pointer rounded p-1 text-neutral-400 transition hover:text-neutral-900 dark:hover:text-white"
                    >
                      {copiedKey === `${item.id}-m-id` ? (
                        <Check className="size-3.5 text-emerald-500" />
                      ) : (
                        <Copy className="size-3.5" />
                      )}
                    </button>

                    <AppPopover>
                      <AppPopoverTrigger className="inline-flex h-7 shrink-0 cursor-pointer items-center gap-1 rounded-full border border-black/[0.08] bg-black/[0.03] px-2.5 text-xs font-medium text-neutral-700 transition-colors hover:bg-neutral-100 outline-none focus-visible:ring-2 focus-visible:ring-[#007aff] dark:border-white/[0.12] dark:bg-white/[0.06] dark:text-neutral-200 dark:hover:bg-zinc-800">
                        <Eye className="size-3.5" />
                        <span>Xem</span>
                      </AppPopoverTrigger>
                      <AppPopoverContent
                        side="bottom"
                        align="end"
                        sideOffset={6}
                        className="w-[min(25rem,calc(100vw-2rem))] space-y-2.5"
                      >
                        <AppPopoverTitle>
                          {cat?.name ? `Chi tiết · ${cat.name}` : item.kind === 'key' ? 'Chi tiết Key / Voucher' : 'Thông tin tài khoản'}
                        </AppPopoverTitle>
                        <div className="space-y-2 text-xs">
                          {fieldEntries.length === 0 ? (
                            <p className="py-1 opacity-60">Chưa có thông tin chi tiết.</p>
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
                                      onClick={() => copyText(`${item.id}-m-${field.key}`, value, field.label)}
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
                          <div className="space-y-1 border-t border-black/[0.06] pt-2 text-[11px] opacity-75 dark:border-white/[0.08]">
                            <div>
                              Nhập: {formatDateVN(getItemImportDate(item))}
                              {activeAssignments.length > 0
                                ? ` · Xuất: ${formatDateVN(getAssignmentSaleDate(activeAssignments[activeAssignments.length - 1]))}`
                                : ''}
                              {item.totalSlots > 1 ? ` · Slot: ${remaining}/${item.totalSlots} trống` : ''}
                            </div>
                            {item.note && (
                              <p className="break-words [overflow-wrap:anywhere]">Ghi chú: {item.note}</p>
                            )}
                          </div>
                        </div>
                      </AppPopoverContent>
                    </AppPopover>

                    {twoFactorSecret && (
                      <span className="inline-flex h-5 shrink-0 items-center rounded-full bg-[#007aff]/10 px-2 text-[10px] font-semibold text-[#007aff]">
                        2FA
                      </span>
                    )}
                  </div>

                  {/* Category / Source / Fault line */}
                  <div className="flex flex-wrap items-center gap-x-1.5 text-xs text-neutral-500 break-words [overflow-wrap:anywhere] dark:text-neutral-400">
                    <span>{cat?.name ?? (item.kind === 'key' ? 'Key' : 'Tài khoản')}</span>
                    {item.planLabel && <span>· {item.planLabel}</span>}
                    {item.totalSlots > 1 && (
                      <span className="font-medium text-sky-600 dark:text-sky-400">
                        · {remaining}/{item.totalSlots} slot trống
                      </span>
                    )}
                    {item.source && <span>· {item.source}</span>}
                    {item.faultReason && (
                      <span className="font-medium text-rose-500">· Lỗi: {item.faultReason}</span>
                    )}
                  </div>

                  {/* Status + Customer + Expiry + Cost */}
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {(item.status === 'faulty' || activeAssignments.length === 0) && (
                        <span
                          className={`inline-flex shrink-0 items-center whitespace-nowrap rounded-full border px-2 py-0.5 text-[11px] font-semibold ${statusMeta.badgeClass}`}
                        >
                          {statusMeta.label}
                        </span>
                      )}
                      {activeAssignments.length > 0 && (
                        <AppPopover>
                          <AppPopoverTrigger className="inline-flex h-7 max-w-[150px] cursor-pointer items-center gap-1.5 rounded-full border border-black/[0.08] bg-black/[0.025] px-2.5 text-xs font-medium text-neutral-800 transition-colors hover:bg-neutral-100 outline-none focus-visible:ring-2 focus-visible:ring-[#007aff] dark:border-white/[0.12] dark:bg-white/[0.05] dark:text-neutral-200 dark:hover:bg-zinc-800">
                            {activeAssignments.length > 1 ? (
                              <>
                                <Users className="size-3.5 shrink-0" />
                                <span className="truncate">{activeAssignments.length} khách</span>
                              </>
                            ) : (
                              <span className="truncate">{activeAssignments[0].customerName}</span>
                            )}
                          </AppPopoverTrigger>
                          <AppPopoverContent
                            side="bottom"
                            align="start"
                            sideOffset={6}
                            className="w-[min(25rem,calc(100vw-2rem))] space-y-2.5"
                          >
                            <AppPopoverTitle>
                              Khách đang sử dụng ({activeAssignments.length})
                            </AppPopoverTitle>
                            <div className="divide-y divide-black/8 text-xs dark:divide-white/10">
                              {activeAssignments.map((asg, idx) => (
                                <div key={asg.id} className="flex items-center justify-between gap-2 py-2">
                                  <div className="min-w-0">
                                    <div className="truncate font-semibold">
                                      {item.totalSlots > 1 ? `#${idx + 1} ` : ''}
                                      {asg.customerName}
                                    </div>
                                    <div className="truncate opacity-65">
                                      {asg.customerContact
                                        ? `${asg.customerContact} · Xuất ${formatDateVN(getAssignmentSaleDate(asg))}`
                                        : `Xuất: ${formatDateVN(getAssignmentSaleDate(asg))}`}
                                    </div>
                                  </div>
                                  <div className="shrink-0 text-right opacity-80">
                                    <div>{asg.customerExpiry ? formatDateVN(asg.customerExpiry) : 'Không hạn'}</div>
                                    <div className="text-[11px] opacity-70">{formatExpiryLabel(asg.customerExpiry)}</div>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </AppPopoverContent>
                        </AppPopover>
                      )}
                      {hasUnpaid && (
                        <span className="inline-flex items-center rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-700 dark:text-amber-400">
                          Chờ thanh toán
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2 text-right">
                      {item.originExpiry && (
                        <span
                          className={`text-[11px] ${
                            originState === 'expired'
                              ? 'font-semibold text-rose-500'
                              : originState === 'soon'
                                ? 'font-semibold text-amber-600 dark:text-amber-400'
                                : 'text-neutral-500 dark:text-neutral-400'
                          }`}
                        >
                          {formatExpiryLabel(item.originExpiry)}
                        </span>
                      )}
                      <span className={`font-mono font-semibold text-neutral-900 dark:text-white ${blurClass}`}>
                        {formatVND(item.costPrice)}
                      </span>
                    </div>
                  </div>

                  {/* Card Action Bar */}
                  <div className="flex items-center justify-end border-t border-black/[0.06] pt-2.5 dark:border-white/[0.08]">
                    <AppMenu>
                      <AppButtonGroup aria-label="Thao tác sản phẩm">
                        {item.status === 'faulty' ? (
                          activeAssignments.length > 0 ? (
                            <AppButtonGroupItem
                              onClick={() => onWarrantyItem(item)}
                              className="gap-1.5 px-3 text-rose-600 dark:text-rose-400"
                            >
                              <ShieldAlert />
                              <span>Bảo hành</span>
                            </AppButtonGroupItem>
                          ) : (
                            <AppButtonGroupItem
                              onClick={() => requestRestoreFaulty(item)}
                              className="gap-1.5 px-3"
                            >
                              <RotateCcw />
                              <span>Khôi phục</span>
                            </AppButtonGroupItem>
                          )
                        ) : remaining > 0 ? (
                          <AppButtonGroupItem
                            onClick={() => onSellItem(item)}
                            className="gap-1.5 px-3 text-[#007aff]"
                          >
                            <Receipt />
                            <span>Bán</span>
                          </AppButtonGroupItem>
                        ) : (
                          <AppButtonGroupItem
                            onClick={() => handleOpenDelivery(item)}
                            className="gap-1.5 px-3"
                          >
                            <Send />
                            <span>Copy tin giao</span>
                          </AppButtonGroupItem>
                        )}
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
                        {unpaidAssignments.length > 0 && (
                          <>
                            <AppMenuItem onSelect={() => requestConfirmPayment(item, unpaidAssignments[0])}>
                              <AppMenuItemIcon>
                                <Check />
                              </AppMenuItemIcon>
                              <span>Xác nhận đã thu ({formatVND(unpaidAssignments[0].soldPrice)})</span>
                            </AppMenuItem>
                            <AppMenuItem onSelect={() => requestCancelUnpaid(item, unpaidAssignments[0])}>
                              <AppMenuItemIcon>
                                <RotateCcw />
                              </AppMenuItemIcon>
                              <span>Thu hồi tài khoản về kho</span>
                            </AppMenuItem>
                            <AppMenuSeparator />
                          </>
                        )}
                        {remaining > 0 && activeAssignments.length > 0 && (
                          <AppMenuItem onSelect={() => handleOpenDelivery(item)}>
                            <AppMenuItemIcon>
                              <Send />
                            </AppMenuItemIcon>
                            <span>Copy tin nhắn giao khách</span>
                          </AppMenuItem>
                        )}
                        <AppMenuItem onSelect={() => onEditItem(item)}>
                          <AppMenuItemIcon>
                            <Edit3 />
                          </AppMenuItemIcon>
                          <span>Chỉnh sửa</span>
                        </AppMenuItem>
                        {item.status !== 'faulty' && (
                          <AppMenuItem onSelect={() => onWarrantyItem(item)}>
                            <AppMenuItemIcon>
                              <ShieldAlert />
                            </AppMenuItemIcon>
                            <span>Đổi bảo hành / Báo lỗi</span>
                          </AppMenuItem>
                        )}
                        <AppMenuSeparator />
                        <AppMenuItem
                          destructive
                          onSelect={() => setDeleteTarget({ type: 'single', item })}
                        >
                          <AppMenuItemIcon>
                            <Trash2 />
                          </AppMenuItemIcon>
                          <span>Xóa khỏi kho</span>
                        </AppMenuItem>
                      </AppMenuContent>
                    </AppMenu>
                  </div>
                </div>
              )
            })}
          </div>

          {/* Desktop Table (>= md) */}
          <div className="hidden overflow-x-auto border-y border-black/[0.07] md:block dark:border-white/[0.08]">
          <table className="w-full min-w-[640px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-black/[0.06] text-[11px] font-semibold uppercase tracking-wider text-neutral-500 dark:border-white/[0.08] dark:text-neutral-400">
                <th className="w-8 py-2.5 pl-1 pr-1.5">
                  <AppCheckbox
                    checked={allPageSelected}
                    onChange={toggleSelectAll}
                  />
                </th>
                <th className="py-2.5 pr-2.5 xl:pr-4">Tài khoản / Key</th>
                <th className="py-2.5 pr-2.5 xl:pr-4">
                  Trạng thái<span className="hidden xl:inline"> & Khách</span>
                </th>
                <th className="py-2.5 pr-2.5 xl:pr-4">Hạn dùng trong kho</th>
                <th className="py-2.5 pr-2.5 text-right xl:pr-4">Giá nhập</th>
                <th className="py-2.5 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/[0.06] dark:divide-white/[0.07]">
              {pagedItems.map((item) => {
                const cat = catMap.get(item.categoryId)
                const statusMeta = ITEM_STATUS_META[item.status]
                const activeAssignments = getActiveAssignments(item)
                const unpaidAssignments = activeAssignments.filter(isAssignmentUnpaid)
                const hasUnpaid = unpaidAssignments.length > 0
                const remaining = getRemainingSlots(item)
                const primaryLabel = getItemPrimaryLabel(item, cat)
                const fieldEntries = getItemFieldEntries(item, cat)
                const twoFactorSecret = getItemTwoFactorSecret(item, cat)
                const originState = getExpiryState(item.originExpiry, settings.expiryWarningDays)
                const isSelected = selectedIds.has(item.id)

                return (
                  <tr
                    key={item.id}
                    className={`transition-colors ${
                      isSelected
                        ? 'bg-[#e8f1ff] dark:bg-[#0e1b2e]'
                        : 'hover:bg-black/[0.025] dark:hover:bg-white/[0.03]'
                    }`}
                  >
                    <td className="py-3 pl-1 pr-1.5 align-middle">
                      <AppCheckbox
                        checked={isSelected}
                        onChange={(checked) => toggleRow(item.id, checked)}
                      />
                    </td>

                    <td className="py-3 pr-2.5 align-middle xl:pr-4">
                      <div className="flex items-center gap-1.5">
                        <span className={`max-w-[155px] truncate font-mono text-[13px] font-medium text-neutral-900 sm:max-w-[220px] xl:max-w-[280px] dark:text-white ${blurClass}`}>
                          {item.kind === 'key' && item.keyCode ? maskSecret(primaryLabel, 6) : primaryLabel}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            copyText(
                              `${item.id}-id`,
                              primaryLabel,
                              'thông tin chính',
                            )
                          }
                          title="Sao chép nhanh"
                          className="cursor-pointer rounded p-1 text-neutral-400 transition hover:text-neutral-900 dark:hover:text-white"
                        >
                          {copiedKey === `${item.id}-id` ? (
                            <Check className="size-3.5 text-emerald-500" />
                          ) : (
                            <Copy className="size-3.5" />
                          )}
                        </button>

                        <AppPopover>
                          <AppPopoverTrigger className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-full border border-black/[0.08] bg-white px-2.5 text-xs font-medium text-neutral-700 transition-colors hover:bg-neutral-100 outline-none focus-visible:ring-2 focus-visible:ring-[#007aff] dark:border-white/[0.12] dark:bg-zinc-900 dark:text-neutral-200 dark:hover:bg-zinc-800">
                            <Eye className="size-3.5" />
                            <span>Xem</span>
                          </AppPopoverTrigger>
                          <AppPopoverContent
                            side="bottom"
                            align="start"
                            sideOffset={6}
                            className="w-[min(25rem,calc(100vw-2rem))] space-y-2.5"
                          >
                            <AppPopoverTitle>
                              {cat?.name ? `Chi tiết · ${cat.name}` : item.kind === 'key' ? 'Chi tiết Key / Voucher' : 'Thông tin tài khoản'}
                            </AppPopoverTitle>
                            <div className="space-y-2 text-xs">
                              {fieldEntries.length === 0 ? (
                                <p className="py-1 opacity-60">Chưa có thông tin chi tiết.</p>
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
                                          onClick={() => copyText(`${item.id}-${field.key}`, value, field.label)}
                                          className={`min-w-0 cursor-pointer text-right font-mono font-medium hover:text-[#007aff] ${
                                            isLong ? 'break-all' : 'truncate'
                                          } ${isSecret ? blurClass : ''}`}
                                        >
                                          {value}
                                        </button>
                                      </div>
                                      {field.type === '2fa' && (
                                        <LiveTotpRow
                                          secret={value}
                                          blurClass={blurClass}
                                        />
                                      )}
                                    </div>
                                  )
                                })
                              )}
                              <div className="space-y-1 border-t border-black/[0.06] pt-2 text-[11px] opacity-75 dark:border-white/[0.08]">
                                <div>
                                  Nhập: {formatDateVN(getItemImportDate(item))}
                                  {activeAssignments.length > 0
                                    ? ` · Xuất: ${formatDateVN(getAssignmentSaleDate(activeAssignments[activeAssignments.length - 1]))}`
                                    : ''}
                                  {item.totalSlots > 1
                                    ? ` · Slot: ${remaining}/${item.totalSlots} trống`
                                    : ''}
                                </div>
                                {item.note && (
                                  <p className="break-words [overflow-wrap:anywhere]">
                                    Ghi chú: {item.note}
                                  </p>
                                )}
                              </div>
                            </div>
                          </AppPopoverContent>
                        </AppPopover>

                        {twoFactorSecret && (
                          <span className="inline-flex h-5 shrink-0 items-center rounded-full bg-[#007aff]/10 px-2 text-[10px] font-semibold text-[#007aff]">
                            2FA
                          </span>
                        )}
                      </div>

                      <div className="mt-0.5 flex max-w-[240px] flex-wrap items-center gap-x-1.5 text-xs text-neutral-500 break-words [overflow-wrap:anywhere] sm:max-w-[300px] xl:max-w-none dark:text-neutral-400">
                        <span>{cat?.name ?? (item.kind === 'key' ? 'Key' : 'Tài khoản')}</span>
                        {item.planLabel && <span>· {item.planLabel}</span>}
                        {item.totalSlots > 1 && (
                          <span className="font-medium text-sky-600 dark:text-sky-400">
                            · {remaining}/{item.totalSlots} slot trống
                          </span>
                        )}
                        {item.source && <span>· {item.source}</span>}
                        {item.faultReason && (
                          <span className="font-medium text-rose-500">· Lỗi: {item.faultReason}</span>
                        )}
                      </div>
                    </td>

                    <td className="py-3 pr-2.5 align-middle whitespace-nowrap xl:pr-4">
                      <div className="flex flex-wrap items-center gap-1.5 xl:gap-2">
                        {(item.status === 'faulty' || activeAssignments.length === 0) && (
                          <span
                            className={`inline-flex shrink-0 items-center whitespace-nowrap rounded-full border px-2 py-0.5 text-[11px] font-semibold ${statusMeta.badgeClass}`}
                          >
                            {statusMeta.label}
                          </span>
                        )}
                        {activeAssignments.length > 0 && (
                          <div className="flex flex-wrap items-center gap-1.5">
                            <AppPopover>
                              <AppPopoverTrigger className="inline-flex h-8 max-w-[110px] cursor-pointer items-center gap-1.5 rounded-full border border-black/[0.08] bg-white px-2.5 text-xs font-medium text-neutral-800 transition-colors hover:bg-neutral-100 outline-none focus-visible:ring-2 focus-visible:ring-[#007aff] xl:max-w-none xl:px-3 dark:border-white/[0.12] dark:bg-zinc-900 dark:text-neutral-200 dark:hover:bg-zinc-800">
                                {activeAssignments.length > 1 ? (
                                  <>
                                    <Users className="size-3.5 shrink-0" />
                                    <span className="truncate">{activeAssignments.length} khách</span>
                                  </>
                                ) : (
                                  <span className="truncate">{activeAssignments[0].customerName}</span>
                                )}
                              </AppPopoverTrigger>
                              <AppPopoverContent
                                side="bottom"
                                align="start"
                                sideOffset={6}
                                className="w-[min(25rem,calc(100vw-2rem))] space-y-2.5"
                              >
                                <AppPopoverTitle>
                                  Khách đang sử dụng ({activeAssignments.length})
                                </AppPopoverTitle>
                                <div className="divide-y divide-black/8 text-xs dark:divide-white/10">
                                  {activeAssignments.map((asg, idx) => (
                                    <div key={asg.id} className="flex items-center justify-between gap-2 py-2">
                                      <div className="min-w-0">
                                        <div className="truncate font-semibold">
                                          {item.totalSlots > 1 ? `#${idx + 1} ` : ''}
                                          {asg.customerName}
                                        </div>
                                        <div className="truncate opacity-65">
                                          {asg.customerContact
                                            ? `${asg.customerContact} · Xuất ${formatDateVN(getAssignmentSaleDate(asg))}`
                                            : `Xuất: ${formatDateVN(getAssignmentSaleDate(asg))}`}
                                        </div>
                                      </div>
                                      <div className="shrink-0 text-right opacity-80">
                                        <div>{asg.customerExpiry ? formatDateVN(asg.customerExpiry) : 'Không hạn'}</div>
                                        <div className="text-[11px] opacity-70">{formatExpiryLabel(asg.customerExpiry)}</div>
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              </AppPopoverContent>
                            </AppPopover>
                            {hasUnpaid && (
                              <span className="inline-flex items-center rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-700 dark:text-amber-400">
                                Chờ thanh toán
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    </td>

                    <td className="py-3 pr-2.5 align-middle whitespace-nowrap text-xs xl:pr-4">
                      {item.originExpiry ? (
                        <div>
                          <div className="font-medium text-neutral-900 dark:text-white">
                            {formatDateVN(item.originExpiry)}
                          </div>
                          <div
                            className={`text-[11px] ${
                              originState === 'expired'
                                ? 'font-semibold text-rose-500'
                                : originState === 'soon'
                                  ? 'font-semibold text-amber-600 dark:text-amber-400'
                                  : 'text-neutral-500 dark:text-neutral-400'
                            }`}
                          >
                            {formatExpiryLabel(item.originExpiry)}
                          </div>
                        </div>
                      ) : (
                        <span className="text-neutral-400">—</span>
                      )}
                    </td>

                    <td className={`py-3 pr-2.5 text-right align-middle font-mono text-xs font-medium whitespace-nowrap xl:pr-4 ${blurClass}`}>
                      <div>{formatVND(item.costPrice)}</div>
                    </td>

                    <td className="py-3 text-right align-middle whitespace-nowrap">
                      <div className="inline-flex justify-end">
                        <AppMenu>
                          <AppButtonGroup aria-label="Thao tác sản phẩm">
                            {item.status === 'faulty' ? (
                              activeAssignments.length > 0 ? (
                                <AppButtonGroupItem
                                  onClick={() => onWarrantyItem(item)}
                                  className="gap-1 px-2.5 text-rose-600 xl:gap-1.5 xl:px-3.5 dark:text-rose-400"
                                >
                                  <ShieldAlert />
                                  <span>Bảo hành</span>
                                </AppButtonGroupItem>
                              ) : (
                                <AppButtonGroupItem
                                  onClick={() => requestRestoreFaulty(item)}
                                  className="gap-1 px-2.5 xl:gap-1.5 xl:px-3.5"
                                >
                                  <RotateCcw />
                                  <span>Khôi phục</span>
                                </AppButtonGroupItem>
                              )
                            ) : remaining > 0 ? (
                              <AppButtonGroupItem
                                onClick={() => onSellItem(item)}
                                className="gap-1 px-2.5 text-[#007aff] xl:gap-1.5 xl:px-3.5"
                              >
                                <Receipt />
                                <span>Bán</span>
                              </AppButtonGroupItem>
                            ) : (
                              <AppButtonGroupItem
                                onClick={() => handleOpenDelivery(item)}
                                className="gap-1 px-2.5 xl:gap-1.5 xl:px-3.5"
                              >
                                <Send />
                                <span>Copy tin giao</span>
                              </AppButtonGroupItem>
                            )}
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
                            {unpaidAssignments.length > 0 && (
                              <>
                                <AppMenuItem onSelect={() => requestConfirmPayment(item, unpaidAssignments[0])}>
                                  <AppMenuItemIcon>
                                    <Check />
                                  </AppMenuItemIcon>
                                  <span>Xác nhận đã thu ({formatVND(unpaidAssignments[0].soldPrice)})</span>
                                </AppMenuItem>
                                <AppMenuItem onSelect={() => requestCancelUnpaid(item, unpaidAssignments[0])}>
                                  <AppMenuItemIcon>
                                    <RotateCcw />
                                  </AppMenuItemIcon>
                                  <span>Thu hồi tài khoản về kho</span>
                                </AppMenuItem>
                                <AppMenuSeparator />
                              </>
                            )}
                            {remaining > 0 && activeAssignments.length > 0 && (
                              <AppMenuItem onSelect={() => handleOpenDelivery(item)}>
                                <AppMenuItemIcon>
                                  <Send />
                                </AppMenuItemIcon>
                                <span>Copy tin nhắn giao khách</span>
                              </AppMenuItem>
                            )}
                            <AppMenuItem onSelect={() => onEditItem(item)}>
                              <AppMenuItemIcon>
                                <Edit3 />
                              </AppMenuItemIcon>
                              <span>Chỉnh sửa</span>
                            </AppMenuItem>
                            {item.status !== 'faulty' && (
                              <AppMenuItem onSelect={() => onWarrantyItem(item)}>
                                <AppMenuItemIcon>
                                  <ShieldAlert />
                                </AppMenuItemIcon>
                                <span>Đổi bảo hành / Báo lỗi</span>
                              </AppMenuItem>
                            )}
                            <AppMenuSeparator />
                            <AppMenuItem
                              destructive
                              onSelect={() => setDeleteTarget({ type: 'single', item })}
                            >
                              <AppMenuItemIcon>
                                <Trash2 />
                              </AppMenuItemIcon>
                              <span>Xóa khỏi kho</span>
                            </AppMenuItem>
                          </AppMenuContent>
                        </AppMenu>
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

      <AppConfirmAlert
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null)
        }}
        title={
          deleteTarget?.type === 'bulk'
            ? `Xóa ${deleteTarget.items.length} mục khỏi kho?`
            : 'Xóa sản phẩm khỏi kho?'
        }
        description={
          deleteTarget?.type === 'bulk' ? (
            <>
              Bạn sắp xóa vĩnh viễn <b>{deleteTarget.items.length}</b> tài khoản / mã key đã chọn khỏi Kho hàng.
              {deleteTarget.items.some((it) => getActiveAssignments(it).length > 0)
                ? ' Lưu ý: một số mục đang có khách sử dụng hoặc chờ thanh toán — thông tin đơn bảo hành đi kèm sẽ bị xóa theo.'
                : ' Hành động này không thể hoàn tác.'}
            </>
          ) : deleteTarget?.type === 'single' ? (
            <>
              Bạn chắc chắn muốn xóa{' '}
              <span className="font-mono font-semibold text-neutral-900 dark:text-white">
                {getItemPrimaryLabel(deleteTarget.item, catMap.get(deleteTarget.item.categoryId))}
              </span>{' '}
              khỏi Kho hàng?
              {getActiveAssignments(deleteTarget.item).length > 0
                ? ' Mục này hiện đang có khách sử dụng — lịch sử gán khách trên mục này sẽ bị xóa theo.'
                : ' Hành động này không thể hoàn tác.'}
            </>
          ) : null
        }
        confirmLabel={
          deleteTarget?.type === 'bulk'
            ? `Xóa ${deleteTarget.items.length} mục`
            : 'Xóa khỏi kho'
        }
        onConfirm={async () => {
          if (!deleteTarget) return
          if (deleteTarget.type === 'bulk') {
            const count = deleteTarget.items.length
            await onBulkDelete(deleteTarget.items.map((i) => i.id))
            setSelectedIds(new Set())
            toast.success(`Đã xóa ${count} mục khỏi kho.`)
          } else {
            await onDeleteItem(deleteTarget.item)
            setSelectedIds((prev) => {
              const next = new Set(prev)
              next.delete(deleteTarget.item.id)
              return next
            })
            toast.success('Đã xóa mục khỏi kho.')
          }
          setDeleteTarget(null)
        }}
      />
      <PendingConfirmAlert prompt={pendingConfirm} onClose={() => setPendingConfirm(null)} />
    </div>
  )
}
