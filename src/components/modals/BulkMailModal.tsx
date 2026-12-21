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
import type { MailEntry, MailProvider } from '@/types/seller'
import { parseBulkMails } from '@/utils/bulkParser'
import { MAIL_PROVIDER_LABELS, formatDateVN, formatVND, todayDateStr } from '@/utils/format'

const PROVIDER_FILTER_OPTIONS = [
  { value: 'auto', label: 'Tự nhận diện theo đuôi mail' },
  ...(Object.keys(MAIL_PROVIDER_LABELS) as MailProvider[]).map((key) => ({
    value: key,
    label: MAIL_PROVIDER_LABELS[key],
  })),
]

export function BulkMailModal({
  open,
  onOpenChange,
  existingMails,
  onImport,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  existingMails: MailEntry[]
  onImport: (
    rows: Array<{
      email: string
      password?: string
      twoFactor?: string
      recoveryEmail?: string
      note?: string
    }>,
    common: {
      provider?: MailProvider
      costPricePerMail: number
      source?: string
      importDate?: string
      note?: string
    },
    recordExpenseToday: boolean,
  ) => Promise<unknown>
}) {
  const [rawText, setRawText] = useState('')
  const [providerMode, setProviderMode] = useState('auto')
  const [costPrice, setCostPrice] = useState('12000')
  const [importDate, setImportDate] = useState(todayDateStr())
  const [source, setSource] = useState('')
  const [skipDuplicates, setSkipDuplicates] = useState(true)
  const [recordExpense, setRecordExpense] = useState(true)
  const [importing, setImporting] = useState(false)

  useEffect(() => {
    if (!open) return
    setRawText('')
    setProviderMode('auto')
    setCostPrice('12000')
    setImportDate(todayDateStr())
    setSource('')
    setSkipDuplicates(true)
    setRecordExpense(true)
  }, [open])

  const parsedRows = useMemo(() => {
    if (!rawText.trim()) return []
    return parseBulkMails(rawText, existingMails)
  }, [rawText, existingMails])

  const validRows = useMemo(
    () =>
      parsedRows.filter((r) => {
        if (r.error) return false
        if (skipDuplicates && (r.isDuplicateExisting || r.isDuplicateInBatch)) return false
        return true
      }),
    [parsedRows, skipDuplicates],
  )

  const dupCount = parsedRows.filter((r) => r.isDuplicateExisting || r.isDuplicateInBatch).length
  const errCount = parsedRows.filter((r) => Boolean(r.error)).length
  const unitCost = Math.max(0, Number(costPrice.replace(/[^\d]/g, '')) || 0)
  const totalCost = unitCost * validRows.length

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault()
    if (validRows.length === 0) {
      toast.error('Chưa có mail hợp lệ để nhập.')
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
          note: r.note,
        })),
        {
          provider: providerMode === 'auto' ? undefined : (providerMode as MailProvider),
          costPricePerMail: unitCost,
          importDate: importDate || undefined,
          source,
        },
        recordExpense,
      )
      toast.success(
        recordExpense && totalCost > 0
          ? `Đã nhập ${validRows.length} mail & ghi chi ${formatVND(totalCost)}.`
          : `Đã nhập ${validRows.length} mail vào Kho Mail.`,
      )
      onOpenChange(false)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Lỗi khi nhập lô Mail.')
    } finally {
      setImporting(false)
    }
  }

  return (
    <AppDialog
      open={open}
      onOpenChange={onOpenChange}
      snapPoints={[0.68, 0.94]}
      defaultSnapPoint={0.68}
    >
      <AppDialogContent className="md:max-w-2xl">
        <AppDialogHeader>
          <AppDialogTitle>Nhập lô Mail hàng loạt</AppDialogTitle>
        </AppDialogHeader>

        <form onSubmit={handleConfirm} className="flex min-h-0 flex-1 flex-col">
          <AppDialogBody className="space-y-3.5">
            <div className="flex flex-col gap-1.5">
              <span className="text-xs font-medium opacity-70">
                Định dạng mỗi dòng: email|mật khẩu|mã 2FA|mail khôi phục hoặc chỉ dán email (ngăn cách | : ; Tab)
              </span>
              <textarea
                rows={5}
                value={rawText}
                onChange={(e) => setRawText(e.target.value)}
                placeholder={'fresh1@gmail.com|Pass123!|2FA1|rec1@outlook.com\nfresh2@gmail.com|Pass456!\nfresh3@edu.vn'}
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
                          ? 'Trùng Kho Mail'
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
                          #{row.lineNumber} {row.email}
                        </span>
                        <span className={`shrink-0 font-semibold ${badgeTone}`}>{badge}</span>
                      </div>
                    )
                  })}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <AppSelect
                label="Loại Mail"
                options={PROVIDER_FILTER_OPTIONS}
                value={providerMode}
                onValueChange={(v) => v && setProviderMode(v)}
              />
              <div className="flex min-w-0 flex-col gap-1.5">
                <span className="text-xs font-medium opacity-70">Giá nhập / mail (VNĐ)</span>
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
                <span className="text-xs font-medium opacity-70">Nguồn nhập</span>
                <AppInput
                  value={source}
                  onValueChange={setSource}
                  placeholder="Nhà cung cấp Mail..."
                  clearLabel="Xóa"
                  className="w-full"
                />
              </div>
            </div>

            <div className="flex flex-col gap-3 pt-1 pb-2">
              <AppCheckbox
                checked={skipDuplicates}
                onChange={setSkipDuplicates}
                label="Tự động bỏ qua các mail trùng lặp"
              />
              <AppCheckbox
                checked={recordExpense}
                onChange={setRecordExpense}
                label={`Ghi nhận Chi nhập lô mail (${formatDateVN(importDate)} · ${formatVND(totalCost)})`}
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
              {importing ? 'Đang nhập...' : `Nhập ${validRows.length} mail`}
            </AppButton>
          </AppDialogFooter>
        </form>
      </AppDialogContent>
    </AppDialog>
  )
}
