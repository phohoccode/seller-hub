import { useEffect, useState } from 'react'
import {
  AppButton,
  AppCheckbox,
  AppDatePicker,
  AppDialog,
  AppDialogBody,
  AppDialogClose,
  AppDialogContent,
  AppDialogFooter,
  AppDialogHeader,
  AppDialogTitle,
  AppInput,
  AppPasswordInput,
  AppSelect,
  toast,
} from '@/components/ui'
import type { NewMailInput } from '@/hooks/useSellerStore'
import type { MailEntry, MailProvider } from '@/types/seller'
import {
  MAIL_PROVIDER_LABELS,
  formatDateVN,
  formatVND,
  getMailImportDate,
  inferMailProvider,
  todayDateStr,
} from '@/utils/format'

const PROVIDER_OPTIONS = (Object.keys(MAIL_PROVIDER_LABELS) as MailProvider[]).map((key) => ({
  value: key,
  label: MAIL_PROVIDER_LABELS[key],
}))

export function AddEditMailModal({
  open,
  onOpenChange,
  editingMail,
  onCreate,
  onUpdate,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  editingMail?: MailEntry | null
  onCreate: (input: NewMailInput, recordExpenseToday: boolean) => Promise<unknown>
  onUpdate: (id: string, patch: Partial<MailEntry>) => Promise<unknown>
}) {
  const isEdit = Boolean(editingMail)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [twoFactor, setTwoFactor] = useState('')
  const [recoveryEmail, setRecoveryEmail] = useState('')
  const [provider, setProvider] = useState<MailProvider>('gmail')
  const [providerTouched, setProviderTouched] = useState(false)
  const [costPrice, setCostPrice] = useState('12000')
  const [importDate, setImportDate] = useState(todayDateStr())
  const [source, setSource] = useState('')
  const [note, setNote] = useState('')
  const [recordExpense, setRecordExpense] = useState(true)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!open) return
    if (editingMail) {
      setEmail(editingMail.email)
      setPassword(editingMail.password ?? '')
      setTwoFactor(editingMail.twoFactor ?? '')
      setRecoveryEmail(editingMail.recoveryEmail ?? '')
      setProvider(editingMail.provider)
      setProviderTouched(true)
      setCostPrice(String(editingMail.costPrice))
      setImportDate(getMailImportDate(editingMail))
      setSource(editingMail.source ?? '')
      setNote(editingMail.note ?? '')
      setRecordExpense(false)
    } else {
      setEmail('')
      setPassword('')
      setTwoFactor('')
      setRecoveryEmail('')
      setProvider('gmail')
      setProviderTouched(false)
      setCostPrice('12000')
      setImportDate(todayDateStr())
      setSource('')
      setNote('')
      setRecordExpense(true)
    }
  }, [open, editingMail])

  const handleEmailChange = (val: string) => {
    setEmail(val)
    if (!providerTouched && val.includes('@')) {
      setProvider(inferMailProvider(val))
    }
  }

  const parsedCost = Math.max(0, Number(costPrice.replace(/[^\d]/g, '')) || 0)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      toast.error('Vui lòng nhập địa chỉ Email hợp lệ.')
      return
    }
    setSaving(true)
    try {
      if (isEdit && editingMail) {
        await onUpdate(editingMail.id, {
          email: email.trim(),
          password: password.trim() || undefined,
          twoFactor: twoFactor.trim() || undefined,
          recoveryEmail: recoveryEmail.trim() || undefined,
          provider,
          costPrice: parsedCost,
          importDate: importDate || undefined,
          source: source.trim() || undefined,
          note: note.trim() || undefined,
        })
        toast.success('Đã cập nhật thông tin mail.')
      } else {
        await onCreate(
          {
            email: email.trim(),
            password,
            twoFactor,
            recoveryEmail,
            provider,
            costPrice: parsedCost,
            importDate: importDate || undefined,
            source,
            note,
          },
          recordExpense,
        )
        toast.success('Đã thêm mail mới vào Kho Mail.')
      }
      onOpenChange(false)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Lỗi khi lưu thông tin mail.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <AppDialog
      open={open}
      onOpenChange={onOpenChange}
      snapPoints={[0.68, 0.94]}
      defaultSnapPoint={0.68}
    >
      <AppDialogContent className="md:max-w-xl">
        <AppDialogHeader>
          <AppDialogTitle>{isEdit ? 'Chỉnh sửa thông tin Mail' : 'Thêm Mail vào kho'}</AppDialogTitle>
        </AppDialogHeader>

        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          <AppDialogBody className="space-y-3.5">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="flex min-w-0 flex-col gap-1.5">
                <span className="text-xs font-medium opacity-70">Địa chỉ Email *</span>
                <AppInput
                  type="email"
                  required
                  value={email}
                  onValueChange={handleEmailChange}
                  placeholder="fresh.mail@gmail.com"
                  clearLabel="Xóa"
                  className="w-full"
                />
              </div>
              <div className="flex min-w-0 flex-col gap-1.5">
                <span className="text-xs font-medium opacity-70">Mật khẩu mail</span>
                <AppPasswordInput
                  value={password}
                  onValueChange={setPassword}
                  placeholder="Mật khẩu mail gốc"
                  className="w-full"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="flex min-w-0 flex-col gap-1.5">
                <span className="text-xs font-medium opacity-70">Mã bí mật 2FA</span>
                <AppInput
                  value={twoFactor}
                  onValueChange={setTwoFactor}
                  placeholder="JBSWY3DPEHPK3PXP"
                  clearLabel="Xóa"
                  className="w-full"
                />
              </div>
              <div className="flex min-w-0 flex-col gap-1.5">
                <span className="text-xs font-medium opacity-70">Mail khôi phục</span>
                <AppInput
                  value={recoveryEmail}
                  onValueChange={setRecoveryEmail}
                  placeholder="recovery@outlook.com"
                  clearLabel="Xóa"
                  className="w-full"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <AppSelect
                label="Loại Mail"
                options={PROVIDER_OPTIONS}
                value={provider}
                onValueChange={(v) => {
                  if (v) {
                    setProvider(v as MailProvider)
                    setProviderTouched(true)
                  }
                }}
              />
              <div className="flex min-w-0 flex-col gap-1.5">
                <span className="text-xs font-medium opacity-70">Giá nhập mail (VNĐ)</span>
                <AppInput
                  type="number"
                  min={0}
                  step={1000}
                  clearable={false}
                  value={costPrice}
                  onValueChange={setCostPrice}
                  className="w-full"
                />
              </div>
              <div className="flex min-w-0 flex-col gap-1.5">
                <span className="text-xs font-medium opacity-70">Ngày nhập hàng</span>
                <AppDatePicker
                  surface="dialog"
                  value={importDate}
                  onChange={setImportDate}
                  label="Chọn ngày nhập hàng"
                  className="w-full justify-start"
                />
              </div>
              <div className="flex min-w-0 flex-col gap-1.5">
                <span className="text-xs font-medium opacity-70">Nguồn nhập / Nhà cung cấp</span>
                <AppInput
                  value={source}
                  onValueChange={setSource}
                  placeholder="Kho Mail Cổ..."
                  clearLabel="Xóa"
                  className="w-full"
                />
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <span className="text-xs font-medium opacity-70">Ghi chú</span>
              <AppInput
                value={note}
                onValueChange={setNote}
                placeholder="VD: Mail cổ 2022 sạch, chưa kích hoạt gói AI..."
                clearLabel="Xóa"
                className="w-full"
              />
            </div>

            {!isEdit && parsedCost > 0 && (
              <div className="pt-1 pb-2">
                <AppCheckbox
                  checked={recordExpense}
                  onChange={setRecordExpense}
                  label={`Ghi nhận Chi nhập mail (${formatDateVN(importDate)} · ${formatVND(parsedCost)})`}
                  description="Bỏ chọn nếu đây là mail cũ bạn đã thanh toán từ trước."
                />
              </div>
            )}
          </AppDialogBody>

          <AppDialogFooter>
            <AppDialogClose variant="quiet">Hủy</AppDialogClose>
            <AppButton variant="primary" type="submit" disabled={saving} className="px-5">
              {saving ? 'Đang lưu...' : isEdit ? 'Lưu thay đổi' : 'Thêm Mail'}
            </AppButton>
          </AppDialogFooter>
        </form>
      </AppDialogContent>
    </AppDialog>
  )
}
