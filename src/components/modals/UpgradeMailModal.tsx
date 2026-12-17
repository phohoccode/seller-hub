import { useEffect, useMemo, useState } from 'react'
import {
  AppButton,
  AppCheckbox,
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
  toast,
} from '@/components/ui'
import type { MailEntry, ProductCategory } from '@/types/seller'
import { addDaysToDate, formatVND, todayDateStr } from '@/utils/format'

export function UpgradeMailModal({
  open,
  onOpenChange,
  targetMails,
  categories,
  onUpgrade,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  targetMails: MailEntry[]
  categories: ProductCategory[]
  onUpgrade: (
    mailIds: string[],
    options: {
      categoryId: string
      upgradeCostPerMail: number
      originExpiry?: string
      source?: string
      note?: string
    },
    recordUpgradeExpenseToday: boolean,
  ) => Promise<unknown[]>
}) {
  const accountCategories = useMemo(
    () => categories.filter((c) => c.kind === 'account'),
    [categories],
  )

  const [categoryId, setCategoryId] = useState('')
  const [upgradeCost, setUpgradeCost] = useState('0')
  const [originExpiry, setOriginExpiry] = useState('')
  const [source, setSource] = useState('')
  const [note, setNote] = useState('')
  const [recordUpgradeExpense, setRecordUpgradeExpense] = useState(true)
  const [submitting, setSubmitting] = useState(false)

  const avgMailCost = useMemo(() => {
    if (targetMails.length === 0) return 0
    return Math.round(targetMails.reduce((s, m) => s + m.costPrice, 0) / targetMails.length)
  }, [targetMails])

  const selectedCat =
    accountCategories.find((c) => c.id === categoryId) ?? accountCategories[0] ?? null

  useEffect(() => {
    if (!open) return
    const defaultCat =
      accountCategories.find((c) => c.id === 'cat_gemini_pro_acc') ?? accountCategories[0]
    setCategoryId(defaultCat?.id ?? '')
    const suggestedUpgrade = defaultCat ? Math.max(0, defaultCat.defaultCost - avgMailCost) : 0
    setUpgradeCost(String(suggestedUpgrade))
    setOriginExpiry(addDaysToDate(todayDateStr(), defaultCat?.defaultWarrantyDays ?? 30))
    setSource('')
    setNote('')
    setRecordUpgradeExpense(true)
  }, [open]) // eslint-disable-line react-hooks/exhaustive-deps

  const handleCategoryChange = (nextId: string | null) => {
    if (!nextId) return
    setCategoryId(nextId)
    const cat = accountCategories.find((c) => c.id === nextId)
    if (cat) {
      setUpgradeCost(String(Math.max(0, cat.defaultCost - avgMailCost)))
      setOriginExpiry(addDaysToDate(todayDateStr(), cat.defaultWarrantyDays))
    }
  }

  const parsedUpgradeCost = Math.max(0, Number(upgradeCost.replace(/[^\d]/g, '')) || 0)
  const totalUpgradeExpense = parsedUpgradeCost * targetMails.length
  const totalCombinedUnitCost = avgMailCost + parsedUpgradeCost

  const categoryOptions = useMemo(
    () => accountCategories.map((c) => ({ value: c.id, label: c.name })),
    [accountCategories],
  )

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedCat) {
      toast.error('Chưa có danh mục Tài khoản (Pro/Plus/Ultra) trong Cài đặt.')
      return
    }
    if (targetMails.length === 0) return

    setSubmitting(true)
    try {
      const created = await onUpgrade(
        targetMails.map((m) => m.id),
        {
          categoryId: selectedCat.id,
          upgradeCostPerMail: parsedUpgradeCost,
          originExpiry: originExpiry || undefined,
          source: source.trim() || undefined,
          note: note.trim() || undefined,
        },
        recordUpgradeExpense,
      )
      toast.success(
        `Đã nâng ${created.length} mail lên ${selectedCat.name} và đưa sang Kho hàng.`,
      )
      onOpenChange(false)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Lỗi khi nâng mail lên gói.')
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
      <AppDialogContent className="md:max-w-xl">
        <AppDialogHeader>
          <AppDialogTitle>
            Lên gói tài khoản ({targetMails.length} mail)
          </AppDialogTitle>
          <AppDialogDescription>
            Chuyển mail chưa sử dụng thành tài khoản bán trong Kho hàng và tự động đồng bộ giữa hai kho.
          </AppDialogDescription>
        </AppDialogHeader>

        <form onSubmit={handleConfirm} className="flex min-h-0 flex-1 flex-col">
          <AppDialogBody className="space-y-3.5">
            {targetMails.length > 0 && (
              <div className="rounded-2xl border border-black/8 bg-black/[0.025] px-3.5 py-2.5 text-xs dark:border-white/10 dark:bg-white/[0.03]">
                <div className="mb-1 flex items-center justify-between font-medium opacity-70">
                  <span>Mail được chọn ({targetMails.length})</span>
                  <span className="font-mono">Giá nhập mail TB: {formatVND(avgMailCost)}</span>
                </div>
                <div className="max-h-20 space-y-0.5 overflow-y-auto font-mono text-[11px] text-neutral-900 dark:text-neutral-200">
                  {targetMails.map((m) => (
                    <div key={m.id} className="flex justify-between gap-2 truncate">
                      <span className="truncate">{m.email}</span>
                      <span className="shrink-0 opacity-65">{formatVND(m.costPrice)}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <AppSelect
              label="Chọn sản phẩm sau khi nâng"
              options={categoryOptions}
              value={selectedCat?.id ?? ''}
              onValueChange={handleCategoryChange}
            />

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="flex min-w-0 flex-col gap-1.5">
                <span className="text-xs font-medium opacity-70">Chi phí nâng thêm / mail (VNĐ)</span>
                <AppInput
                  type="number"
                  min={0}
                  step={1000}
                  clearable={false}
                  value={upgradeCost}
                  onValueChange={setUpgradeCost}
                  className="w-full"
                />
              </div>

              <div className="flex flex-col justify-center gap-0.5 px-1 text-xs">
                <div className="flex justify-between opacity-65">
                  <span>Giá mail + Phí nâng</span>
                  <span className="font-mono">{formatVND(avgMailCost)} + {formatVND(parsedUpgradeCost)}</span>
                </div>
                <div className="flex justify-between font-semibold">
                  <span>Tổng giá vốn trong Kho</span>
                  <span className="font-mono text-[#007aff]">{formatVND(totalCombinedUnitCost)}</span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="flex min-w-0 flex-col gap-1.5">
                <span className="text-xs font-medium opacity-70">Hạn dùng trong kho</span>
                <AppDatePicker
                  surface="dialog"
                  value={originExpiry}
                  onChange={setOriginExpiry}
                  label="Chọn hạn dùng trong kho"
                  className="w-full justify-start"
                />
              </div>
              <div className="flex min-w-0 flex-col gap-1.5">
                <span className="text-xs font-medium opacity-70">Nhà cung cấp nâng gói</span>
                <AppInput
                  value={source}
                  onValueChange={setSource}
                  placeholder="Giữ nguồn mail hoặc ghi mới..."
                  clearLabel="Xóa"
                  className="w-full"
                />
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <span className="text-xs font-medium opacity-70">Ghi chú tài khoản mới</span>
              <AppInput
                value={note}
                onValueChange={setNote}
                placeholder="VD: Đã nâng Gemini Pro 12 tháng..."
                clearLabel="Xóa"
                className="w-full"
              />
            </div>

            {totalUpgradeExpense > 0 && (
              <div className="pt-1 pb-2">
                <AppCheckbox
                  checked={recordUpgradeExpense}
                  onChange={setRecordUpgradeExpense}
                  label={`Ghi nhận Chi phí nâng gói hôm nay (${formatVND(totalUpgradeExpense)})`}
                  description="Chỉ hạch toán phần phí nâng thêm, không tính trùng tiền mua mail gốc."
                />
              </div>
            )}
          </AppDialogBody>

          <AppDialogFooter>
            <AppDialogClose variant="quiet">Hủy</AppDialogClose>
            <AppButton
              variant="primary"
              type="submit"
              disabled={submitting || !selectedCat || targetMails.length === 0}
              className="px-5"
            >
              {submitting ? 'Đang xử lý...' : `Lên ${selectedCat?.name ?? 'gói'}`}
            </AppButton>
          </AppDialogFooter>
        </form>
      </AppDialogContent>
    </AppDialog>
  )
}
