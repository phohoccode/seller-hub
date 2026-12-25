import { ArrowLeft, ArrowRight, RotateCcw, SlidersHorizontal, X } from 'lucide-react'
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
import type {
  AccountFieldDef,
  AccountImportDelimiter,
  InventoryItem,
  ProductCategory,
} from '@/types/seller'
import {
  IMPORT_DELIMITER_OPTIONS,
  buildFormatExampleLine,
  buildFormatPlaceholderLines,
  getCategoryFields,
  getCategoryImportDelimiter,
} from '@/utils/accountFormats'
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
      fieldValues?: Record<string, string>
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
  const [batchFields, setBatchFields] = useState<AccountFieldDef[]>([])
  const [batchDelimiter, setBatchDelimiter] = useState<AccountImportDelimiter>('auto')
  const [showFormatOverride, setShowFormatOverride] = useState(false)
  const [costPrice, setCostPrice] = useState('0')
  const [totalSlots, setTotalSlots] = useState('1')
  const [source, setSource] = useState('')
  const [importDate, setImportDate] = useState(todayDateStr())
  const [originExpiry, setOriginExpiry] = useState('')
  const [expiryTouched, setExpiryTouched] = useState(false)
  const [planLabel, setPlanLabel] = useState('')
  const [skipDuplicates, setSkipDuplicates] = useState(true)
  const [recordExpense, setRecordExpense] = useState(true)
  const [importing, setImporting] = useState(false)

  const stockCategories = useMemo(
    () => categories.filter((c) => c.kind !== 'service'),
    [categories],
  )
  const selectedCat = stockCategories.find((c) => c.id === categoryId) ?? stockCategories[0]
  const categoryOptions = useMemo(
    () => stockCategories.map((c) => ({ value: c.id, label: c.name })),
    [stockCategories],
  )

  const defaultCatFields = useMemo(() => getCategoryFields(selectedCat), [selectedCat])
  const defaultCatDelimiter = useMemo(() => getCategoryImportDelimiter(selectedCat), [selectedCat])

  const applyCategoryDefaults = (cat?: ProductCategory) => {
    const today = todayDateStr()
    setCostPrice(String(cat?.defaultCost ?? 0))
    setTotalSlots(String(Math.max(1, cat?.defaultSlots ?? 1)))
    setImportDate(today)
    setOriginExpiry(addDaysToDate(today, cat?.defaultWarrantyDays ?? 30))
    setExpiryTouched(false)
    setPlanLabel(cat?.kind === 'key' ? 'Gemini Pro 12 tháng' : '')
    setBatchFields(getCategoryFields(cat))
    setBatchDelimiter(getCategoryImportDelimiter(cat))
    setShowFormatOverride(false)
  }

  useEffect(() => {
    if (!open) return
    const cat = stockCategories.find((c) => c.id === initialCategoryId) ?? stockCategories[0]
    setCategoryId(cat?.id ?? '')
    setRawText('')
    setSource('')
    setSkipDuplicates(true)
    setRecordExpense(true)
    applyCategoryDefaults(cat)
  }, [open, initialCategoryId, stockCategories])

  const handleCategorySwitch = (nextId: string | null) => {
    if (!nextId) return
    setCategoryId(nextId)
    const cat = categories.find((c) => c.id === nextId)
    if (cat) {
      setCostPrice(String(cat.defaultCost))
      setTotalSlots(String(Math.max(1, cat.defaultSlots ?? 1)))
      setOriginExpiry(addDaysToDate(importDate || todayDateStr(), cat.defaultWarrantyDays))
      setExpiryTouched(false)
      setPlanLabel(cat.kind === 'key' ? 'Gemini Pro 12 tháng' : '')
      setBatchFields(getCategoryFields(cat))
      setBatchDelimiter(getCategoryImportDelimiter(cat))
    }
  }

  const handleImportDateChange = (nextDate: string) => {
    setImportDate(nextDate)
    if (!expiryTouched && selectedCat) {
      setOriginExpiry(addDaysToDate(nextDate, selectedCat.defaultWarrantyDays))
    }
  }

  const activeFields = batchFields.length > 0 ? batchFields : defaultCatFields

  const moveBatchCol = (idx: number, dir: -1 | 1) => {
    const target = idx + dir
    if (target < 0 || target >= activeFields.length) return
    const copy = [...activeFields]
    const [moved] = copy.splice(idx, 1)
    copy.splice(target, 0, moved)
    setBatchFields(copy)
  }

  const removeBatchCol = (id: string) => {
    if (activeFields.length <= 1) return
    const next = activeFields.filter((f) => f.id !== id)
    if (!next.some((f) => f.isPrimary)) {
      next[0] = { ...next[0], isPrimary: true }
    }
    setBatchFields(next)
  }

  const resetBatchFormat = () => {
    setBatchFields(defaultCatFields)
    setBatchDelimiter(defaultCatDelimiter)
  }

  const parsedRows = useMemo(() => {
    if (!selectedCat || !rawText.trim()) return []
    return parseBulkLines(
      rawText,
      {
        kind: selectedCat.kind,
        fields: activeFields,
        delimiter: batchDelimiter,
        categoryId: selectedCat.id,
      },
      existingItems,
    )
  }, [rawText, selectedCat, activeFields, batchDelimiter, existingItems])

  const validRows = useMemo(() => {
    return parsedRows.filter((row) => {
      if (row.error) return false
      if (skipDuplicates && (row.isDuplicateExisting || row.isDuplicateInBatch)) return false
      return true
    })
  }, [parsedRows, skipDuplicates])

  const parsedCost = Math.max(0, Number(costPrice.replace(/[^\d]/g, '')) || 0)
  const parsedSlots = Math.max(1, Math.round(Number(totalSlots.replace(/[^\d]/g, '')) || 1))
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
          fieldValues: r.fieldValues,
          note: r.note,
        })),
        {
          categoryId: selectedCat.id,
          totalSlots: parsedSlots,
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

  const formatLineExample = buildFormatExampleLine(activeFields, batchDelimiter)
  const placeholderExample = buildFormatPlaceholderLines(activeFields, batchDelimiter)
  const hasPlanField = activeFields.some((f) => f.key === 'planLabel')

  return (
    <AppDialog open={open} onOpenChange={onOpenChange} snapPoints={[0.72, 0.95]} defaultSnapPoint={0.72}>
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
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-medium opacity-75">
                  Định dạng cột:{' '}
                  <code className="font-mono text-[#007aff]">{formatLineExample}</code>
                </span>
                <button
                  type="button"
                  onClick={() => setShowFormatOverride((v) => !v)}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-black/10 bg-black/[0.03] px-2.5 py-1 text-[11px] font-medium text-neutral-700 transition hover:border-[#007aff] hover:text-[#007aff] dark:border-white/12 dark:bg-white/[0.05] dark:text-neutral-200"
                >
                  <SlidersHorizontal className="size-3" />
                  <span>{showFormatOverride ? 'Ẩn chỉnh cột lô này' : 'Đổi thứ tự cột lô này'}</span>
                </button>
              </div>

              {showFormatOverride && (
                <div className="space-y-2.5 rounded-2xl border border-black/10 bg-black/[0.02] p-3 dark:border-white/10 dark:bg-white/[0.03]">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-medium opacity-70">
                      Sắp xếp hoặc bỏ bớt cột chỉ áp dụng cho lần nhập này (không đổi cài đặt Danh mục):
                    </span>
                    <button
                      type="button"
                      onClick={resetBatchFormat}
                      className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-medium text-[#007aff] hover:underline"
                    >
                      <RotateCcw className="size-3" />
                      <span>Mặc định danh mục</span>
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {activeFields.map((col, idx) => (
                      <div
                        key={col.id}
                        className="inline-flex items-center gap-1 rounded-full border border-black/10 bg-white px-2.5 py-1 text-[11px] font-medium dark:border-white/12 dark:bg-white/[0.06]"
                      >
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => moveBatchCol(idx, -1)}
                          title="Chuyển sang trái"
                          className="cursor-pointer opacity-60 hover:opacity-100 disabled:cursor-not-allowed disabled:opacity-20"
                        >
                          <ArrowLeft className="size-3" />
                        </button>
                        <span className={col.isPrimary ? 'font-semibold text-[#007aff]' : ''}>
                          {idx + 1}. {col.label}
                        </span>
                        <button
                          type="button"
                          disabled={idx === activeFields.length - 1}
                          onClick={() => moveBatchCol(idx, 1)}
                          title="Chuyển sang phải"
                          className="cursor-pointer opacity-60 hover:opacity-100 disabled:cursor-not-allowed disabled:opacity-20"
                        >
                          <ArrowRight className="size-3" />
                        </button>
                        {activeFields.length > 1 && !col.isPrimary && (
                          <button
                            type="button"
                            onClick={() => removeBatchCol(col.id)}
                            title="Bỏ cột này khỏi lô"
                            className="ml-0.5 cursor-pointer text-rose-500 opacity-75 hover:opacity-100"
                          >
                            <X className="size-3" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>

                  <div className="w-full sm:w-64">
                    <AppSelect
                      label="Dấu phân cách cho lô này"
                      options={IMPORT_DELIMITER_OPTIONS}
                      value={batchDelimiter}
                      onValueChange={(v) => v && setBatchDelimiter(v as AccountImportDelimiter)}
                    />
                  </div>
                </div>
              )}

              <textarea
                rows={5}
                value={rawText}
                onChange={(e) => setRawText(e.target.value)}
                placeholder={`${placeholderExample}\n...`}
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
                    const colCount = Object.keys(row.fieldValues).length
                    return (
                      <div key={row.lineNumber} className="flex items-center justify-between gap-2 py-1">
                        <span className="truncate opacity-80">
                          #{row.lineNumber} {row.primaryValue || row.raw}{' '}
                          <span className="opacity-55">({colCount} cột)</span>
                        </span>
                        <span className={`shrink-0 font-semibold ${badgeTone}`}>{badge}</span>
                      </div>
                    )
                  })}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="grid grid-cols-2 gap-3">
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
                  <span className="text-xs font-medium opacity-70">Số slot / mục</span>
                  <AppInput
                    type="number"
                    min={1}
                    clearable={false}
                    value={totalSlots}
                    onValueChange={setTotalSlots}
                    className="w-full"
                  />
                </div>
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

            {hasPlanField && (
              <div className="flex min-w-0 flex-col gap-1.5">
                <span className="text-xs font-medium opacity-70">Gói mặc định nếu dòng chưa ghi</span>
                <AppInput
                  value={planLabel}
                  onValueChange={setPlanLabel}
                  placeholder="VD: Gemini Pro 12 tháng hoặc VIP"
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
