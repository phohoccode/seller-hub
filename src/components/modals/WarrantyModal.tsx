import { useEffect, useMemo, useState } from 'react'
import {
  AppButton,
  AppCheckbox,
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
import type { InventoryItem, ProductCategory, SlotAssignment } from '@/types/seller'
import {
  formatDateVN,
  formatVND,
  getActiveAssignments,
  getItemPrimaryLabel,
  getRemainingSlots,
  isAssignmentUnpaid,
} from '@/utils/format'

type WarrantyMode = 'replace' | 'refund' | 'faulty'

export function WarrantyModal({
  open,
  onOpenChange,
  item,
  assignment,
  allItems,
  categories,
  onMarkFaulty,
  onRestoreFaulty,
  onReplace,
  onRefund,
  onShowDeliveryMessage,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  item: InventoryItem | null
  assignment?: SlotAssignment | null
  allItems: InventoryItem[]
  categories: ProductCategory[]
  onMarkFaulty: (itemId: string, reason: string) => Promise<void>
  onRestoreFaulty: (itemId: string) => Promise<void>
  onReplace: (
    sourceItemId: string,
    assignmentId: string | null,
    replacementItemId: string,
    markSourceFaulty: boolean,
    reason: string,
  ) => Promise<{ deliveryMessage: string }>
  onRefund: (
    itemId: string,
    assignmentId: string,
    refundAmount: number,
    markFaulty: boolean,
    reason: string,
  ) => Promise<void>
  onShowDeliveryMessage: (msg: string, title: string) => void
}) {
  const activeAssignments = useMemo(() => (item ? getActiveAssignments(item) : []), [item])
  const [mode, setMode] = useState<WarrantyMode>('faulty')
  const [selectedAsgId, setSelectedAsgId] = useState('')
  const [replacementId, setReplacementId] = useState('')
  const [refundAmount, setRefundAmount] = useState('0')
  const [markSourceFaulty, setMarkSourceFaulty] = useState(true)
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)

  const replacementCandidates = useMemo(() => {
    if (!item) return []
    return allItems.filter(
      (it) => it.id !== item.id && it.kind === item.kind && getRemainingSlots(it) > 0,
    )
  }, [allItems, item])

  const asgOptions = useMemo(
    () =>
      activeAssignments.map((a) => ({
        value: a.id,
        label: `${a.customerName} · ${formatVND(a.soldPrice)}`,
      })),
    [activeAssignments],
  )

  const catMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories])

  const replacementOptions = useMemo(
    () =>
      replacementCandidates.map((cand) => ({
        value: cand.id,
        label: `${getItemPrimaryLabel(cand, catMap.get(cand.categoryId))}${cand.originExpiry ? ` · HSD ${formatDateVN(cand.originExpiry)}` : ''}`,
      })),
    [replacementCandidates, catMap],
  )

  useEffect(() => {
    if (!open || !item) return
    const targetAsg = assignment ?? activeAssignments[0] ?? null
    setSelectedAsgId(targetAsg?.id ?? '')
    setRefundAmount(String(targetAsg?.soldPrice ?? 0))
    setMode(targetAsg ? 'replace' : 'faulty')
    setReplacementId(replacementCandidates[0]?.id ?? '')
    setMarkSourceFaulty(true)
    setReason(item.faultReason ?? '')
  }, [open, item, assignment]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!item) return null

  const targetAsg = activeAssignments.find((a) => a.id === selectedAsgId) ?? assignment ?? null
  const isTargetUnpaid = Boolean(targetAsg && isAssignmentUnpaid(targetAsg))
  const parsedRefund = Math.max(0, Number(refundAmount.replace(/[^\d]/g, '')) || 0)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    try {
      if (mode === 'faulty') {
        if (item.status === 'faulty') {
          await onRestoreFaulty(item.id)
          toast.success('Đã khôi phục sản phẩm về kho.')
        } else {
          await onMarkFaulty(item.id, reason || 'Bị lỗi / Hỏng')
          toast.success('Đã đánh dấu Bị lỗi / Hỏng.')
        }
        onOpenChange(false)
      } else if (mode === 'replace') {
        if (!replacementId) {
          toast.error('Không có sản phẩm thay thế sẵn sàng trong kho.')
          return
        }
        const res = await onReplace(
          item.id,
          targetAsg?.id ?? null,
          replacementId,
          markSourceFaulty,
          reason || 'Đổi bảo hành',
        )
        toast.success('Đã cấp sản phẩm đổi bảo hành.')
        onOpenChange(false)
        onShowDeliveryMessage(res.deliveryMessage, 'Tin nhắn đổi bảo hành')
      } else if (mode === 'refund') {
        if (!targetAsg) {
          toast.error('Không tìm thấy khách hàng để hoàn tiền.')
          return
        }
        await onRefund(item.id, targetAsg.id, parsedRefund, markSourceFaulty, reason || 'Hoàn tiền bảo hành')
        toast.success(`Đã hoàn ${formatVND(parsedRefund)} & ghi vào Sổ Thu & Chi hôm nay.`)
        onOpenChange(false)
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Lỗi xử lý bảo hành.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <AppDialog open={open} onOpenChange={onOpenChange}>
      <AppDialogContent className="md:max-w-xl">
        <AppDialogHeader>
          <AppDialogTitle>Xử lý Lỗi / Bảo hành</AppDialogTitle>
          <AppDialogDescription className="truncate font-mono text-xs">
            {getItemPrimaryLabel(item, catMap.get(item.categoryId))}
          </AppDialogDescription>
        </AppDialogHeader>

        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          <AppDialogBody className="space-y-3.5">
          <AppTabs
            aria-label="Chọn hành động bảo hành"
            value={mode}
            onValueChange={setMode}
            size="lg"
            stretch
            options={[
              { value: 'replace', label: 'Đổi mới' },
              { value: 'refund', label: 'Hoàn tiền' },
              { value: 'faulty', label: item.status === 'faulty' ? 'Gỡ lỗi' : 'Báo lỗi / Hỏng' },
            ]}
          />

          {(mode === 'replace' || mode === 'refund') && asgOptions.length > 0 && (
            <AppSelect
              label="Khách hàng cần bảo hành"
              options={asgOptions}
              value={selectedAsgId}
              onValueChange={(next) => {
                if (!next) return
                setSelectedAsgId(next)
                const found = activeAssignments.find((a) => a.id === next)
                if (found) setRefundAmount(String(found.soldPrice))
              }}
            />
          )}

          {mode === 'replace' && (
            <div className="flex flex-col gap-3">
              {replacementOptions.length === 0 ? (
                <p className="text-xs text-amber-600 dark:text-amber-400">
                  Kho hiện không còn sản phẩm cùng loại sẵn sàng để đổi.
                </p>
              ) : (
                <AppSelect
                  label="Chọn Tài khoản / Key mới để cấp thay thế"
                  options={replacementOptions}
                  value={replacementId}
                  onValueChange={(v) => v && setReplacementId(v)}
                />
              )}
              <AppCheckbox
                checked={markSourceFaulty}
                onChange={setMarkSourceFaulty}
                label="Đánh dấu sản phẩm cũ là Bị lỗi / Hỏng"
                color="bg-rose-600 border-rose-600"
              />
              {isTargetUnpaid && (
                <p className="text-xs font-medium text-amber-600 dark:text-amber-400">
                  Khách đang kiểm tra chưa thanh toán — tài khoản mới cấp đổi vẫn giữ trạng thái Chờ thanh toán (
                  {formatVND(targetAsg?.soldPrice ?? 0)}).
                </p>
              )}
            </div>
          )}

          {mode === 'refund' && (
            <div className="flex flex-col gap-3">
              {!targetAsg ? (
                <p className="text-xs opacity-65">Sản phẩm này chưa có khách hàng đang sử dụng.</p>
              ) : isTargetUnpaid ? (
                <p className="rounded-xl bg-amber-500/12 px-3.5 py-2.5 text-xs font-medium text-amber-700 dark:text-amber-300">
                  Đơn này đang ở trạng thái Chờ thanh toán (khách chưa chuyển tiền) nên không thể hoàn tiền. Nếu khách không lấy, hãy bấm Thu hồi về kho ở mục Đơn hàng.
                </p>
              ) : (
                <>
                  <div className="flex flex-col gap-1.5">
                    <span className="text-xs font-medium opacity-70">Số tiền hoàn lại (VNĐ)</span>
                    <AppInput
                      type="number"
                      min={0}
                      step={1000}
                      clearable={false}
                      value={refundAmount}
                      onValueChange={setRefundAmount}
                      className="w-full"
                    />
                  </div>
                  <AppCheckbox
                    checked={markSourceFaulty}
                    onChange={setMarkSourceFaulty}
                    label="Đồng thời đánh dấu sản phẩm là Bị lỗi / Hỏng"
                    color="bg-rose-600 border-rose-600"
                  />
                </>
              )}
            </div>
          )}

          {!(mode === 'faulty' && item.status === 'faulty') && (
            <div className="flex flex-col gap-1.5 pb-2">
              <span className="text-xs font-medium opacity-70">Lý do / Ghi chú</span>
              <AppInput
                value={reason}
                onValueChange={setReason}
                placeholder="VD: Tài khoản mất gói Pro, key báo đã kích hoạt..."
                clearLabel="Xóa"
                className="w-full"
              />
            </div>
          )}
          </AppDialogBody>

          <AppDialogFooter>
            <AppDialogClose variant="quiet">Hủy</AppDialogClose>
            <AppButton
              variant={mode === 'faulty' && item.status !== 'faulty' ? 'danger' : 'primary'}
              type="submit"
              disabled={
                busy ||
                (mode === 'replace' && replacementCandidates.length === 0) ||
                (mode === 'refund' && (!targetAsg || isTargetUnpaid))
              }
              className="px-5"
            >
              {busy
                ? 'Đang xử lý...'
                : mode === 'replace'
                  ? 'Xác nhận Đổi mới'
                  : mode === 'refund'
                    ? `Hoàn ${formatVND(parsedRefund)}`
                    : item.status === 'faulty'
                      ? 'Khôi phục về kho'
                      : 'Đánh dấu Bị lỗi / Hỏng'}
            </AppButton>
          </AppDialogFooter>
        </form>
      </AppDialogContent>
    </AppDialog>
  )
}
