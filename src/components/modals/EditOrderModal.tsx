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
  AppPasswordInput,
  toast,
} from '@/components/ui'
import type {
  InventoryItem,
  ProductCategory,
  ServiceOrder,
  SlotAssignment,
} from '@/types/seller'
import { getCategoryFields } from '@/utils/accountFormats'
import {
  formatVND,
  getAssignmentSaleDate,
  getItemPrimaryLabel,
} from '@/utils/format'

export type EditOrderTarget =
  | {
      rowKind: 'inventory'
      item: InventoryItem
      category: ProductCategory | undefined
      assignment: SlotAssignment
    }
  | {
      rowKind: 'service'
      order: ServiceOrder
      category: ProductCategory | undefined
    }

export function EditOrderModal({
  target,
  onOpenChange,
  onSaveInventoryOrder,
  onSaveServiceOrder,
}: {
  target: EditOrderTarget | null
  onOpenChange: (open: boolean) => void
  onSaveInventoryOrder: (
    itemId: string,
    assignmentId: string,
    patch: Partial<SlotAssignment>,
  ) => Promise<void>
  onSaveServiceOrder: (orderId: string, patch: Partial<ServiceOrder>) => Promise<void>
}) {
  const [customerName, setCustomerName] = useState('')
  const [customerContact, setCustomerContact] = useState('')
  const [customerEmail, setCustomerEmail] = useState('')
  const [supplierName, setSupplierName] = useState('')
  const [extraFields, setExtraFields] = useState<Record<string, string>>({})
  const [saleDate, setSaleDate] = useState('')
  const [customerExpiry, setCustomerExpiry] = useState('')
  const [note, setNote] = useState('')
  const [saving, setSaving] = useState(false)

  const serviceCustomFields = useMemo(() => {
    if (
      !target ||
      target.rowKind !== 'service' ||
      !target.category ||
      target.category.kind !== 'service'
    ) {
      return []
    }
    return getCategoryFields(target.category).filter((f) => f.key !== 'email')
  }, [target])

  useEffect(() => {
    if (!target) return
    if (target.rowKind === 'inventory') {
      const { assignment } = target
      setCustomerName(assignment.customerName)
      setCustomerContact(assignment.customerContact ?? '')
      setSaleDate(getAssignmentSaleDate(assignment))
      setCustomerExpiry(assignment.customerExpiry ?? '')
      setNote(assignment.note ?? '')
      setCustomerEmail('')
      setSupplierName('')
      setExtraFields({})
    } else {
      const { order } = target
      setCustomerName(order.customerName)
      setCustomerContact(order.customerContact ?? '')
      setCustomerEmail(order.customerEmail)
      setSupplierName(order.supplierName ?? '')
      setExtraFields(order.customFields ? { ...order.customFields } : {})
      setSaleDate(order.saleDate)
      setCustomerExpiry(order.customerExpiry ?? '')
      setNote(order.note ?? '')
    }
  }, [target])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!target) return

    const cleanName = customerName.trim() || 'Khách lẻ'
    const cleanContact = customerContact.trim() || undefined
    const cleanExpiry = customerExpiry || undefined
    const cleanNote = note.trim() || undefined

    setSaving(true)
    try {
      if (target.rowKind === 'inventory') {
        await onSaveInventoryOrder(target.item.id, target.assignment.id, {
          customerName: cleanName,
          customerContact: cleanContact,
          saleDate: saleDate || getAssignmentSaleDate(target.assignment),
          customerExpiry: cleanExpiry,
          note: cleanNote,
        })
      } else {
        const cleanEmail = customerEmail.trim()
        if (!cleanEmail) {
          toast.error('Vui lòng nhập email khách cần lên slot.')
          return
        }
        const cleanedCustom: Record<string, string> = {}
        for (const f of serviceCustomFields) {
          const val = (extraFields[f.key] ?? '').trim()
          if (f.required && !val) {
            toast.error(`Vui lòng nhập ${f.label}.`)
            return
          }
          if (val) cleanedCustom[f.key] = val
        }
        await onSaveServiceOrder(target.order.id, {
          customerName: cleanName,
          customerContact: cleanContact,
          customerEmail: cleanEmail,
          supplierName: supplierName.trim() || undefined,
          customFields: Object.keys(cleanedCustom).length > 0 ? cleanedCustom : undefined,
          saleDate: saleDate || target.order.saleDate,
          customerExpiry: cleanExpiry,
          note: cleanNote,
        })
      }
      toast.success('Đã cập nhật thông tin đơn hàng.')
      onOpenChange(false)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Không thể cập nhật đơn hàng.')
    } finally {
      setSaving(false)
    }
  }

  const priceSummary =
    target?.rowKind === 'inventory'
      ? formatVND(target.assignment.soldPrice)
      : target?.rowKind === 'service'
        ? target.order.thirdPartyCost > 0
          ? `Thu ${formatVND(target.order.soldPrice)} · Chi ${formatVND(target.order.thirdPartyCost)}`
          : formatVND(target.order.soldPrice)
        : ''

  const itemSubtitle =
    target?.rowKind === 'inventory'
      ? `${target.category?.name ?? 'Sản phẩm'} · ${getItemPrimaryLabel(target.item, target.category)}`
      : target?.rowKind === 'service'
        ? `${target.category?.name ?? 'Add Slot'} · ${target.order.customerEmail}`
        : ''

  return (
    <AppDialog
      open={Boolean(target)}
      onOpenChange={onOpenChange}
      snapPoints={[0.72, 0.94]}
      defaultSnapPoint={0.72}
    >
      <AppDialogContent className="md:max-w-xl">
        <AppDialogHeader>
          <AppDialogTitle>Chỉnh sửa thông tin đơn hàng</AppDialogTitle>
          {target && (
            <AppDialogDescription className="truncate text-xs">
              {itemSubtitle} · <span className="font-mono font-semibold">{priceSummary}</span>
            </AppDialogDescription>
          )}
        </AppDialogHeader>

        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          <AppDialogBody className="space-y-3.5">
            {target?.rowKind === 'service' && (
              <>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="flex min-w-0 flex-col gap-1.5">
                    <span className="text-xs font-medium opacity-70">
                      Email khách cần lên slot *
                    </span>
                    <AppInput
                      required
                      value={customerEmail}
                      onValueChange={setCustomerEmail}
                      placeholder="khachhang@gmail.com"
                      clearLabel="Xóa"
                      className="w-full"
                      inputClassName="font-mono"
                    />
                  </div>
                  <div className="flex min-w-0 flex-col gap-1.5">
                    <span className="text-xs font-medium opacity-70">Bên thứ 3 xử lý</span>
                    <AppInput
                      value={supplierName}
                      onValueChange={setSupplierName}
                      placeholder="Nguồn Tele / Kho..."
                      clearLabel="Xóa"
                      className="w-full"
                    />
                  </div>
                </div>

                {serviceCustomFields.length > 0 && (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {serviceCustomFields.map((field, idx) => {
                      const isLastOdd =
                        serviceCustomFields.length % 2 === 1 &&
                        idx === serviceCustomFields.length - 1
                      return (
                        <div
                          key={field.id}
                          className={`flex min-w-0 flex-col gap-1.5 ${isLastOdd ? 'sm:col-span-2' : ''}`}
                        >
                          <span className="text-xs font-medium opacity-70">
                            {field.label}
                            {field.required ? ' *' : ''}
                          </span>
                          {field.type === 'secret' ? (
                            <AppPasswordInput
                              required={Boolean(field.required)}
                              value={extraFields[field.key] ?? ''}
                              onValueChange={(v) =>
                                setExtraFields((p) => ({ ...p, [field.key]: v }))
                              }
                              placeholder={field.placeholder}
                              inputClassName="font-mono"
                            />
                          ) : (
                            <AppInput
                              required={Boolean(field.required)}
                              value={extraFields[field.key] ?? ''}
                              onValueChange={(v) =>
                                setExtraFields((p) => ({ ...p, [field.key]: v }))
                              }
                              placeholder={field.placeholder}
                              clearLabel="Xóa"
                              className="w-full"
                              inputClassName="font-mono"
                            />
                          )}
                        </div>
                      )
                    })}
                  </div>
                )}
              </>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="flex min-w-0 flex-col gap-1.5">
                <span className="text-xs font-medium opacity-70">Tên khách hàng *</span>
                <AppInput
                  required
                  value={customerName}
                  onValueChange={setCustomerName}
                  placeholder="Khách lẻ"
                  clearLabel="Xóa"
                  className="w-full"
                />
              </div>
              <div className="flex min-w-0 flex-col gap-1.5">
                <span className="text-xs font-medium opacity-70">Zalo / FB / Mã đơn</span>
                <AppInput
                  value={customerContact}
                  onValueChange={setCustomerContact}
                  placeholder="Zalo 09... hoặc mã đơn"
                  clearLabel="Xóa"
                  className="w-full"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="flex min-w-0 flex-col gap-1.5">
                <span className="text-xs font-medium opacity-70">Ngày bán / xuất đơn</span>
                <AppDatePicker
                  surface="dialog"
                  value={saleDate}
                  onChange={setSaleDate}
                  label="Chọn ngày bán"
                  className="w-full justify-start"
                />
              </div>
              <div className="flex min-w-0 flex-col gap-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium opacity-70">Hạn bảo hành khách</span>
                  {customerExpiry && (
                    <button
                      type="button"
                      onClick={() => setCustomerExpiry('')}
                      className="cursor-pointer text-[11px] font-medium text-[#007aff] hover:underline"
                    >
                      Không giới hạn
                    </button>
                  )}
                </div>
                <AppDatePicker
                  surface="dialog"
                  value={customerExpiry}
                  onChange={setCustomerExpiry}
                  label="Chọn hạn bảo hành khách"
                  className="w-full justify-start"
                />
              </div>
            </div>

            <div className="flex min-w-0 flex-col gap-1.5 pb-1">
              <span className="text-xs font-medium opacity-70">Ghi chú đơn hàng</span>
              <AppInput
                value={note}
                onValueChange={setNote}
                placeholder="Ghi chú thêm cho đơn này..."
                clearLabel="Xóa"
                className="w-full"
              />
            </div>

            <p className="text-[11px] leading-relaxed text-neutral-500 dark:text-neutral-400">
              Giá bán và số tiền thu/chi giữ nguyên để đảm bảo khớp Sổ Thu & Chi.
            </p>
          </AppDialogBody>

          <AppDialogFooter>
            <AppDialogClose variant="quiet">Hủy</AppDialogClose>
            <AppButton variant="primary" type="submit" disabled={saving} className="px-5">
              {saving ? 'Đang lưu...' : 'Lưu thay đổi'}
            </AppButton>
          </AppDialogFooter>
        </form>
      </AppDialogContent>
    </AppDialog>
  )
}
