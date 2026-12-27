import type {
  AccentColor,
  InventoryItem,
  ItemStatus,
  MailEntry,
  MailProvider,
  ProductCategory,
  ServiceOrder,
  SlotAssignment,
  TransactionCategory,
} from '@/types/seller'
import {
  getCategoryFields,
  getPrimaryFieldDef,
  readItemFieldValue,
} from './accountFormats'

export function createId(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().slice(0, 10)}`
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`
}

export function formatVND(amount: number, showSign = false): string {
  const abs = Math.abs(Math.round(amount))
  const formatted = new Intl.NumberFormat('vi-VN').format(abs)
  if (amount < 0) return `-${formatted} ₫`
  if (showSign && amount > 0) return `+${formatted} ₫`
  return `${formatted} ₫`
}

export function formatNumber(n: number): string {
  return new Intl.NumberFormat('vi-VN').format(Math.round(n))
}

export function todayDateStr(): string {
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function addDaysToDate(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split('-').map(Number)
  const dt = new Date(y, (m || 1) - 1, d || 1)
  dt.setDate(dt.getDate() + days)
  const yy = dt.getFullYear()
  const mm = String(dt.getMonth() + 1).padStart(2, '0')
  const dd = String(dt.getDate()).padStart(2, '0')
  return `${yy}-${mm}-${dd}`
}

export function formatDateVN(dateStr?: string): string {
  if (!dateStr) return '—'
  if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    const [y, m, d] = dateStr.split('-')
    return `${d}/${m}/${y}`
  }
  const d = new Date(dateStr)
  if (Number.isNaN(d.getTime())) return dateStr
  return d.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' })
}

export function formatDateTimeVN(iso?: string): string {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return d.toLocaleString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  })
}

export function daysUntil(dateStr?: string): number | null {
  if (!dateStr) return null
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr)
  if (!match) return null
  const target = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
  const now = new Date()
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  return Math.round((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24))
}

export type ExpiryState = 'none' | 'ok' | 'soon' | 'expired'

export function getExpiryState(dateStr?: string, warningDays = 5): ExpiryState {
  const diff = daysUntil(dateStr)
  if (diff === null) return 'none'
  if (diff < 0) return 'expired'
  if (diff <= warningDays) return 'soon'
  return 'ok'
}

export function formatExpiryLabel(dateStr?: string): string {
  const diff = daysUntil(dateStr)
  if (diff === null) return 'Không giới hạn'
  if (diff < 0) return `Quá hạn ${Math.abs(diff)} ngày`
  if (diff === 0) return 'Hết hạn hôm nay'
  if (diff === 1) return 'Còn 1 ngày'
  return `Còn ${diff} ngày`
}

export function getActiveAssignments(item: InventoryItem): SlotAssignment[] {
  return item.assignments.filter((a) => a.status === 'active')
}

export function isAssignmentUnpaid(
  asg: Pick<SlotAssignment, 'status' | 'paymentStatus'>,
): boolean {
  return asg.status === 'active' && asg.paymentStatus === 'unpaid'
}

export function getUnpaidAssignments(item: InventoryItem): SlotAssignment[] {
  return item.assignments.filter(isAssignmentUnpaid)
}

export function getRemainingSlots(item: InventoryItem): number {
  if (item.status === 'faulty') return 0
  return Math.max(0, item.totalSlots - getActiveAssignments(item).length)
}

export function computeItemStatus(item: Pick<InventoryItem, 'status' | 'totalSlots' | 'assignments'>): ItemStatus {
  if (item.status === 'faulty') return 'faulty'
  const activeCount = item.assignments.filter((a) => a.status === 'active').length
  if (activeCount <= 0) return 'available'
  if (activeCount < item.totalSlots) return 'partial'
  return 'sold'
}

export function getItemPrimaryLabel(
  item: InventoryItem,
  category?: Pick<ProductCategory, 'kind' | 'fields'> | null,
): string {
  if (category) {
    const primaryField = getPrimaryFieldDef(category)
    const primaryVal = readItemFieldValue(item, primaryField.key).trim()
    if (primaryVal) return primaryVal
  }
  if (item.kind === 'key') {
    if (item.keyCode?.trim()) return item.keyCode.trim()
  } else if (item.email?.trim()) {
    return item.email.trim()
  }
  if (item.keyCode?.trim()) return item.keyCode.trim()
  if (item.email?.trim()) return item.email.trim()
  if (item.customFields) {
    const firstCustom = Object.values(item.customFields).find((v) => v?.trim())
    if (firstCustom) return firstCustom.trim()
  }
  return item.kind === 'key' ? '(Chưa có mã / link)' : '(Chưa có định danh)'
}

export function getItemSearchText(
  item: InventoryItem,
  category?: Pick<ProductCategory, 'name' | 'kind' | 'fields'> | null,
): string {
  const fieldValues = getCategoryFields(category).map((f) => readItemFieldValue(item, f.key))
  const customValues = item.customFields ? Object.values(item.customFields) : []
  return [
    item.email,
    item.password,
    item.recoveryEmail,
    item.keyCode,
    item.planLabel,
    item.source,
    item.note,
    item.faultReason,
    category?.name,
    ...fieldValues,
    ...customValues,
    ...item.assignments.map((a) => `${a.customerName} ${a.customerContact ?? ''}`),
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase()
}

export function getItemImportDate(item: Pick<InventoryItem, 'importDate' | 'createdAt'>): string {
  return item.importDate || item.createdAt.slice(0, 10)
}

export function getMailImportDate(mail: Pick<MailEntry, 'importDate' | 'createdAt'>): string {
  return mail.importDate || mail.createdAt.slice(0, 10)
}

export function getAssignmentSaleDate(asg: Pick<SlotAssignment, 'saleDate' | 'soldAt'>): string {
  return asg.saleDate || asg.soldAt.slice(0, 10)
}

export function getMailSaleDate(mail: Pick<MailEntry, 'directSaleDate' | 'directSoldAt' | 'updatedAt'>): string {
  return mail.directSaleDate || (mail.directSoldAt ?? mail.updatedAt).slice(0, 10)
}

export function maskSecret(value?: string, visibleChars = 3): string {
  if (!value) return '—'
  if (value.length <= visibleChars + 2) return '••••••••'
  return `${value.slice(0, visibleChars)}••••••${value.slice(-2)}`
}

export function renderDeliveryMessage(
  template: string,
  item: InventoryItem,
  category: ProductCategory | undefined,
  assignment: SlotAssignment,
): string {
  const vars: Record<string, string> = {
    '{{product}}': category?.name ?? (item.kind === 'account' ? 'Tài khoản' : 'Key'),
    '{{primary}}': getItemPrimaryLabel(item, category),
    '{{email}}': readItemFieldValue(item, 'email'),
    '{{password}}': readItemFieldValue(item, 'password'),
    '{{twoFactor}}': readItemFieldValue(item, 'twoFactor') || 'Không có',
    '{{recoveryEmail}}': readItemFieldValue(item, 'recoveryEmail') || 'Không có',
    '{{keyCode}}': readItemFieldValue(item, 'keyCode'),
    '{{planLabel}}': readItemFieldValue(item, 'planLabel'),
    '{{customerName}}': assignment.customerName || 'Bạn',
    '{{customerExpiry}}': assignment.customerExpiry ? formatDateVN(assignment.customerExpiry) : 'Theo gói',
    '{{originExpiry}}': item.originExpiry ? formatDateVN(item.originExpiry) : 'Không giới hạn',
    '{{price}}': formatVND(assignment.soldPrice),
    '{{note}}': assignment.note || item.note || '',
  }

  for (const field of getCategoryFields(category)) {
    const token = `{{${field.key}}}`
    if (!(token in vars)) {
      const val = readItemFieldValue(item, field.key).trim()
      vars[token] = val || '—'
    } else if (!vars[token]) {
      const val = readItemFieldValue(item, field.key).trim()
      if (val) vars[token] = val
    }
  }

  if (item.customFields) {
    for (const [key, val] of Object.entries(item.customFields)) {
      const token = `{{${key}}}`
      if (!(token in vars)) {
        vars[token] = val?.trim() || '—'
      }
    }
  }

  let output = template
  for (const [key, val] of Object.entries(vars)) {
    output = output.split(key).join(val)
  }
  // Replace any unpopulated {{field}} tokens cleanly
  output = output.replace(/\{\{[a-zA-Z0-9_]+\}\}/g, '')
  return output.trim()
}

export function renderServiceOrderMessage(
  template: string,
  order: ServiceOrder,
  category?: ProductCategory,
): string {
  const vars: Record<string, string> = {
    '{{product}}': category?.name ?? 'Dịch vụ Add Slot',
    '{{primary}}': order.customerEmail,
    '{{email}}': order.customerEmail,
    '{{customerName}}': order.customerName || 'Bạn',
    '{{customerExpiry}}': order.customerExpiry ? formatDateVN(order.customerExpiry) : 'Theo gói',
    '{{price}}': formatVND(order.soldPrice),
    '{{note}}': order.note || '',
  }
  if (order.customFields) {
    for (const [key, val] of Object.entries(order.customFields)) {
      const token = `{{${key}}}`
      if (!(token in vars)) {
        vars[token] = val?.trim() || '—'
      }
    }
  }
  let output = template
  for (const [key, val] of Object.entries(vars)) {
    output = output.split(key).join(val)
  }
  output = output.replace(/\{\{[a-zA-Z0-9_]+\}\}/g, '')
  return output.trim()
}

export function renderRenewalReminderMessage({
  customerName,
  productName,
  targetLabel,
  expiry,
  isExpired,
}: {
  customerName?: string
  productName?: string
  targetLabel?: string
  expiry?: string
  isExpired?: boolean
}): string {
  const name = customerName?.trim() || 'bạn'
  const product = productName?.trim() || 'gói dịch vụ'
  const target = targetLabel?.trim() ? ` (${targetLabel.trim()})` : ''
  const dateText = expiry ? ` ngày ${formatDateVN(expiry)}` : ''

  if (isExpired) {
    return `Chào ${name}, gói ${product}${target} bên mình đã hết hạn${dateText} rồi ạ. Bạn có muốn gia hạn tiếp để dùng lại bình thường không để shop hỗ trợ nhé!`
  }
  return `Chào ${name}, gói ${product}${target} bên mình sắp hết hạn${dateText}. Bạn có muốn gia hạn tiếp không để shop giữ slot cho mình nhé!`
}

export function renderSupplierOrderMessage(
  order: ServiceOrder,
  category?: ProductCategory,
): string {
  const lines = [`Nâng ${category?.name ?? 'Add Slot'}`, `• Email: ${order.customerEmail}`]
  if (category && category.kind === 'service' && order.customFields) {
    for (const f of getCategoryFields(category)) {
      if (f.key === 'email') continue
      const val = order.customFields[f.key]?.trim()
      if (val) lines.push(`• ${f.label}: ${val}`)
    }
  }
  if (order.customerExpiry) {
    lines.push(`• Hạn yêu cầu: ${formatDateVN(order.customerExpiry)}`)
  }
  if (order.note?.trim()) {
    lines.push(`• Ghi chú: ${order.note.trim()}`)
  }
  return lines.join('\n')
}

export const ACCENT_STYLES: Record<
  AccentColor,
  { badge: string; dot: string; ring: string; bgSoft: string; hex: string }
> = {
  emerald: {
    badge: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
    dot: 'bg-emerald-400',
    ring: 'ring-emerald-400/40',
    bgSoft: 'bg-emerald-500/12',
    hex: '#10b981',
  },
  sky: {
    badge: 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30',
    dot: 'bg-sky-400',
    ring: 'ring-sky-400/40',
    bgSoft: 'bg-sky-500/12',
    hex: '#0ea5e9',
  },
  violet: {
    badge: 'bg-violet-500/15 text-violet-700 dark:text-violet-300 border-violet-500/30',
    dot: 'bg-violet-400',
    ring: 'ring-violet-400/40',
    bgSoft: 'bg-violet-500/12',
    hex: '#8b5cf6',
  },
  amber: {
    badge: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30',
    dot: 'bg-amber-400',
    ring: 'ring-amber-400/40',
    bgSoft: 'bg-amber-500/12',
    hex: '#f59e0b',
  },
  rose: {
    badge: 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30',
    dot: 'bg-rose-400',
    ring: 'ring-rose-400/40',
    bgSoft: 'bg-rose-500/12',
    hex: '#f43f5e',
  },
  cyan: {
    badge: 'bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 border-cyan-500/30',
    dot: 'bg-cyan-400',
    ring: 'ring-cyan-400/40',
    bgSoft: 'bg-cyan-500/12',
    hex: '#06b6d4',
  },
}

export const TX_CATEGORY_LABELS: Record<TransactionCategory, string> = {
  sale: 'Bán hàng',
  stock_import: 'Nhập kho',
  refund: 'Hoàn tiền / Bảo hành',
  ads: 'Quảng cáo / Marketing',
  tool_fee: 'Phí công cụ / Proxy',
  service: 'Dịch vụ / Nâng hộ',
  other: 'Khác',
}

export const ITEM_STATUS_META: Record<
  ItemStatus,
  { label: string; badgeClass: string; dotClass: string }
> = {
  available: {
    label: 'Sẵn sàng',
    badgeClass: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
    dotClass: 'bg-emerald-400',
  },
  partial: {
    label: 'Còn hàng',
    badgeClass: 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30',
    dotClass: 'bg-sky-400',
  },
  sold: {
    label: 'Đã bán',
    badgeClass: 'bg-neutral-500/15 text-neutral-700 dark:text-neutral-300 border-neutral-500/30',
    dotClass: 'bg-neutral-400',
  },
  faulty: {
    label: 'Bị lỗi / Hỏng',
    badgeClass: 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30',
    dotClass: 'bg-rose-400',
  },
}

export const MAIL_PROVIDER_LABELS: Record<MailProvider, string> = {
  gmail: 'Gmail',
  outlook: 'Outlook / Hotmail',
  edu: 'Mail Edu',
  domain: 'Mail Domain riêng',
  other: 'Khác',
}

export function inferMailProvider(email: string): MailProvider {
  const lower = email.trim().toLowerCase()
  const domain = lower.split('@')[1] ?? ''
  if (domain === 'gmail.com' || domain === 'googlemail.com') return 'gmail'
  if (domain.includes('outlook.') || domain.includes('hotmail.') || domain === 'live.com') {
    return 'outlook'
  }
  if (domain.endsWith('.edu') || domain.includes('.edu.')) return 'edu'
  if (domain) return 'domain'
  return 'other'
}

export type ResolvedMailState =
  | 'unused'
  | 'upgraded_ready'
  | 'sold_upgraded'
  | 'sold_direct'
  | 'unpaid_upgraded'
  | 'unpaid_direct'
  | 'faulty'

export interface ResolvedMailInfo {
  state: ResolvedMailState
  linkedItem?: InventoryItem
  linkedCategory?: ProductCategory
  activeAssignment?: SlotAssignment
  customerName?: string
  customerContact?: string
  soldPrice?: number
  statusLabel: string
  dotClass: string
  badgeClass: string
  isUnpaid: boolean
  isSold: boolean
  isUpgraded: boolean
}

export function resolveMailViewState(
  mail: MailEntry,
  itemsById: Map<string, InventoryItem>,
  itemsByEmail: Map<string, InventoryItem>,
  categoriesById: Map<string, ProductCategory>,
): ResolvedMailInfo {
  const linkedItem =
    (mail.linkedItemId ? itemsById.get(mail.linkedItemId) : undefined) ??
    itemsByEmail.get(mail.email.trim().toLowerCase())
  const linkedCategory =
    (linkedItem ? categoriesById.get(linkedItem.categoryId) : undefined) ??
    (mail.linkedCategoryId ? categoriesById.get(mail.linkedCategoryId) : undefined)

  const isFaulty =
    mail.status === 'faulty' ||
    linkedItem?.status === 'faulty' ||
    Boolean(mail.faultReason?.trim()) ||
    Boolean(linkedItem?.faultReason?.trim())

  if (isFaulty) {
    return {
      state: 'faulty',
      linkedItem,
      linkedCategory,
      statusLabel: 'Bị lỗi',
      dotClass: 'bg-rose-500',
      badgeClass: 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30',
      isUnpaid: false,
      isSold: false,
      isUpgraded: Boolean(linkedItem || mail.linkedCategoryId),
    }
  }

  if (linkedItem) {
    const activeAssignments = getActiveAssignments(linkedItem)
    const activeAsg = activeAssignments[0]
    if (activeAsg) {
      const unpaid = isAssignmentUnpaid(activeAsg)
      if (unpaid) {
        return {
          state: 'unpaid_upgraded',
          linkedItem,
          linkedCategory,
          activeAssignment: activeAsg,
          customerName: activeAsg.customerName,
          customerContact: activeAsg.customerContact,
          soldPrice: activeAsg.soldPrice,
          statusLabel: 'Chờ thanh toán',
          dotClass: 'bg-amber-500',
          badgeClass: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30',
          isUnpaid: true,
          isSold: true,
          isUpgraded: true,
        }
      }
      return {
        state: 'sold_upgraded',
        linkedItem,
        linkedCategory,
        activeAssignment: activeAsg,
        customerName: activeAsg.customerName,
        customerContact: activeAsg.customerContact,
        soldPrice: activeAsg.soldPrice,
        statusLabel: 'Đã bán',
        dotClass: 'bg-neutral-400',
        badgeClass: 'bg-neutral-500/15 text-neutral-700 dark:text-neutral-300 border-neutral-500/30',
        isUnpaid: false,
        isSold: true,
        isUpgraded: true,
      }
    }

    return {
      state: 'upgraded_ready',
      linkedItem,
      linkedCategory,
      statusLabel: 'Sẵn sàng',
      dotClass: 'bg-sky-500',
      badgeClass: 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30',
      isUnpaid: false,
      isSold: false,
      isUpgraded: true,
    }
  }

  if (mail.status === 'sold' || mail.directCustomerName) {
    const unpaid = mail.directPaymentStatus === 'unpaid'
    if (unpaid) {
      return {
        state: 'unpaid_direct',
        customerName: mail.directCustomerName,
        customerContact: mail.directCustomerContact,
        soldPrice: mail.directSoldPrice,
        statusLabel: 'Chờ thanh toán',
        dotClass: 'bg-amber-500',
        badgeClass: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30',
        isUnpaid: true,
        isSold: true,
        isUpgraded: false,
      }
    }
    return {
      state: 'sold_direct',
      customerName: mail.directCustomerName,
      customerContact: mail.directCustomerContact,
      soldPrice: mail.directSoldPrice,
      statusLabel: 'Đã bán',
      dotClass: 'bg-neutral-400',
      badgeClass: 'bg-neutral-500/15 text-neutral-700 dark:text-neutral-300 border-neutral-500/30',
      isUnpaid: false,
      isSold: true,
      isUpgraded: false,
    }
  }

  if (mail.status === 'upgraded' && mail.linkedCategoryId) {
    return {
      state: 'upgraded_ready',
      linkedCategory,
      statusLabel: 'Sẵn sàng',
      dotClass: 'bg-sky-500',
      badgeClass: 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30',
      isUnpaid: false,
      isSold: false,
      isUpgraded: true,
    }
  }

  return {
    state: 'unused',
    statusLabel: 'Chưa dùng',
    dotClass: 'bg-emerald-500',
    badgeClass: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
    isUnpaid: false,
    isSold: false,
    isUpgraded: false,
  }
}
