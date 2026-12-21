import { useEffect, useState } from 'react'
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
  AppTabs,
  toast,
} from '@/components/ui'
import type { SellDirectMailInput } from '@/hooks/useSellerStore'
import type { MailEntry, PaymentStatus } from '@/types/seller'
import { formatVND, todayDateStr } from '@/utils/format'

export function SellMailModal({
  open,
  onOpenChange,
  mail,
  onSell,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  mail: MailEntry | null
  onSell: (mailId: string, input: SellDirectMailInput) => Promise<unknown>
}) {
  const [soldPrice, setSoldPrice] = useState('35000')
  const [customerName, setCustomerName] = useState('')
  const [customerContact, setCustomerContact] = useState('')
  const [saleDate, setSaleDate] = useState(todayDateStr())
  const [note, setNote] = useState('')
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus>('paid')
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (!open || !mail) return
    setSoldPrice(String(Math.max(mail.costPrice + 15000, 35000)))
    setCustomerName('')
    setCustomerContact('')
    setSaleDate(todayDateStr())
    setNote('')
    setPaymentStatus('paid')
  }, [open, mail])

  const parsedPrice = Math.max(0, Number(soldPrice.replace(/[^\d]/g, '')) || 0)
  const estProfit = parsedPrice - (mail?.costPrice ?? 0)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!mail) return
    setSubmitting(true)
    try {
      await onSell(mail.id, {
        customerName: customerName.trim() || 'Khách lẻ',
        customerContact: customerContact.trim() || undefined,
        soldPrice: parsedPrice,
        saleDate: saleDate || undefined,
        note: note.trim() || undefined,
        paymentStatus,
      })
      toast.success(
        paymentStatus === 'unpaid'
          ? `Đã giao mail cho khách kiểm tra · Chờ thanh toán ${formatVND(parsedPrice)}`
          : `Đã bán mail lẻ · +${formatVND(parsedPrice)}`,
      )
      onOpenChange(false)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Lỗi khi bán mail lẻ.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AppDialog
      open={open}
      onOpenChange={onOpenChange}
      snapPoints={[0.68, 0.94]}
      defaultSnapPoint={0.68}
    >
      <AppDialogContent className="md:max-w-lg">
        <AppDialogHeader>
          <AppDialogTitle>Bán mail lẻ</AppDialogTitle>
          <AppDialogDescription className="truncate font-mono text-xs">
            {mail?.email}
          </AppDialogDescription>
        </AppDialogHeader>

        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          <AppDialogBody className="space-y-3.5">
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
                  <span>Giá nhập mail</span>
                  <span className="font-mono">{formatVND(mail?.costPrice ?? 0)}</span>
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
                  onChange={setSaleDate}
                  label="Chọn ngày xuất hàng"
                  className="w-full justify-start"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <span className="text-xs font-medium opacity-70">Ghi chú</span>
                <AppInput
                  value={note}
                  onValueChange={setNote}
                  placeholder="VD: Đã giao mail chưa kích hoạt..."
                  clearLabel="Xóa"
                  className="w-full"
                />
              </div>
            </div>

            <div className="flex flex-col gap-1.5 pb-2">
              <span className="text-xs font-medium opacity-70">Trạng thái thanh toán</span>
              <AppTabs
                aria-label="Trạng thái thanh toán mail lẻ"
                value={paymentStatus}
                onValueChange={setPaymentStatus}
                size="md"
                stretch
                options={[
                  { value: 'paid', label: 'Đã thanh toán' },
                  { value: 'unpaid', label: 'Chờ thanh toán (Khách kiểm tra)' },
                ]}
              />
            </div>
          </AppDialogBody>

          <AppDialogFooter>
            <AppDialogClose variant="quiet">Hủy</AppDialogClose>
            <AppButton variant="primary" type="submit" disabled={submitting} className="px-5">
              {submitting
                ? 'Đang lưu...'
                : paymentStatus === 'unpaid'
                  ? `Giao kiểm tra · Chờ ${formatVND(parsedPrice)}`
                  : `Bán mail · ${formatVND(parsedPrice)}`}
            </AppButton>
          </AppDialogFooter>
        </form>
      </AppDialogContent>
    </AppDialog>
  )
}
