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
  AppPasswordInput,
  AppSelect,
  AppTabs,
  toast,
} from '@/components/ui'
import type { NewServiceOrderInput, SellSlotInput } from '@/hooks/useSellerStore'
import type {
  InventoryItem,
  PaymentStatus,
  ProductCategory,
  ServiceOrder,
} from '@/types/seller'
import { getCategoryFields } from '@/utils/accountFormats'
import {
  addDaysToDate,
  formatDateVN,
  formatVND,
  getItemPrimaryLabel,
  getRemainingSlots,
  todayDateStr,
} from '@/utils/format'

type SellMode = 'stock' | 'service'

export function QuickSellModal({
  open,
  onOpenChange,
  preselectedItem,
  initialMode = 'stock',
  initialServiceCategoryId,
  items,
  serviceOrders = [],
  categories,
  onSell,
  onCreateServiceOrder,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  preselectedItem?: InventoryItem | null
  initialMode?: SellMode
  initialServiceCategoryId?: string
  items: InventoryItem[]
  serviceOrders?: ServiceOrder[]
  categories: ProductCategory[]
  onSell: (itemId: string, input: SellSlotInput) => Promise<{ deliveryMessage: string }>
  onCreateServiceOrder: (
    input: NewServiceOrderInput,
  ) => Promise<{ order: ServiceOrder; deliveryMessage: string }>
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

  const serviceCategories = useMemo(
    () => categories.filter((c) => c.kind === 'service'),
    [categories],
  )
  const serviceCatChoices = serviceCategories.length > 0 ? serviceCategories : categories
  const serviceCategoryOptions = useMemo(
    () => serviceCatChoices.map((c) => ({ value: c.id, label: c.name })),
    [serviceCatChoices],
  )

  const safePreselected =
    preselectedItem && getRemainingSlots(preselectedItem) > 0 ? preselectedItem : null

  const recentCustomers = useMemo(() => {
    const records: Array<{ name: string; contact?: string; email?: string; soldAt: string }> = []
    for (const it of items) {
      for (const a of it.assignments) {
        if (!a.customerName.trim() || a.customerName.trim().toLowerCase() === 'khách lẻ') continue
        records.push({ name: a.customerName.trim(), contact: a.customerContact?.trim(), soldAt: a.soldAt })
      }
    }
    for (const ord of serviceOrders) {
      if (!ord.customerName.trim() || ord.customerName.trim().toLowerCase() === 'khách lẻ') continue
      records.push({
        name: ord.customerName.trim(),
        contact: ord.customerContact?.trim(),
        email: ord.customerEmail?.trim(),
        soldAt: ord.soldAt,
      })
    }
    records.sort((a, b) => b.soldAt.localeCompare(a.soldAt))
    const byKey = new Map<string, { name: string; contact?: string; email?: string }>()
    for (const r of records) {
      const k = `${r.name.toLowerCase()}|${(r.contact ?? '').toLowerCase()}`
      const existing = byKey.get(k)
      if (!existing) {
        byKey.set(k, { name: r.name, contact: r.contact, email: r.email })
      } else if (!existing.email && r.email) {
        existing.email = r.email
      }
    }
    return Array.from(byKey.values()).slice(0, 20)
  }, [items, serviceOrders])

  const [mode, setMode] = useState<SellMode>('stock')
  const [selectedItemId, setSelectedItemId] = useState('')
  const [serviceCatId, setServiceCatId] = useState('')
  const [customerEmail, setCustomerEmail] = useState('')
  const [serviceExtraFields, setServiceExtraFields] = useState<Record<string, string>>({})
  const [supplierName, setSupplierName] = useState('')
  const [thirdPartyCost, setThirdPartyCost] = useState('0')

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
    kind: SellMode
    paymentStatus: PaymentStatus
    price: number
    saleDate: string
    customerEmail?: string
    thirdPartyCost?: number
  } | null>(null)
  const [copiedKey, setCopiedKey] = useState<string | null>(null)

  const activeItem =
    safePreselected ??
    sellableItems.find((it) => it.id === selectedItemId) ??
    sellableItems[0] ??
    null
  const activeStockCat = activeItem ? catMap.get(activeItem.categoryId) : undefined
  const activeServiceCat =
    serviceCatChoices.find((c) => c.id === serviceCatId) ?? serviceCatChoices[0] ?? null
  const activeServiceCustomFields = useMemo(
    () =>
      activeServiceCat && activeServiceCat.kind === 'service'
        ? getCategoryFields(activeServiceCat).filter((f) => f.key !== 'email')
        : [],
    [activeServiceCat],
  )

  useEffect(() => {
    if (!open) return
    const today = todayDateStr()
    const targetMode: SellMode = safePreselected
      ? 'stock'
      : initialMode === 'service' || (sellableItems.length === 0 && serviceCategories.length > 0)
        ? 'service'
        : 'stock'

    setMode(targetMode)
    const stockTarget = safePreselected ?? sellableItems[0] ?? null
    setSelectedItemId(stockTarget?.id ?? '')

    const srvTarget =
      serviceCatChoices.find((c) => c.id === initialServiceCategoryId) ??
      serviceCatChoices[0] ??
      null
    setServiceCatId(srvTarget?.id ?? '')
    setCustomerEmail('')
    setServiceExtraFields({})
    setSupplierName('')

    const initialCat =
      targetMode === 'service'
        ? srvTarget
        : stockTarget
          ? catMap.get(stockTarget.categoryId)
          : undefined

    setThirdPartyCost(String(srvTarget?.defaultCost ?? 0))
    setSoldPrice(String(initialCat?.defaultPrice ?? 0))
    setCustomerName('')
    setCustomerContact('')
    setSaleDate(today)
    setCustomerExpiry(addDaysToDate(today, initialCat?.defaultWarrantyDays ?? 30))
    setExpiryTouched(false)
    setNote('')
    setPaymentStatus('paid')
    setDeliveryMsg(null)
    setSubmittedResult(null)
    setCopiedKey(null)
  }, [open, preselectedItem, initialMode, initialServiceCategoryId]) // eslint-disable-line react-hooks/exhaustive-deps

  const handleModeSwitch = (nextMode: SellMode) => {
    setMode(nextMode)
    const cat = nextMode === 'service' ? activeServiceCat : activeStockCat
    if (cat) {
      setSoldPrice(String(cat.defaultPrice))
      if (nextMode === 'service') {
        setThirdPartyCost(String(cat.defaultCost))
      }
      setCustomerExpiry(addDaysToDate(saleDate || todayDateStr(), cat.defaultWarrantyDays))
      setExpiryTouched(false)
    }
  }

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

  const handlePickServiceCat = (nextId: string | null) => {
    if (!nextId) return
    setServiceCatId(nextId)
    const cat = serviceCatChoices.find((c) => c.id === nextId)
    if (cat) {
      setSoldPrice(String(cat.defaultPrice))
      setThirdPartyCost(String(cat.defaultCost))
      setCustomerExpiry(addDaysToDate(saleDate || todayDateStr(), cat.defaultWarrantyDays))
      setExpiryTouched(false)
    }
  }

  const handleSaleDateChange = (nextDate: string) => {
    setSaleDate(nextDate)
    if (!expiryTouched) {
      const cat = mode === 'service' ? activeServiceCat : activeStockCat
      setCustomerExpiry(addDaysToDate(nextDate, cat?.defaultWarrantyDays ?? 30))
    }
  }

  const isKeyItem = mode === 'stock' && activeItem?.kind === 'key'
  const effectivePaymentStatus: PaymentStatus = isKeyItem ? 'paid' : paymentStatus

  const parsedPrice = Math.max(0, Number(soldPrice.replace(/[^\d]/g, '')) || 0)
  const parsedThirdPartyCost = Math.max(0, Number(thirdPartyCost.replace(/[^\d]/g, '')) || 0)
  const unitCost =
    mode === 'service'
      ? parsedThirdPartyCost
      : activeItem
        ? Math.round(activeItem.costPrice / Math.max(1, activeItem.totalSlots))
        : 0
  const estProfit = parsedPrice - unitCost

  const handleConfirmSell = async (e: React.FormEvent) => {
    e.preventDefault()
    const chosenDate = saleDate || todayDateStr()

    if (mode === 'service') {
      if (!activeServiceCat) {
        toast.error('Vui lòng tạo danh mục Add Slot trong Cài đặt.')
        return
      }
      if (!customerEmail.trim()) {
        toast.error('Vui lòng nhập Email khách cần lên slot.')
        return
      }
      setSubmitting(true)
      try {
        const res = await onCreateServiceOrder({
          categoryId: activeServiceCat.id,
          customerEmail: customerEmail.trim(),
          customFields: serviceExtraFields,
          customerName: customerName.trim() || 'Khách lẻ',
          customerContact: customerContact.trim() || undefined,
          supplierName: supplierName.trim() || undefined,
          thirdPartyCost: parsedThirdPartyCost,
          soldPrice: parsedPrice,
          saleDate: chosenDate,
          customerExpiry: customerExpiry || undefined,
          note: note.trim() || undefined,
          paymentStatus: effectivePaymentStatus,
        })
        setSubmittedResult({
          kind: 'service',
          paymentStatus: effectivePaymentStatus,
          price: parsedPrice,
          saleDate: chosenDate,
          customerEmail: res.order.customerEmail,
          thirdPartyCost: res.order.thirdPartyCost,
        })
        setDeliveryMsg(res.deliveryMessage)
        toast.success(
          effectivePaymentStatus === 'unpaid'
            ? `Đã tạo đơn Add Slot (Chờ thu ${formatVND(parsedPrice)}).`
            : `Đã tạo đơn Add Slot · +${formatVND(parsedPrice)}`,
        )
      } catch (err) {
        toast.error(err instanceof Error ? err.message : 'Lỗi khi tạo đơn Add Slot.')
      } finally {
        setSubmitting(false)
      }
      return
    }

    if (!activeItem) {
      toast.error('Không còn sản phẩm sẵn sàng trong kho.')
      return
    }
    setSubmitting(true)
    try {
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
        kind: 'stock',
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
      toast.error(err instanceof Error ? err.message : 'Lỗi khi chốt bán.')
    } finally {
      setSubmitting(false)
    }
  }

  const handleCopy = async (key: string, value: string, successText: string) => {
    try {
      await navigator.clipboard.writeText(value)
      setCopiedKey(key)
      toast.success(successText)
      setTimeout(() => setCopiedKey(null), 1800)
    } catch {
      toast.error('Không thể tự động sao chép.')
    }
  }

  return (
    <AppDialog
      open={open}
      onOpenChange={onOpenChange}
      snapPoints={[0.72, 0.94]}
      defaultSnapPoint={0.72}
    >
      <AppDialogContent className="md:max-w-xl">
        {deliveryMsg !== null && submittedResult ? (
          <>
            <AppDialogHeader>
              <AppDialogTitle>
                {submittedResult.kind === 'service'
                  ? 'Đã tạo đơn Add Slot (Chờ lên slot)'
                  : submittedResult.paymentStatus === 'unpaid'
                    ? 'Đã giao kiểm tra · Chờ thanh toán'
                    : 'Chốt đơn thành công'}
              </AppDialogTitle>
              <AppDialogDescription>
                {submittedResult.kind === 'service'
                  ? `Đã ghi nhận đơn chờ lên slot${submittedResult.thirdPartyCost ? ` & chi bên thứ 3 ${formatVND(submittedResult.thirdPartyCost)}` : ''}. Copy email khách gửi bên thứ 3 ngay bên dưới.`
                  : submittedResult.paymentStatus === 'unpaid'
                    ? `Đơn ở trạng thái Chờ thanh toán (${formatVND(submittedResult.price)}). Bấm "Đã thu tiền" khi khách chuyển khoản xong.`
                    : `Đã cập nhật tồn kho & cộng ${formatVND(submittedResult.price)} vào Doanh thu (${formatDateVN(submittedResult.saleDate)}).`}
              </AppDialogDescription>
            </AppDialogHeader>

            <AppDialogBody className="space-y-3.5">
              {submittedResult.kind === 'service' && submittedResult.customerEmail && (
                <div className="space-y-2 rounded-2xl border border-[#007aff]/25 bg-[#007aff]/[0.06] p-3.5">
                  <div className="text-xs font-semibold text-[#007aff]">
                    Email khách gửi bên thứ 3
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2.5">
                    <span className="min-w-0 flex-1 break-all font-mono text-sm font-semibold text-neutral-900 dark:text-white">
                      {submittedResult.customerEmail}
                    </span>
                    <AppButton
                      size="md"
                      variant="primary"
                      onClick={() =>
                        handleCopy(
                          'email',
                          submittedResult.customerEmail!,
                          'Đã sao chép email khách để gửi bên thứ 3.',
                        )
                      }
                      icon={copiedKey === 'email' ? <Check /> : <Copy />}
                      iconPosition="start"
                    >
                      {copiedKey === 'email' ? 'Đã copy email' : 'Copy email gửi bên thứ 3'}
                    </AppButton>
                  </div>
                </div>
              )}

              <div className="space-y-1.5">
                <span className="text-xs font-medium opacity-70">
                  {submittedResult.kind === 'service'
                    ? 'Tin nhắn báo khách sau khi lên slot xong'
                    : 'Tin nhắn giao khách'}
                </span>
                <textarea
                  value={deliveryMsg}
                  onChange={(e) => setDeliveryMsg(e.target.value)}
                  rows={4}
                  className="w-full resize-none rounded-2xl border border-black/10 bg-black/[0.03] p-3.5 font-mono text-base leading-relaxed outline-none focus:border-[#007aff] md:text-xs dark:border-white/12 dark:bg-white/[0.04]"
                />
              </div>
            </AppDialogBody>

            <AppDialogFooter>
              <AppDialogClose variant="quiet">Xong</AppDialogClose>
              <AppButton
                size="md"
                variant={submittedResult.kind === 'service' ? 'secondary' : 'primary'}
                onClick={() =>
                  handleCopy('msg', deliveryMsg, 'Đã sao chép tin nhắn giao khách.')
                }
                icon={copiedKey === 'msg' ? <Check /> : <Copy />}
                iconPosition="start"
              >
                {copiedKey === 'msg' ? 'Đã sao chép' : 'Sao chép tin báo khách'}
              </AppButton>
            </AppDialogFooter>
          </>
        ) : (
          <>
            <AppDialogHeader>
              <AppDialogTitle>Bán nhanh</AppDialogTitle>
            </AppDialogHeader>

            <form onSubmit={handleConfirmSell} className="flex min-h-0 flex-1 flex-col">
              <AppDialogBody className="space-y-3.5">
                {!safePreselected && (
                  <AppTabs
                    aria-label="Chọn hình thức bán"
                    value={mode}
                    onValueChange={handleModeSwitch}
                    size="md"
                    stretch
                    options={[
                      { value: 'stock', label: `Xuất từ Kho (${sellableItems.length})` },
                      { value: 'service', label: 'Add Slot (Mail khách)' },
                    ]}
                  />
                )}

                {mode === 'stock' && !activeItem ? (
                  <div className="py-8 text-center text-sm opacity-75">
                    Hiện không còn Tài khoản hoặc Key nào sẵn sàng trong kho.
                  </div>
                ) : (
                  <>
                    {mode === 'stock' ? (
                      !safePreselected ? (
                        <AppSelect
                          label={`Chọn Tài khoản / Key xuất kho${activeStockCat ? ` (${activeStockCat.name})` : ''}`}
                          options={sellableOptions}
                          value={activeItem!.id}
                          onValueChange={handlePickItem}
                        />
                      ) : (
                        <div className="flex items-center justify-between gap-2 border-y border-black/8 py-2.5 dark:border-white/10">
                          <div className="min-w-0">
                            <div className="text-xs opacity-60">{activeStockCat?.name}</div>
                            <div className="truncate font-mono text-sm font-semibold">
                              {getItemPrimaryLabel(activeItem!, activeStockCat)}
                            </div>
                          </div>
                          <div className="shrink-0 text-right text-xs opacity-70">
                            <div className="font-medium text-emerald-600 dark:text-emerald-400">
                              Sẵn sàng bán
                            </div>
                            {activeItem!.originExpiry && (
                              <div>Hạn trong kho: {formatDateVN(activeItem!.originExpiry)}</div>
                            )}
                          </div>
                        </div>
                      )
                    ) : (
                      <div className="space-y-3">
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                          <div className="min-w-0">
                            <AppSelect
                              label="Sản phẩm / Dịch vụ Add Slot"
                              options={serviceCategoryOptions}
                              value={activeServiceCat?.id ?? ''}
                              onValueChange={handlePickServiceCat}
                            />
                          </div>

                          <div className="flex min-w-0 flex-col gap-1.5">
                            <span className="text-xs font-medium opacity-70">
                              Email khách cần lên slot *
                            </span>
                            <AppInput
                              required
                              value={customerEmail}
                              onValueChange={setCustomerEmail}
                              placeholder="khachhang@gmail.com"
                              clearLabel="Xóa"
                              className="w-full"
                              inputClassName="font-mono"
                            />
                          </div>
                        </div>

                        {activeServiceCustomFields.length > 0 && (
                          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                            {activeServiceCustomFields.map((field, idx) => {
                              const isLastOdd =
                                activeServiceCustomFields.length % 2 === 1 &&
                                idx === activeServiceCustomFields.length - 1
                              return (
                                <div
                                  key={field.id}
                                  className={`flex min-w-0 flex-col gap-1.5 ${isLastOdd ? 'sm:col-span-2' : ''}`}
                                >
                                  <span className="text-xs font-medium opacity-70">
                                    {field.label}
                                    {field.required ? ' *' : ''}
                                  </span>
                                  {field.type === 'secret' ? (
                                    <AppPasswordInput
                                      required={Boolean(field.required)}
                                      value={serviceExtraFields[field.key] ?? ''}
                                      onValueChange={(v) =>
                                        setServiceExtraFields((p) => ({ ...p, [field.key]: v }))
                                      }
                                      placeholder={field.placeholder}
                                      inputClassName="font-mono"
                                    />
                                  ) : (
                                    <AppInput
                                      required={Boolean(field.required)}
                                      value={serviceExtraFields[field.key] ?? ''}
                                      onValueChange={(v) =>
                                        setServiceExtraFields((p) => ({ ...p, [field.key]: v }))
                                      }
                                      placeholder={field.placeholder}
                                      clearLabel="Xóa"
                                      className="w-full"
                                      inputClassName="font-mono"
                                    />
                                  )}
                                </div>
                              )
                            })}
                          </div>
                        )}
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

                      {mode === 'service' ? (
                        <div className="flex min-w-0 flex-col gap-1.5">
                          <span className="text-xs font-medium opacity-70">
                            Chi bên thứ 3 (VNĐ) · Lãi{' '}
                            <b className="font-mono text-neutral-900 dark:text-white">
                              {formatVND(estProfit, true)}
                            </b>
                          </span>
                          <AppInput
                            type="number"
                            min={0}
                            step={1000}
                            clearable={false}
                            value={thirdPartyCost}
                            onValueChange={setThirdPartyCost}
                            className="w-full"
                          />
                        </div>
                      ) : (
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
                      )}
                    </div>

                    {mode === 'service' && (
                      <div className="flex min-w-0 flex-col gap-1.5">
                        <span className="text-xs font-medium opacity-70">
                          Bên thứ 3 xử lý (tùy chọn)
                        </span>
                        <AppInput
                          value={supplierName}
                          onValueChange={setSupplierName}
                          placeholder="VD: Nguồn Tele @abc / Kho A..."
                          clearLabel="Xóa"
                          className="w-full"
                        />
                      </div>
                    )}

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

                    {(() => {
                      const q = `${customerName} ${customerContact}`.trim().toLowerCase()
                      const suggestions = recentCustomers
                        .filter((c) => {
                          if (!q) return true
                          return `${c.name} ${c.contact ?? ''} ${c.email ?? ''}`
                            .toLowerCase()
                            .includes(q)
                        })
                        .filter(
                          (c) =>
                            !(
                              c.name.toLowerCase() === customerName.trim().toLowerCase() &&
                              (c.contact ?? '').toLowerCase() === customerContact.trim().toLowerCase()
                            ),
                        )
                        .slice(0, 4)
                      if (suggestions.length === 0) return null
                      return (
                        <div className="flex min-w-0 items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                          <span className="shrink-0 text-[11px] font-medium opacity-55">
                            Khách quen:
                          </span>
                          {suggestions.map((c) => (
                            <button
                              key={`${c.name}-${c.contact ?? ''}`}
                              type="button"
                              onClick={() => {
                                setCustomerName(c.name)
                                if (c.contact) setCustomerContact(c.contact)
                                if (mode === 'service' && c.email && !customerEmail.trim()) {
                                  setCustomerEmail(c.email)
                                }
                              }}
                              className="inline-flex h-6 shrink-0 cursor-pointer items-center gap-1 rounded-full border border-black/[0.08] bg-black/[0.03] px-2.5 text-[11px] font-medium text-neutral-700 transition hover:bg-black/[0.07] dark:border-white/[0.1] dark:bg-white/[0.05] dark:text-neutral-200 dark:hover:bg-white/[0.1]"
                            >
                              <span>{c.name}</span>
                              {c.contact && <span className="opacity-55">· {c.contact}</span>}
                            </button>
                          ))}
                        </div>
                      )
                    })()}

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div className="flex min-w-0 flex-col gap-1.5">
                        <span className="text-xs font-medium opacity-70">Ngày bán</span>
                        <AppDatePicker
                          surface="dialog"
                          value={saleDate}
                          onChange={handleSaleDateChange}
                          label="Chọn ngày bán"
                          className="w-full justify-start"
                        />
                      </div>

                      <div className="flex min-w-0 flex-col gap-1.5">
                        <span className="text-xs font-medium opacity-70">Hạn bảo hành khách</span>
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

                    <div className="flex flex-col gap-1.5 pb-1">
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
                            label: 'Chờ thanh toán',
                            disabled: isKeyItem,
                          },
                        ]}
                      />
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
                  </>
                )}
              </AppDialogBody>

              <AppDialogFooter>
                <AppDialogClose variant="quiet">Hủy</AppDialogClose>
                {(mode === 'service' || activeItem) && (
                  <AppButton variant="primary" type="submit" disabled={submitting} className="px-5">
                    {submitting
                      ? 'Đang lưu...'
                      : mode === 'service'
                        ? effectivePaymentStatus === 'unpaid'
                          ? `Tạo đơn · Chờ thu ${formatVND(parsedPrice)}`
                          : `Tạo đơn Add Slot · ${formatVND(parsedPrice)}`
                        : effectivePaymentStatus === 'unpaid'
                          ? `Giao kiểm tra · Chờ ${formatVND(parsedPrice)}`
                          : `Chốt bán · ${formatVND(parsedPrice)}`}
                  </AppButton>
                )}
              </AppDialogFooter>
            </form>
          </>
        )}
      </AppDialogContent>
    </AppDialog>
  )
}
