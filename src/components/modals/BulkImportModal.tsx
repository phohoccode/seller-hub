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
  AppSelect,
  toast,
} from '@/components/ui'
import type { InventoryItem, ProductCategory } from '@/types/seller'
import { parseBulkLines } from '@/utils/bulkParser'
import { addDaysToDate, formatDateVN, formatVND, todayDateStr } from '@/utils/format'

export function BulkImportModal({
  open,
  onOpenChange,
  categories,
  existingItems,
  initialCategoryId,
  onImport,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  categories: ProductCategory[]
  existingItems: InventoryItem[]
  initialCategoryId?: string
  onImport: (
    rows: Array<{
      email?: string
      password?: string
      twoFactor?: string
      recoveryEmail?: string
      keyCode?: string
      planLabel?: string
      note?: string
    }>,
    common: {
      categoryId: string
      totalSlots: number
      costPricePerItem: number
      source?: string
      importDate?: string
      originExpiry?: string
      planLabel?: string
      note?: string
    },
    recordExpenseToday: boolean,
  ) => Promise<unknown>
}) {
  const [categoryId, setCategoryId] = useState('')
  const [rawText, setRawText] = useState('')
  const [costPrice, setCostPrice] = useState('0')
  const [source, setSource] = useState('')
  const [importDate, setImportDate] = useState(todayDateStr())
  const [originExpiry, setOriginExpiry] = useState('')
  const [expiryTouched, setExpiryTouched] = useState(false)
  const [planLabel, setPlanLabel] = useState('')
  const [skipDuplicates, setSkipDuplicates] = useState(true)
  const [recordExpense, setRecordExpense] = useState(true)
  const [importing, setImporting] = useState(false)

  const selectedCat = categories.find((c) => c.id === categoryId) ?? categories[0]
  const categoryOptions = useMemo(
    () => categories.map((c) => ({ value: c.id, label: c.name })),
    [categories],
  )

  useEffect(() => {
    if (!open) return
    const cat = categories.find((c) => c.id === initialCategoryId) ?? categories[0]
    const today = todayDateStr()
    setCategoryId(cat?.id ?? '')
    setRawText('')
    setCostPrice(String(cat?.defaultCost ?? 0))
    setSource('')
    setImportDate(today)
    setOriginExpiry(addDaysToDate(today, cat?.defaultWarrantyDays ?? 30))
    setExpiryTouched(false)
    setPlanLabel(cat?.kind === 'key' ? 'Gemini Pro 12 tháng' : '')
    setSkipDuplicates(true)
    setRecordExpense(true)
  }, [open, initialCategoryId, categories])

  const handleCategorySwitch = (nextId: string | null) => {
    if (!nextId) return
    setCategoryId(nextId)
    const cat = categories.find((c) => c.id === nextId)
    if (cat) {
      setCostPrice(String(cat.defaultCost))
      setOriginExpiry(addDaysToDate(importDate || todayDateStr(), cat.defaultWarrantyDays))
      setExpiryTouched(false)
      setPlanLabel(cat.kind === 'key' ? 'Gemini Pro 12 tháng' : '')
    }
  }

  const handleImportDateChange = (nextDate: string) => {
    setImportDate(nextDate)
    if (!expiryTouched && selectedCat) {
      setOriginExpiry(addDaysToDate(nextDate, selectedCat.defaultWarrantyDays))
    }
  }

  const parsedRows = useMemo(() => {
    if (!selectedCat || !rawText.trim()) return []
    return parseBulkLines(rawText, selectedCat.kind, existingItems)
  }, [rawText, selectedCat, existingItems])

  const validRows = useMemo(() => {
    return parsedRows.filter((row) => {
      if (row.error) return false
      if (skipDuplicates && (row.isDuplicateExisting || row.isDuplicateInBatch)) return false
      return true
    })
  }, [parsedRows, skipDuplicates])

  const parsedCost = Math.max(0, Number(costPrice.replace(/[^\d]/g, '')) || 0)
  const dupCount = parsedRows.filter((r) => r.isDuplicateExisting || r.isDuplicateInBatch).length
  const errCount = parsedRows.filter((r) => Boolean(r.error)).length
  const totalBatchCost = validRows.length * parsedCost

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedCat) return
    if (validRows.length === 0) {
      toast.error('Không có dòng hợp lệ nào để nhập kho.')
      return
    }
    setImporting(true)
    try {
      await onImport(
        validRows.map((r) => ({
          email: r.email,
          password: r.password,
          twoFactor: r.twoFactor,
          recoveryEmail: r.recoveryEmail,
          keyCode: r.keyCode,
          planLabel: r.planLabel,
          note: r.note,
        })),
        {
          categoryId: selectedCat.id,
          totalSlots: 1,
          costPricePerItem: parsedCost,
          source,
          importDate: importDate || undefined,
          originExpiry,
          planLabel,
        },
        recordExpense,
      )
      toast.success(
        recordExpense && totalBatchCost > 0
          ? `Đã nhập ${validRows.length} mục & ghi chi ${formatVND(totalBatchCost)}.`
          : `Đã nhập ${validRows.length} mục vào kho.`,
      )
      onOpenChange(false)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Lỗi khi nhập hàng loạt.')
    } finally {
      setImporting(false)
    }
  }

  const isAccount = selectedCat?.kind === 'account'

  return (
    <AppDialog open={open} onOpenChange={onOpenChange} snapPoints={[0.68, 0.94]} defaultSnapPoint={0.68}>
      <AppDialogContent className="md:max-w-2xl">
        <AppDialogHeader>
          <AppDialogTitle>Nhập kho hàng loạt</AppDialogTitle>
        </AppDialogHeader>

        <form onSubmit={handleConfirm} className="flex min-h-0 flex-1 flex-col">
          <AppDialogBody className="space-y-3.5">
          <AppSelect
            label="Danh mục nhập lô"
            options={categoryOptions}
            value={categoryId}
            onValueChange={handleCategorySwitch}
          />

          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-medium opacity-70">
              {isAccount
                ? 'Định dạng: email|mật khẩu|mã 2FA|mail khôi phục (ngăn cách | : ; Tab)'
                : 'Định dạng: MÃ_KEY hoặc MÃ_KEY|Tên gói|Ghi chú (mỗi dòng 1 key)'}
            </span>
            <textarea
              rows={5}
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              placeholder={
                isAccount
                  ? 'acc1@mail.com|Pass123!|2FASECRET1|rec1@mail.com\nacc2@mail.com|Pass456!|2FASECRET2'
                  : 'GEMPRO-2026-AAAA-1111|Gemini Pro 12 tháng\nGEMPRO-2026-BBBB-2222|Gemini Pro 12 tháng'
              }
              className="w-full resize-y rounded-2xl border border-black/10 bg-black/[0.03] p-3 font-mono text-base leading-relaxed outline-none focus:border-[#007aff] md:text-xs dark:border-white/12 dark:bg-white/[0.04]"
            />
          </div>

          {parsedRows.length > 0 && (
            <div className="rounded-2xl border border-black/8 bg-black/[0.02] p-3 dark:border-white/10 dark:bg-white/[0.03]">
              <div className="mb-2 flex flex-wrap items-center gap-3 text-xs font-medium">
                <span className="text-emerald-600 dark:text-emerald-400">Hợp lệ: {validRows.length}</span>
                {dupCount > 0 && <span className="text-amber-600 dark:text-amber-400">Trùng lặp: {dupCount}</span>}
                {errCount > 0 && <span className="text-rose-600 dark:text-rose-400">Lỗi: {errCount}</span>}
              </div>

              <div className="max-h-28 divide-y divide-black/6 overflow-y-auto font-mono text-[11px] dark:divide-white/8">
                {parsedRows.slice(0, 20).map((row) => {
                  const isDup = row.isDuplicateExisting || row.isDuplicateInBatch
                  const badge = row.error
                    ? `Lỗi: ${row.error}`
                    : isDup
                      ? row.isDuplicateExisting
                        ? 'Trùng kho'
                        : 'Trùng dòng'
                      : 'OK'
                  const badgeTone = row.error
                    ? 'text-rose-500'
                    : isDup
                      ? 'text-amber-500'
                      : 'text-emerald-500'
                  return (
                    <div key={row.lineNumber} className="flex items-center justify-between gap-2 py-1">
                      <span className="truncate opacity-80">
                        #{row.lineNumber} {isAccount ? `${row.email} / ${row.password ? '••••' : '?'}` : row.keyCode}
                      </span>
                      <span className={`shrink-0 font-semibold ${badgeTone}`}>{badge}</span>
                    </div>
                  )
                })}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="flex min-w-0 flex-col gap-1.5">
              <span className="text-xs font-medium opacity-70">Giá nhập / mục</span>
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
              <span className="text-xs font-medium opacity-70">Nguồn nhập</span>
              <AppInput
                value={source}
                onValueChange={setSource}
                placeholder="Nhà cung cấp..."
                clearLabel="Xóa"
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

          {!isAccount && (
            <div className="flex min-w-0 flex-col gap-1.5">
              <span className="text-xs font-medium opacity-70">Gói mặc định nếu dòng chưa ghi (Pro / Ultra)</span>
              <AppInput
                value={planLabel}
                onValueChange={setPlanLabel}
                placeholder="VD: Gemini Pro 12 tháng hoặc Gemini Ultra"
                clearLabel="Xóa"
                className="w-full"
              />
            </div>
          )}

          <div className="flex flex-col gap-2.5 pt-1 pb-2">
            <AppCheckbox
              checked={skipDuplicates}
              onChange={setSkipDuplicates}
              label="Tự động bỏ qua các dòng trùng lặp"
            />
            <AppCheckbox
              checked={recordExpense}
              onChange={setRecordExpense}
              label={`Ghi nhận Chi nhập lô (${formatDateVN(importDate)} · ${formatVND(totalBatchCost)})`}
            />
          </div>
          </AppDialogBody>

          <AppDialogFooter>
            <AppDialogClose variant="quiet">Hủy</AppDialogClose>
            <AppButton
              variant="primary"
              type="submit"
              disabled={importing || validRows.length === 0}
              className="px-5"
            >
              {importing ? 'Đang nhập...' : `Nhập ${validRows.length} mục`}
            </AppButton>
          </AppDialogFooter>
        </form>
      </AppDialogContent>
    </AppDialog>
  )
}
