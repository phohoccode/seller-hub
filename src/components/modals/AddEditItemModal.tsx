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
import {
  buildItemFieldStorage,
  getCategoryFields,
  readItemFieldValue,
} from '@/utils/accountFormats'
import {
  addDaysToDate,
  formatDateVN,
  formatVND,
  getItemImportDate,
  todayDateStr,
} from '@/utils/format'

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
  const [fieldValues, setFieldValues] = useState<Record<string, string>>({})
  const [totalSlots, setTotalSlots] = useState('1')
  const [costPrice, setCostPrice] = useState('0')
  const [source, setSource] = useState('')
  const [importDate, setImportDate] = useState(todayDateStr())
  const [originExpiry, setOriginExpiry] = useState('')
  const [expiryTouched, setExpiryTouched] = useState(false)
  const [note, setNote] = useState('')
  const [recordExpense, setRecordExpense] = useState(true)
  const [saving, setSaving] = useState(false)

  const stockCategories = useMemo(
    () => categories.filter((c) => c.kind !== 'service'),
    [categories],
  )
  const selectableCategories = editingItem ? categories : stockCategories
  const selectedCat = selectableCategories.find((c) => c.id === categoryId) ?? selectableCategories[0]
  const categoryOptions = useMemo(
    () => selectableCategories.map((c) => ({ value: c.id, label: c.name })),
    [selectableCategories],
  )
  const activeFields = useMemo(() => getCategoryFields(selectedCat), [selectedCat])

  useEffect(() => {
    if (!open) return
    if (editingItem) {
      const cat = categories.find((c) => c.id === editingItem.categoryId) ?? categories[0]
      const fields = getCategoryFields(cat)
      const initialVals: Record<string, string> = {}
      for (const f of fields) {
        initialVals[f.key] = readItemFieldValue(editingItem, f.key)
      }
      setCategoryId(editingItem.categoryId)
      setFieldValues(initialVals)
      setTotalSlots(String(Math.max(1, editingItem.totalSlots || 1)))
      setCostPrice(String(editingItem.costPrice))
      setSource(editingItem.source ?? '')
      setImportDate(getItemImportDate(editingItem))
      setOriginExpiry(editingItem.originExpiry ?? '')
      setExpiryTouched(true)
      setNote(editingItem.note ?? '')
      setRecordExpense(false)
    } else {
      const cat =
        stockCategories.find((c) => c.id === initialCategoryId) ?? stockCategories[0]
      const today = todayDateStr()
      const fields = getCategoryFields(cat)
      const initialVals: Record<string, string> = {}
      for (const f of fields) {
        initialVals[f.key] = f.key === 'planLabel' && cat?.kind === 'key' ? 'Gemini Pro 12 tháng' : ''
      }
      setCategoryId(cat?.id ?? '')
      setFieldValues(initialVals)
      setTotalSlots(String(Math.max(1, cat?.defaultSlots ?? 1)))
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
        setTotalSlots(String(Math.max(1, cat.defaultSlots ?? 1)))
        setOriginExpiry(addDaysToDate(importDate || todayDateStr(), cat.defaultWarrantyDays))
        setExpiryTouched(false)
        const nextFields = getCategoryFields(cat)
        setFieldValues((prev) => {
          const next = { ...prev }
          if (cat.kind === 'key' && nextFields.some((f) => f.key === 'planLabel') && !next.planLabel) {
            next.planLabel = 'Gemini Pro 12 tháng'
          }
          return next
        })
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
  const parsedSlots = Math.max(1, Math.round(Number(totalSlots.replace(/[^\d]/g, '')) || 1))

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedCat) return

    for (const field of activeFields) {
      const val = (fieldValues[field.key] ?? '').trim()
      if ((field.required || field.isPrimary) && !val) {
        toast.error(`Vui lòng nhập ${field.label}.`)
        return
      }
    }

    const storageFields = buildItemFieldStorage(fieldValues, editingItem ?? undefined)

    setSaving(true)
    try {
      if (editingItem) {
        await onUpdate(editingItem.id, {
          categoryId: selectedCat.id,
          kind: selectedCat.kind,
          ...storageFields,
          totalSlots: parsedSlots,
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
            ...storageFields,
            totalSlots: parsedSlots,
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

  return (
    <AppDialog open={open} onOpenChange={onOpenChange} snapPoints={[0.72, 0.94]} defaultSnapPoint={0.72}>
      <AppDialogContent className="md:max-w-xl">
        <AppDialogHeader>
          <AppDialogTitle>{isEdit ? 'Chỉnh sửa sản phẩm' : 'Thêm vào kho'}</AppDialogTitle>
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

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {activeFields.map((field) => {
                const value = fieldValues[field.key] ?? ''
                const isReq = Boolean(field.required || field.isPrimary)
                const isFullWidth = field.type === 'multiline' || field.type === 'url'
                const setVal = (v: string) =>
                  setFieldValues((prev) => ({
                    ...prev,
                    [field.key]: v,
                  }))

                return (
                  <div
                    key={field.id}
                    className={`flex min-w-0 flex-col gap-1.5 ${isFullWidth ? 'sm:col-span-2' : ''}`}
                  >
                    <span className="text-xs font-medium opacity-70">
                      {field.label}
                      {isReq ? ' *' : ''}
                    </span>
                    {field.type === 'secret' ? (
                      <AppPasswordInput
                        required={isReq}
                        value={value}
                        onValueChange={setVal}
                        placeholder={field.placeholder || `Nhập ${field.label.toLowerCase()}...`}
                        inputClassName="font-mono"
                      />
                    ) : field.type === 'multiline' ? (
                      <textarea
                        rows={2}
                        required={isReq}
                        value={value}
                        onChange={(e) => setVal(e.target.value)}
                        placeholder={field.placeholder || `Dán ${field.label.toLowerCase()}...`}
                        className="w-full resize-y rounded-2xl border border-black/10 bg-black/[0.03] px-3 py-2 font-mono text-base leading-relaxed outline-none focus:border-[#007aff] md:text-xs dark:border-white/12 dark:bg-white/[0.04]"
                      />
                    ) : (
                      <AppInput
                        required={isReq}
                        value={value}
                        onValueChange={setVal}
                        placeholder={field.placeholder || `Nhập ${field.label.toLowerCase()}...`}
                        clearLabel="Xóa"
                        className="w-full"
                        inputClassName="font-mono"
                      />
                    )}
                  </div>
                )
              })}
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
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
                <span className="text-xs font-medium opacity-70">Số slot</span>
                <AppInput
                  type="number"
                  min={1}
                  clearable={false}
                  value={totalSlots}
                  onValueChange={setTotalSlots}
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
