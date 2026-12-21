import { useEffect, useMemo, useState } from 'react'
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
import type { NewItemInput } from '@/hooks/useSellerStore'
import type { InventoryItem, ProductCategory } from '@/types/seller'
import { addDaysToDate, formatDateVN, formatVND, getItemImportDate, todayDateStr } from '@/utils/format'

export function AddEditItemModal({
  open,
  onOpenChange,
  categories,
  initialCategoryId,
  editingItem,
  onCreate,
  onUpdate,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  categories: ProductCategory[]
  initialCategoryId?: string
  editingItem?: InventoryItem | null
  onCreate: (input: NewItemInput, recordExpenseToday: boolean) => Promise<unknown>
  onUpdate: (id: string, patch: Partial<InventoryItem>) => Promise<unknown>
}) {
  const isEdit = Boolean(editingItem)
  const [categoryId, setCategoryId] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [twoFactor, setTwoFactor] = useState('')
  const [recoveryEmail, setRecoveryEmail] = useState('')
  const [keyCode, setKeyCode] = useState('')
  const [planLabel, setPlanLabel] = useState('')
  const [costPrice, setCostPrice] = useState('0')
  const [source, setSource] = useState('')
  const [importDate, setImportDate] = useState(todayDateStr())
  const [originExpiry, setOriginExpiry] = useState('')
  const [expiryTouched, setExpiryTouched] = useState(false)
  const [note, setNote] = useState('')
  const [recordExpense, setRecordExpense] = useState(true)
  const [saving, setSaving] = useState(false)

  const selectedCat = categories.find((c) => c.id === categoryId) ?? categories[0]
  const categoryOptions = useMemo(
    () => categories.map((c) => ({ value: c.id, label: c.name })),
    [categories],
  )

  useEffect(() => {
    if (!open) return
    if (editingItem) {
      setCategoryId(editingItem.categoryId)
      setEmail(editingItem.email ?? '')
      setPassword(editingItem.password ?? '')
      setTwoFactor(editingItem.twoFactor ?? '')
      setRecoveryEmail(editingItem.recoveryEmail ?? '')
      setKeyCode(editingItem.keyCode ?? '')
      setPlanLabel(editingItem.planLabel ?? '')
      setCostPrice(String(editingItem.costPrice))
      setSource(editingItem.source ?? '')
      setImportDate(getItemImportDate(editingItem))
      setOriginExpiry(editingItem.originExpiry ?? '')
      setExpiryTouched(true)
      setNote(editingItem.note ?? '')
      setRecordExpense(false)
    } else {
      const cat = categories.find((c) => c.id === initialCategoryId) ?? categories[0]
      const today = todayDateStr()
      setCategoryId(cat?.id ?? '')
      setEmail('')
      setPassword('')
      setTwoFactor('')
      setRecoveryEmail('')
      setKeyCode('')
      setPlanLabel(cat?.kind === 'key' ? 'Gemini Pro 12 tháng' : '')
      setCostPrice(String(cat?.defaultCost ?? 0))
      setSource('')
      setImportDate(today)
      setOriginExpiry(addDaysToDate(today, cat?.defaultWarrantyDays ?? 30))
      setExpiryTouched(false)
      setNote('')
      setRecordExpense(true)
    }
  }, [open, editingItem, initialCategoryId, categories])

  const handleCategorySwitch = (nextCatId: string | null) => {
    if (!nextCatId) return
    setCategoryId(nextCatId)
    if (!isEdit) {
      const cat = categories.find((c) => c.id === nextCatId)
      if (cat) {
        setCostPrice(String(cat.defaultCost))
        setOriginExpiry(addDaysToDate(importDate || todayDateStr(), cat.defaultWarrantyDays))
        setExpiryTouched(false)
        if (cat.kind === 'key' && !planLabel) setPlanLabel('Gemini Pro 12 tháng')
      }
    }
  }

  const handleImportDateChange = (nextDate: string) => {
    setImportDate(nextDate)
    if (!isEdit && !expiryTouched && selectedCat) {
      setOriginExpiry(addDaysToDate(nextDate, selectedCat.defaultWarrantyDays))
    }
  }

  const parsedCost = Math.max(0, Number(costPrice.replace(/[^\d]/g, '')) || 0)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedCat) return
    if (selectedCat.kind === 'account' && !email.trim()) {
      toast.error('Vui lòng nhập Email tài khoản.')
      return
    }
    if (selectedCat.kind === 'key' && !keyCode.trim()) {
      toast.error('Vui lòng nhập Mã Key.')
      return
    }

    setSaving(true)
    try {
      if (editingItem) {
        await onUpdate(editingItem.id, {
          categoryId: selectedCat.id,
          kind: selectedCat.kind,
          email: selectedCat.kind === 'account' ? email.trim() : undefined,
          password: selectedCat.kind === 'account' ? password.trim() : undefined,
          twoFactor: selectedCat.kind === 'account' ? twoFactor.trim() || undefined : undefined,
          recoveryEmail: selectedCat.kind === 'account' ? recoveryEmail.trim() || undefined : undefined,
          keyCode: selectedCat.kind === 'key' ? keyCode.trim() : undefined,
          planLabel: selectedCat.kind === 'key' ? planLabel.trim() || undefined : undefined,
          totalSlots: 1,
          costPrice: parsedCost,
          source: source.trim() || undefined,
          importDate: importDate || undefined,
          originExpiry: originExpiry || undefined,
          note: note.trim() || undefined,
        })
        toast.success('Đã cập nhật sản phẩm.')
      } else {
        await onCreate(
          {
            categoryId: selectedCat.id,
            email,
            password,
            twoFactor,
            recoveryEmail,
            keyCode,
            planLabel,
            totalSlots: 1,
            costPrice: parsedCost,
            source,
            importDate: importDate || undefined,
            originExpiry,
            note,
          },
          recordExpense,
        )
        toast.success(
          recordExpense && parsedCost > 0
            ? `Đã thêm vào kho & ghi chi ${formatVND(parsedCost)}.`
            : 'Đã thêm vào kho.',
        )
      }
      onOpenChange(false)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Có lỗi xảy ra.')
    } finally {
      setSaving(false)
    }
  }

  const isAccount = selectedCat?.kind === 'account'

  return (
    <AppDialog open={open} onOpenChange={onOpenChange} snapPoints={[0.68, 0.94]} defaultSnapPoint={0.68}>
      <AppDialogContent className="md:max-w-xl">
        <AppDialogHeader>
          <AppDialogTitle>{isEdit ? 'Chỉnh sửa Tài khoản / Key' : 'Thêm vào kho'}</AppDialogTitle>
        </AppDialogHeader>

        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          <AppDialogBody className="space-y-3.5">
          <AppSelect
            label="Danh mục sản phẩm"
            options={categoryOptions}
            value={categoryId}
            onValueChange={handleCategorySwitch}
            placeholder="Chọn danh mục"
          />

          {isAccount ? (
            <>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="flex min-w-0 flex-col gap-1.5">
                  <span className="text-xs font-medium opacity-70">Email đăng nhập *</span>
                  <AppInput
                    required
                    value={email}
                    onValueChange={setEmail}
                    placeholder="user@domain.com"
                    clearLabel="Xóa"
                    className="w-full"
                    inputClassName="font-mono"
                  />
                </div>
                <div className="flex min-w-0 flex-col gap-1.5">
                  <span className="text-xs font-medium opacity-70">Mật khẩu *</span>
                  <AppPasswordInput
                    required
                    value={password}
                    onValueChange={setPassword}
                    placeholder="Mật khẩu tài khoản"
                    inputClassName="font-mono"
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
                    inputClassName="font-mono"
                  />
                </div>
                <div className="flex min-w-0 flex-col gap-1.5">
                  <span className="text-xs font-medium opacity-70">Mail khôi phục</span>
                  <AppInput
                    value={recoveryEmail}
                    onValueChange={setRecoveryEmail}
                    placeholder="recovery@mail.com"
                    clearLabel="Xóa"
                    className="w-full"
                    inputClassName="font-mono"
                  />
                </div>
              </div>
            </>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="flex min-w-0 flex-col gap-1.5">
                <span className="text-xs font-medium opacity-70">Mã Key nâng cấp *</span>
                <AppInput
                  required
                  value={keyCode}
                  onValueChange={setKeyCode}
                  placeholder="GEMPRO-2026-XXXX-YYYY"
                  clearLabel="Xóa"
                  className="w-full"
                  inputClassName="font-mono"
                />
              </div>
              <div className="flex min-w-0 flex-col gap-1.5">
                <span className="text-xs font-medium opacity-70">Loại gói (Pro / Ultra)</span>
                <AppInput
                  value={planLabel}
                  onValueChange={setPlanLabel}
                  placeholder="Gemini Pro 12 tháng / Ultra"
                  clearLabel="Xóa"
                  className="w-full"
                />
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="flex min-w-0 flex-col gap-1.5">
              <span className="text-xs font-medium opacity-70">Giá nhập (VNĐ)</span>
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
                onChange={handleImportDateChange}
                label="Chọn ngày nhập hàng"
                className="w-full justify-start"
              />
            </div>
            <div className="flex min-w-0 flex-col gap-1.5">
              <span className="text-xs font-medium opacity-70">Hạn dùng trong kho</span>
              <AppDatePicker
                surface="dialog"
                value={originExpiry}
                onChange={(d) => {
                  setOriginExpiry(d)
                  setExpiryTouched(true)
                }}
                label="Chọn hạn dùng trong kho"
                className="w-full justify-start"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="flex min-w-0 flex-col gap-1.5">
              <span className="text-xs font-medium opacity-70">Nguồn nhập / Nhà cung cấp</span>
              <AppInput
                value={source}
                onValueChange={setSource}
                placeholder="Kho Tổng SG..."
                clearLabel="Xóa"
                className="w-full"
              />
            </div>
            <div className="flex min-w-0 flex-col gap-1.5">
              <span className="text-xs font-medium opacity-70">Ghi chú</span>
              <AppInput
                value={note}
                onValueChange={setNote}
                placeholder="Ghi chú nội bộ..."
                clearLabel="Xóa"
                className="w-full"
              />
            </div>
          </div>

          {!isEdit && (
            <div className="pt-1 pb-2">
              <AppCheckbox
                checked={recordExpense}
                onChange={setRecordExpense}
                label={`Ghi nhận Chi nhập hàng (${formatDateVN(importDate)} · ${formatVND(parsedCost)})`}
                description="Bỏ chọn nếu đây là hàng tồn cũ đã thanh toán từ trước."
              />
            </div>
          )}
          </AppDialogBody>

          <AppDialogFooter>
            <AppDialogClose variant="quiet">Hủy</AppDialogClose>
            <AppButton variant="primary" type="submit" disabled={saving} className="px-5">
              {saving ? 'Đang lưu...' : isEdit ? 'Lưu thay đổi' : 'Thêm vào kho'}
            </AppButton>
          </AppDialogFooter>
        </form>
      </AppDialogContent>
    </AppDialog>
  )
}
