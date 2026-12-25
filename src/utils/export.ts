import type {
  BackupPayload,
  CashTransaction,
  InventoryItem,
  MailEntry,
  ProductCategory,
} from '@/types/seller'
import {
  ITEM_STATUS_META,
  MAIL_PROVIDER_LABELS,
  TX_CATEGORY_LABELS,
  formatDateVN,
  getActiveAssignments,
  getAssignmentSaleDate,
  getItemImportDate,
  getItemPrimaryLabel,
  getMailImportDate,
  getMailSaleDate,
  isAssignmentUnpaid,
  resolveMailViewState,
  todayDateStr,
} from './format'

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}

export function downloadBackupJSON(payload: BackupPayload) {
  const json = JSON.stringify(payload, null, 2)
  const blob = new Blob([json], { type: 'application/json;charset=utf-8' })
  downloadBlob(blob, `sellerhub-backup-${todayDateStr()}.json`)
}

function escapeCsvCell(val: string | number | undefined | null): string {
  const str = val === undefined || val === null ? '' : String(val)
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`
  }
  return str
}

export function exportInventoryCSV(items: InventoryItem[], categories: ProductCategory[]) {
  const catObjMap = new Map(categories.map((c) => [c.id, c]))
  const headers = [
    'ID',
    'Danh mục',
    'Loại',
    'Định danh chính (Email / User / Key / Link)',
    'Mật khẩu',
    '2FA / TOTP',
    'Mail khôi phục',
    'Gói',
    'Thông tin mở rộng',
    'Đã bán / Tổng slot',
    'Trạng thái',
    'Giá nhập (VNĐ)',
    'Nguồn nhập',
    'Hạn gốc',
    'Khách đang dùng',
    'Ghi chú',
    'Ngày nhập',
    'Ngày xuất',
  ]

  const rows = items.map((item) => {
    const cat = catObjMap.get(item.categoryId)
    const active = getActiveAssignments(item)
    const extraInfo = item.customFields
      ? Object.entries(item.customFields)
          .map(([k, v]) => `${k}: ${v}`)
          .join(' | ')
      : ''
    const customers = active
      .map(
        (a) =>
          `${a.customerName}${isAssignmentUnpaid(a) ? ' [Chờ thanh toán]' : ''}${a.customerExpiry ? ` (hạn ${formatDateVN(a.customerExpiry)})` : ''}`,
      )
      .join('; ')
    const saleDates = active.map((a) => formatDateVN(getAssignmentSaleDate(a))).join('; ')
    return [
      item.id,
      cat?.name ?? '',
      item.kind === 'account' ? 'Tài khoản' : 'Key / Link',
      getItemPrimaryLabel(item, cat),
      item.password ?? '',
      item.twoFactor ?? '',
      item.recoveryEmail ?? '',
      item.planLabel ?? '',
      extraInfo,
      `${active.length}/${Math.max(1, item.totalSlots || 1)}`,
      ITEM_STATUS_META[item.status].label,
      item.costPrice,
      item.source ?? '',
      item.originExpiry ? formatDateVN(item.originExpiry) : '',
      customers,
      item.note ?? '',
      formatDateVN(getItemImportDate(item)),
      saleDates,
    ]
  })

  const csv = '\uFEFF' + [headers, ...rows].map((r) => r.map(escapeCsvCell).join(',')).join('\r\n')
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' })
  downloadBlob(blob, `sellerhub-kho-${todayDateStr()}.csv`)
}

export function exportTransactionsCSV(transactions: CashTransaction[]) {
  const headers = [
    'Ngày',
    'Thời gian',
    'Loại',
    'Danh mục',
    'Nội dung',
    'Khách hàng',
    'Số tiền (VNĐ)',
    'Giá vốn (VNĐ)',
    'Lãi gộp (VNĐ)',
    'Ghi chú',
  ]

  const rows = transactions.map((tx) => {
    const grossProfit = tx.type === 'income' && tx.category === 'sale' ? tx.amount - (tx.cogs ?? 0) : ''
    return [
      formatDateVN(tx.date),
      new Date(tx.timestamp).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }),
      tx.type === 'income' ? 'Thu' : 'Chi',
      TX_CATEGORY_LABELS[tx.category],
      tx.title,
      tx.customerName ?? '',
      tx.type === 'income' ? tx.amount : -tx.amount,
      tx.cogs ?? '',
      grossProfit,
      tx.note ?? '',
    ]
  })

  const csv = '\uFEFF' + [headers, ...rows].map((r) => r.map(escapeCsvCell).join(',')).join('\r\n')
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' })
  downloadBlob(blob, `sellerhub-thuchi-${todayDateStr()}.csv`)
}

export function exportMailsCSV(
  mails: MailEntry[],
  items: InventoryItem[],
  categories: ProductCategory[],
) {
  const itemsById = new Map(items.map((i) => [i.id, i]))
  const itemsByEmail = new Map(
    items
      .filter((i) => i.kind === 'account' && i.email)
      .map((i) => [i.email!.trim().toLowerCase(), i]),
  )
  const catMap = new Map(categories.map((c) => [c.id, c]))

  const headers = [
    'Email',
    'Mật khẩu',
    '2FA',
    'Mail khôi phục',
    'Loại Mail',
    'Trạng thái hiện tại',
    'Gói đã lên (Pro/Plus)',
    'Khách hàng',
    'Giá nhập mail (VNĐ)',
    'Phí nâng thêm (VNĐ)',
    'Nguồn nhập',
    'Ghi chú',
    'Ngày nhập',
    'Ngày xuất',
  ]

  const rows = mails.map((mail) => {
    const info = resolveMailViewState(mail, itemsById, itemsByEmail, catMap)
    const saleDate = info.activeAssignment
      ? formatDateVN(getAssignmentSaleDate(info.activeAssignment))
      : info.isSold
        ? formatDateVN(getMailSaleDate(mail))
        : ''
    return [
      mail.email,
      mail.password ?? '',
      mail.twoFactor ?? '',
      mail.recoveryEmail ?? '',
      MAIL_PROVIDER_LABELS[mail.provider],
      info.statusLabel,
      info.linkedCategory?.name ?? '',
      info.customerName ?? '',
      mail.costPrice,
      mail.upgradeCost ?? 0,
      mail.source ?? '',
      mail.note ?? '',
      formatDateVN(getMailImportDate(mail)),
      saleDate,
    ]
  })

  const csv = '\uFEFF' + [headers, ...rows].map((r) => r.map(escapeCsvCell).join(',')).join('\r\n')
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' })
  downloadBlob(blob, `sellerhub-mail-${todayDateStr()}.csv`)
}

export function validateBackupPayload(raw: unknown): BackupPayload {
  if (!raw || typeof raw !== 'object') {
    throw new Error('File sao lưu không đúng định dạng JSON.')
  }
  const obj = raw as Record<string, unknown>
  if (
    obj.app !== 'SellerHub' ||
    !Array.isArray(obj.categories) ||
    !Array.isArray(obj.items) ||
    !Array.isArray(obj.transactions)
  ) {
    throw new Error('File JSON không phải bản sao lưu hợp lệ của SellerHub.')
  }
  if (obj.mails !== undefined && !Array.isArray(obj.mails)) {
    throw new Error('Trường danh sách mail trong file sao lưu không hợp lệ.')
  }
  if (obj.serviceOrders !== undefined && !Array.isArray(obj.serviceOrders)) {
    throw new Error('Trường danh sách đơn Add Slot trong file sao lưu không hợp lệ.')
  }
  return obj as unknown as BackupPayload
}
