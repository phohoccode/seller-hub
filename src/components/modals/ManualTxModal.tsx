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
import type { ManualTxInput } from '@/hooks/useSellerStore'
import type { TransactionCategory, TransactionType } from '@/types/seller'
import { TX_CATEGORY_LABELS, todayDateStr } from '@/utils/format'

const INCOME_CATEGORIES: TransactionCategory[] = ['service', 'sale', 'other']
const EXPENSE_CATEGORIES: TransactionCategory[] = ['stock_import', 'ads', 'tool_fee', 'refund', 'other']

export function ManualTxModal({
  open,
  onOpenChange,
  defaultType = 'expense',
  defaultDate,
  onSubmit,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  defaultType?: TransactionType
  defaultDate?: string
  onSubmit: (input: ManualTxInput) => Promise<unknown>
}) {
  const [type, setType] = useState<TransactionType>(defaultType)
  const [category, setCategory] = useState<TransactionCategory>(
    defaultType === 'income' ? 'service' : 'ads',
  )
  const [amount, setAmount] = useState('')
  const [date, setDate] = useState(defaultDate || todayDateStr())
  const [title, setTitle] = useState('')
  const [customerName, setCustomerName] = useState('')
  const [note, setNote] = useState('')
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (open) {
      setType(defaultType)
      setCategory(defaultType === 'income' ? 'service' : 'ads')
      setAmount('')
      setDate(defaultDate || todayDateStr())
      setTitle('')
      setCustomerName('')
      setNote('')
    }
  }, [open, defaultType, defaultDate])

  const handleTypeChange = (next: TransactionType) => {
    setType(next)
    setCategory(next === 'income' ? 'service' : 'ads')
  }

  const categoryOptions = useMemo(() => {
    const list = type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES
    return list.map((c) => ({ value: c, label: TX_CATEGORY_LABELS[c] }))
  }, [type])

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    const numAmount = Number(amount.replace(/[^\d]/g, ''))
    if (!numAmount || numAmount <= 0) {
      toast.error('Vui lòng nhập số tiền lớn hơn 0.')
      return
    }
    if (!title.trim()) {
      toast.error('Vui lòng nhập nội dung giao dịch.')
      return
    }
    setSubmitting(true)
    try {
      await onSubmit({
        type,
        category,
        amount: numAmount,
        date,
        title: title.trim(),
        customerName: customerName.trim() || undefined,
        note: note.trim() || undefined,
      })
      toast.success(type === 'income' ? 'Đã ghi khoản Thu.' : 'Đã ghi khoản Chi.')
      onOpenChange(false)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Lỗi khi lưu giao dịch.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AppDialog open={open} onOpenChange={onOpenChange}>
      <AppDialogContent className="md:max-w-[34rem]">
        <AppDialogHeader>
          <AppDialogTitle>Ghi Thu / Chi thủ công</AppDialogTitle>
          <AppDialogDescription>
            Ghi các khoản ngoài kho như dịch vụ nâng hộ, cọc, quảng cáo, proxy, hoàn tiền...
          </AppDialogDescription>
        </AppDialogHeader>

        <form onSubmit={handleSave} className="flex min-h-0 flex-1 flex-col">
          <AppDialogBody className="space-y-3.5">
          <AppTabs
            aria-label="Loại giao dịch"
            value={type}
            onValueChange={handleTypeChange}
            size="lg"
            stretch
            options={[
              { value: 'income', label: 'Khoản Thu (+)' },
              { value: 'expense', label: 'Khoản Chi (-)' },
            ]}
          />

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="flex min-w-0 flex-col gap-1.5">
              <span className="text-xs font-medium opacity-70">Số tiền (VNĐ) *</span>
              <AppInput
                type="number"
                min={0}
                step={1000}
                required
                clearable={false}
                value={amount}
                onValueChange={setAmount}
                placeholder="150000"
                className="w-full"
              />
            </div>

            <div className="flex min-w-0 flex-col gap-1.5">
              <span className="text-xs font-medium opacity-70">Ngày ghi nhận</span>
              <AppDatePicker
                surface="dialog"
                value={date}
                onChange={setDate}
                label="Chọn ngày ghi nhận"
                className="w-full justify-start"
              />
            </div>
          </div>

          <AppSelect
            label="Phân loại"
            options={categoryOptions}
            value={category}
            onValueChange={(v) => v && setCategory(v as TransactionCategory)}
          />

          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-medium opacity-70">Nội dung *</span>
            <AppInput
              required
              value={title}
              onValueChange={setTitle}
              placeholder={
                type === 'income'
                  ? 'Nâng cấp trực tiếp Gemini Pro...'
                  : 'Chạy ads / Chi phí công cụ...'
              }
              clearLabel="Xóa"
              className="w-full"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="flex min-w-0 flex-col gap-1.5">
              <span className="text-xs font-medium opacity-70">Khách / Đối tác</span>
              <AppInput
                value={customerName}
                onValueChange={setCustomerName}
                placeholder="Tùy chọn"
                clearLabel="Xóa"
                className="w-full"
              />
            </div>
            <div className="flex min-w-0 flex-col gap-1.5 pb-2">
              <span className="text-xs font-medium opacity-70">Ghi chú</span>
              <AppInput
                value={note}
                onValueChange={setNote}
                placeholder="Tùy chọn"
                clearLabel="Xóa"
                className="w-full"
              />
            </div>
          </div>
          </AppDialogBody>

          <AppDialogFooter>
            <AppDialogClose variant="quiet">Hủy</AppDialogClose>
            <AppButton variant="primary" type="submit" disabled={submitting} className="px-5">
              {submitting ? 'Đang lưu...' : type === 'income' ? 'Lưu Khoản Thu' : 'Lưu Khoản Chi'}
            </AppButton>
          </AppDialogFooter>
        </form>
      </AppDialogContent>
    </AppDialog>
  )
}
