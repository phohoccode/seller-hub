import { Check, Copy } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import {
  AppButton,
  AppDatePicker,
  AppDialog,
  AppDialogBody,
  AppDialogClose,
  AppDialogContent,
  AppDialogDescription,
  AppDialogFooter,
  AppDialogHeader,
  AppDialogTitle,
  AppInput,
  AppSelect,
  AppTabs,
  toast,
} from '@/components/ui'
import type { SellSlotInput } from '@/hooks/useSellerStore'
import type { InventoryItem, PaymentStatus, ProductCategory } from '@/types/seller'
import {
  addDaysToDate,
  formatDateVN,
  formatVND,
  getItemPrimaryLabel,
  getRemainingSlots,
  todayDateStr,
} from '@/utils/format'

const EXPIRY_PRESETS = [
  { label: '+30 ngày', days: 30 },
  { label: '+90 ngày', days: 90 },
  { label: '+365 ngày', days: 365 },
]

export function QuickSellModal({
  open,
  onOpenChange,
  preselectedItem,
  items,
  categories,
  onSell,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  preselectedItem?: InventoryItem | null
  items: InventoryItem[]
  categories: ProductCategory[]
  onSell: (itemId: string, input: SellSlotInput) => Promise<{ deliveryMessage: string }>
}) {
  const catMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories])

  const sellableItems = useMemo(
    () =>
      items
        .filter((it) => getRemainingSlots(it) > 0)
        .sort((a, b) => {
          if (a.originExpiry && b.originExpiry) return a.originExpiry.localeCompare(b.originExpiry)
          if (a.originExpiry) return -1
          if (b.originExpiry) return 1
          return 0
        }),
    [items],
  )

  const sellableOptions = useMemo(
    () =>
      sellableItems.map((it) => {
        const cat = catMap.get(it.categoryId)
        const slotsLeft = getRemainingSlots(it)
        const slotNote = it.totalSlots > 1 ? ` · còn ${slotsLeft}/${it.totalSlots} slot` : ''
        return {
          value: it.id,
          label: `${getItemPrimaryLabel(it, cat)}${cat?.name ? ` · ${cat.name}` : ''}${slotNote}`,
        }
      }),
    [sellableItems, catMap],
  )

  const [selectedItemId, setSelectedItemId] = useState('')
  const [soldPrice, setSoldPrice] = useState('0')
  const [customerName, setCustomerName] = useState('')
  const [customerContact, setCustomerContact] = useState('')
  const [saleDate, setSaleDate] = useState(todayDateStr())
  const [customerExpiry, setCustomerExpiry] = useState('')
  const [expiryTouched, setExpiryTouched] = useState(false)
  const [note, setNote] = useState('')
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus>('paid')
  const [submitting, setSubmitting] = useState(false)
  const [deliveryMsg, setDeliveryMsg] = useState<string | null>(null)
  const [submittedResult, setSubmittedResult] = useState<{
    paymentStatus: PaymentStatus
    price: number
    saleDate: string
  } | null>(null)
  const [copied, setCopied] = useState(false)

  const safePreselected =
    preselectedItem && getRemainingSlots(preselectedItem) > 0 ? preselectedItem : null
  const activeItem =
    safePreselected ??
    sellableItems.find((it) => it.id === selectedItemId) ??
    sellableItems[0] ??
    null
  const activeCat = activeItem ? catMap.get(activeItem.categoryId) : undefined

  useEffect(() => {
    if (!open) return
    const target = safePreselected ?? sellableItems[0] ?? null
    const today = todayDateStr()
    setSelectedItemId(target?.id ?? '')
    const cat = target ? catMap.get(target.categoryId) : undefined
    setSoldPrice(String(cat?.defaultPrice ?? 0))
    setCustomerName('')
    setCustomerContact('')
    setSaleDate(today)
    setCustomerExpiry(addDaysToDate(today, cat?.defaultWarrantyDays ?? 30))
    setExpiryTouched(false)
    setNote('')
    setPaymentStatus('paid')
    setDeliveryMsg(null)
    setSubmittedResult(null)
    setCopied(false)
  }, [open, preselectedItem]) // eslint-disable-line react-hooks/exhaustive-deps

  const handlePickItem = (nextId: string | null) => {
    if (!nextId) return
    setSelectedItemId(nextId)
    const target = sellableItems.find((i) => i.id === nextId)
    if (target?.kind === 'key') setPaymentStatus('paid')
    const cat = target ? catMap.get(target.categoryId) : undefined
    if (cat) {
      setSoldPrice(String(cat.defaultPrice))
      setCustomerExpiry(addDaysToDate(saleDate || todayDateStr(), cat.defaultWarrantyDays))
      setExpiryTouched(false)
    }
  }

  const handleSaleDateChange = (nextDate: string) => {
    setSaleDate(nextDate)
    if (!expiryTouched) {
      setCustomerExpiry(addDaysToDate(nextDate, activeCat?.defaultWarrantyDays ?? 30))
    }
  }

  const isKeyItem = activeItem?.kind === 'key'
  const effectivePaymentStatus: PaymentStatus = isKeyItem ? 'paid' : paymentStatus

  const parsedPrice = Math.max(0, Number(soldPrice.replace(/[^\d]/g, '')) || 0)
  const unitCost = activeItem ? Math.round(activeItem.costPrice / Math.max(1, activeItem.totalSlots)) : 0
  const estProfit = parsedPrice - unitCost

  const handleConfirmSell = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!activeItem) {
      toast.error('Không còn sản phẩm sẵn sàng trong kho.')
      return
    }
    setSubmitting(true)
    try {
      const chosenDate = saleDate || todayDateStr()
      const res = await onSell(activeItem.id, {
        customerName: customerName.trim() || 'Khách lẻ',
        customerContact: customerContact.trim() || undefined,
        soldPrice: parsedPrice,
        saleDate: chosenDate,
        customerExpiry: customerExpiry || undefined,
        note: note.trim() || undefined,
        paymentStatus: effectivePaymentStatus,
      })
      setSubmittedResult({
        paymentStatus: effectivePaymentStatus,
        price: parsedPrice,
        saleDate: chosenDate,
      })
      setDeliveryMsg(res.deliveryMessage)
      toast.success(
        effectivePaymentStatus === 'unpaid'
          ? `Đã giữ chỗ cho khách kiểm tra · Chờ thanh toán ${formatVND(parsedPrice)}`
          : `Đã chốt đơn · +${formatVND(parsedPrice)}`,
      )
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Lỗi khi chốt đơn.')
    } finally {
      setSubmitting(false)
    }
  }

  const handleCopy = async () => {
    if (!deliveryMsg) return
    try {
      await navigator.clipboard.writeText(deliveryMsg)
      setCopied(true)
      toast.success('Đã sao chép tin nhắn giao khách.')
      setTimeout(() => setCopied(false), 2000)
    } catch {
      toast.error('Không thể tự động sao chép, vui lòng bôi đen để copy.')
    }
  }

  return (
    <AppDialog
      open={open}
      onOpenChange={onOpenChange}
      snapPoints={deliveryMsg !== null || !activeItem ? ['content'] : [0.68, 0.94]}
      defaultSnapPoint={deliveryMsg !== null || !activeItem ? 'content' : 0.68}
    >
      <AppDialogContent className="md:max-w-xl">
        {deliveryMsg !== null ? (
          <>
            <AppDialogHeader>
              <AppDialogTitle>
                {submittedResult?.paymentStatus === 'unpaid'
                  ? 'Đã giao tài khoản cho khách kiểm tra'
                  : 'Chốt đơn thành công'}
              </AppDialogTitle>
              <AppDialogDescription>
                {submittedResult?.paymentStatus === 'unpaid'
                  ? `Đã giữ chỗ trong kho & chưa cộng vào doanh thu (Chờ khách chuyển ${formatVND(submittedResult.price)}).`
                  : `Đã cập nhật tồn kho & cộng ${formatVND(submittedResult?.price ?? parsedPrice)} vào Doanh thu (${formatDateVN(submittedResult?.saleDate ?? saleDate)}).`}
              </AppDialogDescription>
            </AppDialogHeader>

            <AppDialogBody className="space-y-3">
              <textarea
                value={deliveryMsg}
                onChange={(e) => setDeliveryMsg(e.target.value)}
                rows={7}
                className="w-full resize-none rounded-2xl border border-black/10 bg-black/[0.03] p-3.5 font-mono text-base leading-relaxed outline-none focus:border-[#007aff] md:text-xs dark:border-white/12 dark:bg-white/[0.04]"
              />

              <div className="flex flex-wrap items-center justify-between gap-2 pb-2">
                <span className="text-xs opacity-60">Sao chép để gửi thẳng cho khách.</span>
                <AppButton
                  size="md"
                  variant="primary"
                  onClick={handleCopy}
                  icon={copied ? <Check /> : <Copy />}
                  iconPosition="start"
                >
                  {copied ? 'Đã sao chép' : 'Sao chép gửi khách'}
                </AppButton>
              </div>
            </AppDialogBody>

            <AppDialogFooter>
              <AppDialogClose variant="quiet">Xong</AppDialogClose>
            </AppDialogFooter>
          </>
        ) : (
          <>
            <AppDialogHeader>
              <AppDialogTitle>Bán nhanh</AppDialogTitle>
            </AppDialogHeader>

            {!activeItem ? (
              <>
                <AppDialogBody>
                  <div className="py-6 text-center text-sm opacity-70">
                    Hiện không còn Tài khoản hoặc Key nào sẵn sàng trong kho.
                  </div>
                </AppDialogBody>
                <AppDialogFooter>
                  <AppDialogClose variant="quiet">Đóng</AppDialogClose>
                </AppDialogFooter>
              </>
            ) : (
              <form onSubmit={handleConfirmSell} className="flex min-h-0 flex-1 flex-col">
                <AppDialogBody className="space-y-3.5">
                {!safePreselected ? (
                  <AppSelect
                    label={`Chọn Tài khoản / Key xuất kho${activeCat ? ` (${activeCat.name})` : ''}`}
                    options={sellableOptions}
                    value={activeItem.id}
                    onValueChange={handlePickItem}
                  />
                ) : (
                  <div className="flex items-center justify-between gap-2 border-y border-black/8 py-2.5 dark:border-white/10">
                    <div className="min-w-0">
                      <div className="text-xs opacity-60">{activeCat?.name}</div>
                      <div className="truncate font-mono text-sm font-semibold">
                        {getItemPrimaryLabel(activeItem, activeCat)}
                      </div>
                    </div>
                    <div className="shrink-0 text-right text-xs opacity-70">
                      <div className="font-medium text-emerald-600 dark:text-emerald-400">Sẵn sàng bán</div>
                      {activeItem.originExpiry && <div>Hạn trong kho: {formatDateVN(activeItem.originExpiry)}</div>}
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="flex min-w-0 flex-col gap-1.5">
                    <span className="text-xs font-medium opacity-70">Giá bán (VNĐ) *</span>
                    <AppInput
                      type="number"
                      min={0}
                      step={1000}
                      required
                      clearable={false}
                      value={soldPrice}
                      onValueChange={setSoldPrice}
                      className="w-full"
                    />
                  </div>
                  <div className="flex flex-col justify-center gap-0.5 px-1 text-xs">
                    <div className="flex justify-between opacity-65">
                      <span>Giá vốn</span>
                      <span className="font-mono">{formatVND(unitCost)}</span>
                    </div>
                    <div className="flex justify-between font-semibold">
                      <span>Lãi ước tính</span>
                      <span className="font-mono">{formatVND(estProfit, true)}</span>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="flex min-w-0 flex-col gap-1.5">
                    <span className="text-xs font-medium opacity-70">Tên khách hàng</span>
                    <AppInput
                      value={customerName}
                      onValueChange={setCustomerName}
                      placeholder="Khách lẻ"
                      clearLabel="Xóa"
                      className="w-full"
                    />
                  </div>
                  <div className="flex min-w-0 flex-col gap-1.5">
                    <span className="text-xs font-medium opacity-70">Zalo / FB / SĐT</span>
                    <AppInput
                      value={customerContact}
                      onValueChange={setCustomerContact}
                      placeholder="Zalo 09..."
                      clearLabel="Xóa"
                      className="w-full"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="flex min-w-0 flex-col gap-1.5">
                    <span className="text-xs font-medium opacity-70">Ngày xuất / Ngày bán</span>
                    <AppDatePicker
                      surface="dialog"
                      value={saleDate}
                      onChange={handleSaleDateChange}
                      label="Chọn ngày xuất hàng"
                      className="w-full justify-start"
                    />
                  </div>

                  <div className="flex min-w-0 flex-col gap-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-xs">
                      <span className="font-medium opacity-70">Hạn bảo hành khách</span>
                      <div className="flex shrink-0 items-center gap-1">
                        {EXPIRY_PRESETS.map((p) => (
                          <button
                            key={p.days}
                            type="button"
                            onClick={() => {
                              setCustomerExpiry(addDaysToDate(saleDate || todayDateStr(), p.days))
                              setExpiryTouched(true)
                            }}
                            className="shrink-0 cursor-pointer whitespace-nowrap rounded-full px-1.5 py-0.5 text-[11px] font-medium text-[#007aff] transition hover:bg-[#007aff]/10"
                          >
                            {p.label}
                          </button>
                        ))}
                      </div>
                    </div>
                    <AppDatePicker
                      surface="dialog"
                      value={customerExpiry}
                      onChange={(d) => {
                        setCustomerExpiry(d)
                        setExpiryTouched(true)
                      }}
                      label="Chọn hạn bảo hành khách"
                      className="w-full justify-start"
                    />
                  </div>
                </div>

                <div className="flex flex-col gap-1.5 pb-2">
                  <span className="text-xs font-medium opacity-70">Trạng thái thanh toán</span>
                  <AppTabs
                    aria-label="Trạng thái thanh toán"
                    value={effectivePaymentStatus}
                    onValueChange={setPaymentStatus}
                    size="md"
                    stretch
                    options={[
                      { value: 'paid', label: 'Đã thanh toán' },
                      {
                        value: 'unpaid',
                        label: 'Chờ thanh toán (Khách kiểm tra)',
                        disabled: isKeyItem,
                      },
                    ]}
                  />
                  {isKeyItem ? (
                    <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                      Key nâng cấp không hỗ trợ dùng thử — cần thanh toán ngay khi giao.
                    </p>
                  ) : effectivePaymentStatus === 'unpaid' ? (
                    <p className="text-[11px] font-medium text-amber-600 dark:text-amber-400">
                      Tài khoản sẽ giữ chỗ để khách kiểm tra và CHƯA tính vào doanh thu cho tới khi bấm Đã thu tiền.
                    </p>
                  ) : null}
                </div>

                <div className="flex flex-col gap-1.5 pb-2">
                  <span className="text-xs font-medium opacity-70">Ghi chú đơn</span>
                  <AppInput
                    value={note}
                    onValueChange={setNote}
                    placeholder="VD: Đã chuyển khoản VCB..."
                    clearLabel="Xóa"
                    className="w-full"
                  />
                </div>
                </AppDialogBody>

                <AppDialogFooter>
                  <AppDialogClose variant="quiet">Hủy</AppDialogClose>
                  <AppButton variant="primary" type="submit" disabled={submitting} className="px-5">
                    {submitting
                      ? 'Đang lưu...'
                      : effectivePaymentStatus === 'unpaid'
                        ? `Giao kiểm tra · Chờ ${formatVND(parsedPrice)}`
                        : `Chốt bán · ${formatVND(parsedPrice)}`}
                  </AppButton>
                </AppDialogFooter>
              </form>
            )}
          </>
        )}
      </AppDialogContent>
    </AppDialog>
  )
}
