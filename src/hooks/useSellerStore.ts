import { useCallback, useEffect, useLayoutEffect, useState } from 'react'
import {
  DEFAULT_SETTINGS,
  clearAllAndStartFresh,
  db,
  ensureInitialized,
  exportFullBackup,
  exportSyncSnapshot,
  loadDemoData,
  restoreFullBackup,
} from '@/db/database'
import type {
  AppSettings,
  BackupPayload,
  CashTransaction,
  InventoryItem,
  MailEntry,
  MailProvider,
  PaymentStatus,
  ProductCategory,
  SlotAssignment,
  TransactionCategory,
  TransactionType,
} from '@/types/seller'
import {
  computeItemStatus,
  createId,
  getItemPrimaryLabel,
  inferMailProvider,
  renderDeliveryMessage,
  todayDateStr,
} from '@/utils/format'

export interface NewItemInput {
  categoryId: string
  email?: string
  password?: string
  twoFactor?: string
  recoveryEmail?: string
  keyCode?: string
  planLabel?: string
  totalSlots: number
  source?: string
  costPrice: number
  importDate?: string
  originExpiry?: string
  note?: string
}

export interface SellSlotInput {
  customerName: string
  customerContact?: string
  soldPrice: number
  customerExpiry?: string
  note?: string
  saleDate?: string
  paymentStatus?: PaymentStatus
}

export interface ManualTxInput {
  type: TransactionType
  category: TransactionCategory
  amount: number
  date: string
  title: string
  customerName?: string
  note?: string
}

export interface NewMailInput {
  email: string
  password?: string
  recoveryEmail?: string
  twoFactor?: string
  provider?: MailProvider
  source?: string
  costPrice: number
  importDate?: string
  note?: string
}

export interface SellDirectMailInput {
  customerName: string
  customerContact?: string
  soldPrice: number
  saleDate?: string
  note?: string
  paymentStatus?: PaymentStatus
}

async function unlinkMailsForDeletedItems(itemIds: string[], now: string) {
  if (itemIds.length === 0) return
  const idSet = new Set(itemIds)
  const linked = await db.mails.filter((m) => Boolean(m.linkedItemId && idSet.has(m.linkedItemId))).toArray()
  if (linked.length === 0) return
  await db.mails.bulkPut(
    linked.map((m) => ({
      ...m,
      linkedItemId: undefined,
      linkedCategoryId: undefined,
      upgradeCost: undefined,
      upgradedAt: undefined,
      status: m.status === 'faulty' ? 'faulty' : m.directCustomerName ? 'sold' : 'unused',
      updatedAt: now,
    })),
  )
}

async function linkMatchingMailToItem(item: InventoryItem, now: string) {
  if (item.kind !== 'account' || !item.email) return
  const norm = item.email.trim().toLowerCase()
  const matched = await db.mails.filter((m) => m.email.trim().toLowerCase() === norm).first()
  if (!matched || matched.linkedItemId || matched.status === 'faulty') return
  await db.mails.put({
    ...matched,
    status: 'upgraded',
    linkedItemId: item.id,
    linkedCategoryId: item.categoryId,
    upgradedAt: matched.upgradedAt ?? now,
    updatedAt: now,
  })
}

function applyHtmlTheme(theme: 'dark' | 'light') {
  const root = document.documentElement
  if (theme === 'dark') {
    root.classList.add('dark')
    root.setAttribute('data-theme', 'dark')
  } else {
    root.classList.remove('dark')
    root.setAttribute('data-theme', 'light')
  }

  const themeMeta = document.querySelector('meta[name="theme-color"]')
  if (themeMeta) {
    themeMeta.setAttribute('content', theme === 'dark' ? '#09090b' : '#f5f5f7')
  }

  const statusMeta = document.querySelector('meta[name="apple-mobile-web-app-status-bar-style"]')
  if (statusMeta) {
    statusMeta.setAttribute('content', theme === 'dark' ? 'black-translucent' : 'default')
  }
}

export function useSellerStore() {
  const [loading, setLoading] = useState(true)
  const [categories, setCategories] = useState<ProductCategory[]>([])
  const [items, setItems] = useState<InventoryItem[]>([])
  const [transactions, setTransactions] = useState<CashTransaction[]>([])
  const [mails, setMails] = useState<MailEntry[]>([])
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS)
  const [localMutationSeq, setLocalMutationSeq] = useState(0)

  const refresh = useCallback(async (options?: { markDirty?: boolean }) => {
    const [cats, allItems, allTxs, allMails, st] = await Promise.all([
      db.categories.toArray(),
      db.items.orderBy('createdAt').reverse().toArray(),
      db.transactions.orderBy('timestamp').reverse().toArray(),
      db.mails.orderBy('createdAt').reverse().toArray(),
      db.settings.get('main'),
    ])
    setCategories(cats)
    setItems(allItems)
    setTransactions(allTxs)
    setMails(allMails)
    if (st) {
      applyHtmlTheme(st.theme)
      setSettings(st)
    }
    if (options?.markDirty !== false) {
      setLocalMutationSeq((n) => n + 1)
    }
  }, [])

  useEffect(() => {
    let active = true
    ;(async () => {
      try {
        await ensureInitialized()
        if (active) {
          await refresh({ markDirty: false })
        }
      } finally {
        if (active) setLoading(false)
      }
    })()
    return () => {
      active = false
    }
  }, [refresh])

  // Sync HTML theme class synchronously before layout effects for Tailwind v4 and Liquid Glass engine
  useLayoutEffect(() => {
    applyHtmlTheme(settings.theme)
  }, [settings.theme])

  const updateSettings = useCallback(
    async (patch: Partial<AppSettings>) => {
      const current = (await db.settings.get('main')) ?? DEFAULT_SETTINGS
      const next: AppSettings = { ...current, ...patch, id: 'main' }
      applyHtmlTheme(next.theme)
      await db.settings.put(next)
      setSettings(next)
      setLocalMutationSeq((n) => n + 1)
    },
    [],
  )

  const addSingleItem = useCallback(
    async (input: NewItemInput, recordExpenseToday: boolean) => {
      const cat = categories.find((c) => c.id === input.categoryId)
      if (!cat) throw new Error('Không tìm thấy danh mục sản phẩm.')
      const now = new Date().toISOString()
      const importDate = input.importDate || todayDateStr()
      const item: InventoryItem = {
        id: createId(cat.kind === 'account' ? 'acc' : 'key'),
        categoryId: cat.id,
        kind: cat.kind,
        email: input.email?.trim() || undefined,
        password: input.password?.trim() || undefined,
        twoFactor: input.twoFactor?.trim() || undefined,
        recoveryEmail: input.recoveryEmail?.trim() || undefined,
        keyCode: input.keyCode?.trim() || undefined,
        planLabel: input.planLabel?.trim() || undefined,
        totalSlots: Math.max(1, Math.round(input.totalSlots || 1)),
        assignments: [],
        source: input.source?.trim() || undefined,
        costPrice: Math.max(0, Math.round(input.costPrice || 0)),
        importDate,
        originExpiry: input.originExpiry || undefined,
        status: 'available',
        note: input.note?.trim() || undefined,
        createdAt: now,
        updatedAt: now,
      }

      await db.transaction('rw', db.items, db.transactions, db.mails, async () => {
        await db.items.put(item)
        await linkMatchingMailToItem(item, now)
        if (recordExpenseToday && item.costPrice > 0) {
          const tx: CashTransaction = {
            id: createId('tx'),
            type: 'expense',
            category: 'stock_import',
            amount: item.costPrice,
            date: importDate,
            timestamp: now,
            title: `Nhập 1 ${cat.name} — ${getItemPrimaryLabel(item)}`,
            note: item.source ? `Nguồn: ${item.source}` : undefined,
            relatedItemId: item.id,
          }
          await db.transactions.put(tx)
        }
      })

      await refresh()
      return item
    },
    [categories, refresh],
  )

  const bulkImportItems = useCallback(
    async (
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
    ) => {
      const cat = categories.find((c) => c.id === common.categoryId)
      if (!cat) throw new Error('Không tìm thấy danh mục sản phẩm.')
      if (rows.length === 0) return []

      const baseTime = Date.now()
      const importDate = common.importDate || todayDateStr()
      const newItems: InventoryItem[] = rows.map((row, index) => {
        const ts = new Date(baseTime + index).toISOString()
        return {
          id: createId(cat.kind === 'account' ? 'acc' : 'key'),
          categoryId: cat.id,
          kind: cat.kind,
          email: row.email?.trim() || undefined,
          password: row.password?.trim() || undefined,
          twoFactor: row.twoFactor?.trim() || undefined,
          recoveryEmail: row.recoveryEmail?.trim() || undefined,
          keyCode: row.keyCode?.trim() || undefined,
          planLabel: row.planLabel?.trim() || common.planLabel?.trim() || undefined,
          totalSlots: Math.max(1, Math.round(common.totalSlots || 1)),
          assignments: [],
          source: common.source?.trim() || undefined,
          costPrice: Math.max(0, Math.round(common.costPricePerItem || 0)),
          importDate,
          originExpiry: common.originExpiry || undefined,
          status: 'available',
          note: row.note?.trim() || common.note?.trim() || undefined,
          createdAt: ts,
          updatedAt: ts,
        }
      })

      const totalCost = newItems.reduce((sum, it) => sum + it.costPrice, 0)

      await db.transaction('rw', db.items, db.transactions, db.mails, async () => {
        await db.items.bulkPut(newItems)
        const now = new Date().toISOString()
        for (const it of newItems) {
          await linkMatchingMailToItem(it, now)
        }
        if (recordExpenseToday && totalCost > 0) {
          const tx: CashTransaction = {
            id: createId('tx'),
            type: 'expense',
            category: 'stock_import',
            amount: totalCost,
            date: importDate,
            timestamp: new Date().toISOString(),
            title: `Nhập lô ${newItems.length} ${cat.name}${common.source ? ` (${common.source})` : ''}`,
            note: `Đơn giá nhập: ${common.costPricePerItem.toLocaleString('vi-VN')} ₫ × ${newItems.length}`,
          }
          await db.transactions.put(tx)
        }
      })

      await refresh()
      return newItems
    },
    [categories, refresh],
  )

  const updateItem = useCallback(
    async (id: string, patch: Partial<InventoryItem>) => {
      const existing = await db.items.get(id)
      if (!existing) return
      const merged: InventoryItem = {
        ...existing,
        ...patch,
        updatedAt: new Date().toISOString(),
      }
      merged.status = computeItemStatus(merged)
      await db.items.put(merged)
      await refresh()
    },
    [refresh],
  )

  const deleteItem = useCallback(
    async (id: string) => {
      const now = new Date().toISOString()
      await db.transaction('rw', db.items, db.mails, async () => {
        await db.items.delete(id)
        await unlinkMailsForDeletedItems([id], now)
      })
      await refresh()
    },
    [refresh],
  )

  const bulkDeleteItems = useCallback(
    async (ids: string[]) => {
      if (ids.length === 0) return
      const now = new Date().toISOString()
      await db.transaction('rw', db.items, db.mails, async () => {
        await db.items.bulkDelete(ids)
        await unlinkMailsForDeletedItems(ids, now)
      })
      await refresh()
    },
    [refresh],
  )

  const bulkMarkFaulty = useCallback(
    async (ids: string[], reason: string) => {
      if (ids.length === 0) return
      const now = new Date().toISOString()
      await db.transaction('rw', db.items, async () => {
        for (const id of ids) {
          const item = await db.items.get(id)
          if (!item) continue
          await db.items.put({
            ...item,
            status: 'faulty',
            faultReason: reason.trim() || 'Đánh dấu lỗi hàng loạt',
            updatedAt: now,
          })
        }
      })
      await refresh()
    },
    [refresh],
  )

  const sellItemSlot = useCallback(
    async (itemId: string, input: SellSlotInput) => {
      const item = await db.items.get(itemId)
      if (!item) throw new Error('Không tìm thấy sản phẩm trong kho.')
      if (item.status === 'faulty') throw new Error('Sản phẩm đang bị đánh dấu Bị lỗi / Hỏng.')

      const activeCount = item.assignments.filter((a) => a.status === 'active').length
      if (activeCount >= item.totalSlots) {
        throw new Error('Sản phẩm này đã được bán.')
      }

      const isUnpaid = input.paymentStatus === 'unpaid'
      if (isUnpaid && item.kind === 'key') {
        throw new Error('Key nâng không hỗ trợ check trước — cần thanh toán ngay.')
      }

      const cat = categories.find((c) => c.id === item.categoryId)
      const now = new Date().toISOString()
      const saleDate = input.saleDate || todayDateStr()
      const soldAtIso =
        saleDate === todayDateStr() ? now : new Date(`${saleDate}T12:00:00`).toISOString()
      const txId = isUnpaid ? undefined : createId('tx')
      const assignmentId = createId('asg')
      const soldPrice = Math.max(0, Math.round(input.soldPrice))
      const proportionalCogs = Math.round(item.costPrice / Math.max(1, item.totalSlots))

      const assignment: SlotAssignment = {
        id: assignmentId,
        customerName: input.customerName.trim() || 'Khách lẻ',
        customerContact: input.customerContact?.trim() || undefined,
        soldPrice,
        soldAt: soldAtIso,
        saleDate,
        customerExpiry: input.customerExpiry || undefined,
        note: input.note?.trim() || undefined,
        status: 'active',
        paymentStatus: isUnpaid ? 'unpaid' : 'paid',
        paidAt: isUnpaid ? undefined : soldAtIso,
        transactionId: txId,
      }

      const nextItem: InventoryItem = {
        ...item,
        assignments: [...item.assignments, assignment],
        updatedAt: now,
      }
      nextItem.status = computeItemStatus(nextItem)

      await db.transaction('rw', db.items, db.transactions, async () => {
        await db.items.put(nextItem)
        if (!isUnpaid && txId) {
          const tx: CashTransaction = {
            id: txId,
            type: 'income',
            category: 'sale',
            amount: soldPrice,
            cogs: proportionalCogs,
            date: saleDate,
            timestamp: now,
            title: `Bán ${cat?.name ?? 'Sản phẩm'} — ${getItemPrimaryLabel(item)}`,
            customerName: assignment.customerName,
            note: assignment.customerContact || assignment.note,
            relatedItemId: item.id,
            relatedAssignmentId: assignment.id,
          }
          await db.transactions.put(tx)
        }
      })

      await refresh()

      const template =
        cat?.deliveryTemplate ??
        'Thông tin {{product}}:\nEmail/Key: {{email}}{{keyCode}}\nMật khẩu: {{password}}\nHạn: {{customerExpiry}}'
      const deliveryMessage = renderDeliveryMessage(template, nextItem, cat, assignment)
      return { item: nextItem, assignment, deliveryMessage }
    },
    [categories, refresh],
  )

  const confirmAssignmentPayment = useCallback(
    async (itemId: string, assignmentId: string, customAmount?: number) => {
      const item = await db.items.get(itemId)
      if (!item) throw new Error('Không tìm thấy sản phẩm trong kho.')
      const asg = item.assignments.find((a) => a.id === assignmentId)
      if (!asg || asg.status !== 'active') throw new Error('Không tìm thấy đơn hàng đang hoạt động.')
      if (asg.paymentStatus !== 'unpaid') return null

      const cat = categories.find((c) => c.id === item.categoryId)
      const now = new Date().toISOString()
      const paidDate = todayDateStr()
      const finalAmount =
        customAmount !== undefined ? Math.max(0, Math.round(customAmount)) : asg.soldPrice
      const proportionalCogs = Math.round(item.costPrice / Math.max(1, item.totalSlots))
      const txId = createId('tx')

      const nextAssignments = item.assignments.map((a) =>
        a.id === assignmentId
          ? {
              ...a,
              soldPrice: finalAmount,
              paymentStatus: 'paid' as const,
              paidAt: now,
              transactionId: txId,
            }
          : a,
      )
      const nextItem: InventoryItem = {
        ...item,
        assignments: nextAssignments,
        updatedAt: now,
      }
      nextItem.status = computeItemStatus(nextItem)

      const tx: CashTransaction = {
        id: txId,
        type: 'income',
        category: 'sale',
        amount: finalAmount,
        cogs: proportionalCogs,
        date: paidDate,
        timestamp: now,
        title: `Thu tiền ${cat?.name ?? 'Sản phẩm'} — ${getItemPrimaryLabel(item)}`,
        customerName: asg.customerName,
        note: asg.customerContact || asg.note,
        relatedItemId: item.id,
        relatedAssignmentId: asg.id,
      }

      await db.transaction('rw', db.items, db.transactions, async () => {
        await db.items.put(nextItem)
        await db.transactions.put(tx)
      })

      await refresh()
      return tx
    },
    [categories, refresh],
  )

  const cancelUnpaidAssignment = useCallback(
    async (
      itemId: string,
      assignmentId: string,
      options?: { markFaulty?: boolean; reason?: string },
    ) => {
      const item = await db.items.get(itemId)
      if (!item) throw new Error('Không tìm thấy sản phẩm trong kho.')
      const asg = item.assignments.find((a) => a.id === assignmentId)
      if (!asg || asg.status !== 'active') throw new Error('Không tìm thấy đơn chờ thanh toán.')
      if (asg.paymentStatus !== 'unpaid') {
        throw new Error('Đơn đã thanh toán — hãy xử lý ở mục Bảo hành / Hoàn tiền.')
      }

      const now = new Date().toISOString()
      const reason = options?.reason?.trim()
      const nextAssignments = item.assignments.map((a) =>
        a.id === assignmentId
          ? {
              ...a,
              status: 'cancelled' as const,
              note: reason
                ? reason
                : a.note
                  ? `${a.note} · Khách không lấy (đã thu hồi)`
                  : 'Khách không lấy — thu hồi về kho',
            }
          : a,
      )
      const nextItem: InventoryItem = {
        ...item,
        assignments: nextAssignments,
        status: options?.markFaulty ? 'faulty' : 'available',
        faultReason: options?.markFaulty
          ? reason || 'Acc lỗi khi khách kiểm tra'
          : item.faultReason,
        updatedAt: now,
      }
      if (!options?.markFaulty) {
        nextItem.status = computeItemStatus(nextItem)
      }

      await db.items.put(nextItem)
      await refresh()
    },
    [refresh],
  )

  const updateAssignment = useCallback(
    async (itemId: string, assignmentId: string, patch: Partial<SlotAssignment>) => {
      const item = await db.items.get(itemId)
      if (!item) return
      const nextAssignments = item.assignments.map((a) =>
        a.id === assignmentId ? { ...a, ...patch } : a,
      )
      const nextItem: InventoryItem = {
        ...item,
        assignments: nextAssignments,
        updatedAt: new Date().toISOString(),
      }
      nextItem.status = computeItemStatus(nextItem)
      await db.items.put(nextItem)
      await refresh()
    },
    [refresh],
  )

  const markItemFaulty = useCallback(
    async (itemId: string, faultReason: string) => {
      const item = await db.items.get(itemId)
      if (!item) return
      await db.items.put({
        ...item,
        status: 'faulty',
        faultReason: faultReason.trim() || 'Đánh dấu bị lỗi / hỏng',
        updatedAt: new Date().toISOString(),
      })
      await refresh()
    },
    [refresh],
  )

  const restoreItemFromFaulty = useCallback(
    async (itemId: string) => {
      const item = await db.items.get(itemId)
      if (!item) return
      const temp: InventoryItem = {
        ...item,
        status: 'available',
        faultReason: undefined,
        updatedAt: new Date().toISOString(),
      }
      temp.status = computeItemStatus(temp)
      await db.items.put(temp)
      await refresh()
    },
    [refresh],
  )

  const warrantyReplace = useCallback(
    async (
      sourceItemId: string,
      assignmentId: string | null,
      replacementItemId: string,
      markSourceFaulty: boolean,
      reason: string,
    ) => {
      const [sourceItem, replacementItem] = await Promise.all([
        db.items.get(sourceItemId),
        db.items.get(replacementItemId),
      ])
      if (!sourceItem || !replacementItem) throw new Error('Không tìm thấy sản phẩm nguồn hoặc thay thế.')

      const now = new Date().toISOString()
      const origAsg = assignmentId
        ? sourceItem.assignments.find((a) => a.id === assignmentId)
        : sourceItem.assignments.find((a) => a.status === 'active')

      const wasUnpaid = origAsg?.paymentStatus === 'unpaid'
      const newAsg: SlotAssignment = {
        id: createId('asg'),
        customerName: origAsg?.customerName || 'Khách bảo hành',
        customerContact: origAsg?.customerContact,
        soldPrice: wasUnpaid ? origAsg.soldPrice : 0,
        soldAt: now,
        customerExpiry: origAsg?.customerExpiry,
        note: `Đổi bảo hành từ ${getItemPrimaryLabel(sourceItem)}${reason ? ` (${reason})` : ''}`,
        status: 'active',
        paymentStatus: wasUnpaid ? 'unpaid' : 'paid',
      }

      const nextSourceAssignments = sourceItem.assignments.map((a) =>
        origAsg && a.id === origAsg.id
          ? { ...a, status: 'replaced' as const, replacedByItemId: replacementItem.id }
          : a,
      )
      const nextSource: InventoryItem = {
        ...sourceItem,
        assignments: nextSourceAssignments,
        status: markSourceFaulty ? 'faulty' : sourceItem.status,
        faultReason: markSourceFaulty ? reason.trim() || 'Lỗi - đã đổi bảo hành' : sourceItem.faultReason,
        updatedAt: now,
      }
      if (!markSourceFaulty) {
        nextSource.status = computeItemStatus(nextSource)
      }

      const nextReplacement: InventoryItem = {
        ...replacementItem,
        assignments: [...replacementItem.assignments, newAsg],
        updatedAt: now,
      }
      nextReplacement.status = computeItemStatus(nextReplacement)

      await db.transaction('rw', db.items, async () => {
        await db.items.put(nextSource)
        await db.items.put(nextReplacement)
      })

      await refresh()
      const cat = categories.find((c) => c.id === replacementItem.categoryId)
      const template =
        cat?.deliveryTemplate ??
        'Thông tin bảo hành đổi mới:\nEmail/Key: {{email}}{{keyCode}}\nMật khẩu: {{password}}\nHạn: {{customerExpiry}}'
      const deliveryMessage = renderDeliveryMessage(template, nextReplacement, cat, newAsg)
      return { replacementItem: nextReplacement, assignment: newAsg, deliveryMessage }
    },
    [categories, refresh],
  )

  const warrantyRefund = useCallback(
    async (
      itemId: string,
      assignmentId: string,
      refundAmount: number,
      markFaulty: boolean,
      reason: string,
    ) => {
      const item = await db.items.get(itemId)
      if (!item) throw new Error('Không tìm thấy sản phẩm.')
      const asg = item.assignments.find((a) => a.id === assignmentId)
      if (!asg) throw new Error('Không tìm thấy thông tin khách hàng.')
      if (asg.paymentStatus === 'unpaid') {
        throw new Error('Đơn chưa thanh toán — hãy dùng Thu hồi về kho thay vì Hoàn tiền.')
      }

      const now = new Date().toISOString()
      const nextAssignments = item.assignments.map((a) =>
        a.id === assignmentId ? { ...a, status: 'refunded' as const } : a,
      )
      const nextItem: InventoryItem = {
        ...item,
        assignments: nextAssignments,
        status: markFaulty ? 'faulty' : item.status,
        faultReason: markFaulty ? reason.trim() || 'Lỗi - đã hoàn tiền' : item.faultReason,
        updatedAt: now,
      }
      if (!markFaulty) {
        nextItem.status = computeItemStatus(nextItem)
      }

      const tx: CashTransaction = {
        id: createId('tx'),
        type: 'expense',
        category: 'refund',
        amount: Math.max(0, Math.round(refundAmount)),
        date: todayDateStr(),
        timestamp: now,
        title: `Hoàn tiền cho ${asg.customerName} — ${getItemPrimaryLabel(item)}`,
        customerName: asg.customerName,
        note: reason.trim() || 'Hoàn tiền bảo hành',
        relatedItemId: item.id,
        relatedAssignmentId: asg.id,
      }

      await db.transaction('rw', db.items, db.transactions, async () => {
        await db.items.put(nextItem)
        if (tx.amount > 0) {
          await db.transactions.put(tx)
        }
      })

      await refresh()
    },
    [refresh],
  )

  const addManualTransaction = useCallback(
    async (input: ManualTxInput) => {
      const tx: CashTransaction = {
        id: createId('tx'),
        type: input.type,
        category: input.category,
        amount: Math.max(0, Math.round(input.amount)),
        date: input.date || todayDateStr(),
        timestamp: new Date().toISOString(),
        title: input.title.trim(),
        customerName: input.customerName?.trim() || undefined,
        note: input.note?.trim() || undefined,
      }
      await db.transactions.put(tx)
      await refresh()
      return tx
    },
    [refresh],
  )

  const deleteTransaction = useCallback(
    async (id: string) => {
      await db.transactions.delete(id)
      await refresh()
    },
    [refresh],
  )

  const saveCategory = useCallback(
    async (cat: Omit<ProductCategory, 'id' | 'createdAt'> & { id?: string; createdAt?: string }) => {
      const record: ProductCategory = {
        ...cat,
        id: cat.id || createId('cat'),
        createdAt: cat.createdAt || new Date().toISOString(),
      }
      await db.categories.put(record)
      await refresh()
      return record
    },
    [refresh],
  )

  const deleteCategory = useCallback(
    async (catId: string) => {
      const count = await db.items.where('categoryId').equals(catId).count()
      if (count > 0) {
        throw new Error(`Không thể xóa vì đang có ${count} mục thuộc danh mục này.`)
      }
      await db.categories.delete(catId)
      await refresh()
    },
    [refresh],
  )

  const runBackup = useCallback(async () => {
    const payload = await exportFullBackup()
    await refresh({ markDirty: false })
    return payload
  }, [refresh])

  const exportSnapshot = useCallback(async () => {
    return exportSyncSnapshot()
  }, [])

  const applyCloudSnapshot = useCallback(
    async (payload: BackupPayload) => {
      await restoreFullBackup(payload, 'replace')
      await refresh({ markDirty: false })
    },
    [refresh],
  )

  const importBackup = useCallback(
    async (payload: BackupPayload, mode: 'replace' | 'merge') => {
      await restoreFullBackup(payload, mode)
      await refresh()
    },
    [refresh],
  )

  const addSingleMail = useCallback(
    async (input: NewMailInput, recordExpenseToday: boolean) => {
      const email = input.email.trim()
      if (!email) throw new Error('Vui lòng nhập địa chỉ email.')
      const norm = email.toLowerCase()
      const duplicate = await db.mails.filter((m) => m.email.trim().toLowerCase() === norm).first()
      if (duplicate) throw new Error(`Email ${email} đã tồn tại trong Kho Mail.`)

      const now = new Date().toISOString()
      const importDate = input.importDate || todayDateStr()
      const existingAccount = await db.items
        .filter((it) => it.kind === 'account' && it.email?.trim().toLowerCase() === norm)
        .first()

      const entry: MailEntry = {
        id: createId('mail'),
        email,
        password: input.password?.trim() || undefined,
        recoveryEmail: input.recoveryEmail?.trim() || undefined,
        twoFactor: input.twoFactor?.trim() || undefined,
        provider: input.provider ?? inferMailProvider(email),
        source: input.source?.trim() || undefined,
        costPrice: Math.max(0, Math.round(input.costPrice || 0)),
        importDate,
        status: existingAccount
          ? existingAccount.status === 'faulty'
            ? 'faulty'
            : 'upgraded'
          : 'unused',
        linkedItemId: existingAccount?.id,
        linkedCategoryId: existingAccount?.categoryId,
        upgradedAt: existingAccount ? existingAccount.createdAt : undefined,
        note: input.note?.trim() || undefined,
        createdAt: now,
        updatedAt: now,
      }

      await db.transaction('rw', db.mails, db.transactions, async () => {
        await db.mails.put(entry)
        if (recordExpenseToday && entry.costPrice > 0) {
          await db.transactions.put({
            id: createId('tx'),
            type: 'expense',
            category: 'stock_import',
            amount: entry.costPrice,
            date: importDate,
            timestamp: now,
            title: `Nhập 1 Mail — ${entry.email}`,
            note: entry.source ? `Nguồn: ${entry.source}` : undefined,
          })
        }
      })

      await refresh()
      return entry
    },
    [refresh],
  )

  const bulkImportMails = useCallback(
    async (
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
    ) => {
      if (rows.length === 0) return []
      const baseTime = Date.now()
      const importDate = common.importDate || todayDateStr()
      const allAccounts = await db.items.where('kind').equals('account').toArray()
      const accByEmail = new Map(
        allAccounts
          .filter((a) => a.email)
          .map((a) => [a.email!.trim().toLowerCase(), a]),
      )

      const newMails: MailEntry[] = rows.map((row, idx) => {
        const ts = new Date(baseTime + idx).toISOString()
        const email = row.email.trim()
        const matched = accByEmail.get(email.toLowerCase())
        return {
          id: createId('mail'),
          email,
          password: row.password?.trim() || undefined,
          twoFactor: row.twoFactor?.trim() || undefined,
          recoveryEmail: row.recoveryEmail?.trim() || undefined,
          provider: common.provider ?? inferMailProvider(email),
          source: common.source?.trim() || undefined,
          costPrice: Math.max(0, Math.round(common.costPricePerMail || 0)),
          importDate,
          status: matched
            ? matched.status === 'faulty'
              ? 'faulty'
              : 'upgraded'
            : 'unused',
          linkedItemId: matched?.id,
          linkedCategoryId: matched?.categoryId,
          upgradedAt: matched ? matched.createdAt : undefined,
          note: row.note?.trim() || common.note?.trim() || undefined,
          createdAt: ts,
          updatedAt: ts,
        }
      })

      const totalCost = newMails.reduce((sum, m) => sum + m.costPrice, 0)
      await db.transaction('rw', db.mails, db.transactions, async () => {
        await db.mails.bulkPut(newMails)
        if (recordExpenseToday && totalCost > 0) {
          await db.transactions.put({
            id: createId('tx'),
            type: 'expense',
            category: 'stock_import',
            amount: totalCost,
            date: importDate,
            timestamp: new Date().toISOString(),
            title: `Nhập lô ${newMails.length} Mail${common.source ? ` (${common.source})` : ''}`,
            note: `Đơn giá nhập: ${common.costPricePerMail.toLocaleString('vi-VN')} ₫ × ${newMails.length}`,
          })
        }
      })

      await refresh()
      return newMails
    },
    [refresh],
  )

  const updateMail = useCallback(
    async (id: string, patch: Partial<MailEntry>) => {
      const existing = await db.mails.get(id)
      if (!existing) return
      const now = new Date().toISOString()
      const merged: MailEntry = {
        ...existing,
        ...patch,
        updatedAt: now,
      }
      await db.mails.put(merged)
      await refresh()
    },
    [refresh],
  )

  const deleteMail = useCallback(
    async (id: string) => {
      await db.mails.delete(id)
      await refresh()
    },
    [refresh],
  )

  const bulkDeleteMails = useCallback(
    async (ids: string[]) => {
      if (ids.length === 0) return
      await db.mails.bulkDelete(ids)
      await refresh()
    },
    [refresh],
  )

  const markMailsFaulty = useCallback(
    async (ids: string[], reason: string) => {
      if (ids.length === 0) return
      const now = new Date().toISOString()
      const cleanReason = reason.trim() || 'Mail lỗi / bị khóa'
      await db.transaction('rw', db.mails, db.items, async () => {
        for (const id of ids) {
          const mail = await db.mails.get(id)
          if (!mail) continue
          await db.mails.put({
            ...mail,
            status: 'faulty',
            faultReason: cleanReason,
            updatedAt: now,
          })
          if (mail.linkedItemId) {
            const linked = await db.items.get(mail.linkedItemId)
            if (linked && linked.status === 'available') {
              await db.items.put({
                ...linked,
                status: 'faulty',
                faultReason: cleanReason,
                updatedAt: now,
              })
            }
          }
        }
      })
      await refresh()
    },
    [refresh],
  )

  const restoreMailUnused = useCallback(
    async (id: string) => {
      const mail = await db.mails.get(id)
      if (!mail) return
      await db.mails.put({
        ...mail,
        status: mail.linkedItemId ? 'upgraded' : 'unused',
        faultReason: undefined,
        updatedAt: new Date().toISOString(),
      })
      await refresh()
    },
    [refresh],
  )

  const upgradeMailsToPro = useCallback(
    async (
      mailIds: string[],
      options: {
        categoryId: string
        upgradeCostPerMail: number
        originExpiry?: string
        source?: string
        note?: string
      },
      recordUpgradeExpenseToday: boolean,
    ) => {
      const cat = categories.find((c) => c.id === options.categoryId)
      if (!cat || cat.kind !== 'account') {
        throw new Error('Vui lòng chọn danh mục Tài khoản (Pro/Plus/Ultra) hợp lệ.')
      }
      const upgradeFee = Math.max(0, Math.round(options.upgradeCostPerMail || 0))
      const createdItems: InventoryItem[] = []
      const baseTime = Date.now()

      await db.transaction('rw', db.mails, db.items, db.transactions, async () => {
        const mailsToUpgrade: MailEntry[] = []
        for (const id of mailIds) {
          const mail = await db.mails.get(id)
          if (!mail || mail.status !== 'unused' || mail.linkedItemId) continue
          mailsToUpgrade.push(mail)
        }
        if (mailsToUpgrade.length === 0) {
          throw new Error('Không có mail Chưa sử dụng nào được chọn để lên gói.')
        }

        for (let idx = 0; idx < mailsToUpgrade.length; idx++) {
          const mail = mailsToUpgrade[idx]
          const ts = new Date(baseTime + idx).toISOString()
          const itemId = createId('acc')
          const newItem: InventoryItem = {
            id: itemId,
            categoryId: cat.id,
            kind: 'account',
            email: mail.email,
            password: mail.password,
            twoFactor: mail.twoFactor,
            recoveryEmail: mail.recoveryEmail,
            totalSlots: Math.max(1, cat.defaultSlots || 1),
            assignments: [],
            source: options.source?.trim() || mail.source,
            costPrice: mail.costPrice + upgradeFee,
            importDate: todayDateStr(),
            originExpiry: options.originExpiry || undefined,
            status: 'available',
            note: options.note?.trim() || mail.note,
            createdAt: ts,
            updatedAt: ts,
          }
          createdItems.push(newItem)
          await db.items.put(newItem)
          await db.mails.put({
            ...mail,
            status: 'upgraded',
            linkedItemId: itemId,
            linkedCategoryId: cat.id,
            upgradeCost: upgradeFee,
            upgradedAt: ts,
            updatedAt: ts,
          })
        }

        const totalUpgradeExpense = upgradeFee * mailsToUpgrade.length
        if (recordUpgradeExpenseToday && totalUpgradeExpense > 0) {
          await db.transactions.put({
            id: createId('tx'),
            type: 'expense',
            category: 'stock_import',
            amount: totalUpgradeExpense,
            date: todayDateStr(),
            timestamp: new Date().toISOString(),
            title:
              mailsToUpgrade.length === 1
                ? `Nâng ${cat.name} — ${mailsToUpgrade[0].email}`
                : `Nâng ${mailsToUpgrade.length} mail lên ${cat.name}`,
            note: `Phí nâng thêm: ${upgradeFee.toLocaleString('vi-VN')} ₫/mail (đã tách vốn mail gốc)`,
          })
        }
      })

      await refresh()
      return createdItems
    },
    [categories, refresh],
  )

  const sellDirectMail = useCallback(
    async (mailId: string, input: SellDirectMailInput) => {
      const mail = await db.mails.get(mailId)
      if (!mail) throw new Error('Không tìm thấy mail trong kho.')
      if (mail.status !== 'unused' || mail.linkedItemId) {
        throw new Error('Mail này đã lên gói hoặc đã bán.')
      }

      const now = new Date().toISOString()
      const saleDate = input.saleDate || todayDateStr()
      const soldAtIso =
        saleDate === todayDateStr() ? now : new Date(`${saleDate}T12:00:00`).toISOString()
      const soldPrice = Math.max(0, Math.round(input.soldPrice))
      const isUnpaid = input.paymentStatus === 'unpaid'
      const txId = isUnpaid ? undefined : createId('tx')

      const updatedMail: MailEntry = {
        ...mail,
        status: 'sold',
        directCustomerName: input.customerName.trim() || 'Khách lẻ',
        directCustomerContact: input.customerContact?.trim() || undefined,
        directSoldPrice: soldPrice,
        directSoldAt: soldAtIso,
        directSaleDate: saleDate,
        directPaymentStatus: isUnpaid ? 'unpaid' : 'paid',
        directTransactionId: txId,
        note: input.note?.trim() || mail.note,
        updatedAt: now,
      }

      await db.transaction('rw', db.mails, db.transactions, async () => {
        await db.mails.put(updatedMail)
        if (!isUnpaid && txId) {
          await db.transactions.put({
            id: txId,
            type: 'income',
            category: 'sale',
            amount: soldPrice,
            cogs: mail.costPrice,
            date: saleDate,
            timestamp: now,
            title: `Bán mail lẻ — ${mail.email}`,
            customerName: updatedMail.directCustomerName,
            note: updatedMail.directCustomerContact || input.note?.trim() || undefined,
          })
        }
      })

      await refresh()
      return updatedMail
    },
    [refresh],
  )

  const confirmDirectMailPayment = useCallback(
    async (mailId: string) => {
      const mail = await db.mails.get(mailId)
      if (!mail || mail.status !== 'sold' || mail.directPaymentStatus !== 'unpaid') return null

      const now = new Date().toISOString()
      const txId = createId('tx')
      const soldPrice = mail.directSoldPrice ?? 0

      await db.transaction('rw', db.mails, db.transactions, async () => {
        await db.mails.put({
          ...mail,
          directPaymentStatus: 'paid',
          directTransactionId: txId,
          updatedAt: now,
        })
        await db.transactions.put({
          id: txId,
          type: 'income',
          category: 'sale',
          amount: soldPrice,
          cogs: mail.costPrice,
          date: todayDateStr(),
          timestamp: now,
          title: `Thu tiền mail lẻ — ${mail.email}`,
          customerName: mail.directCustomerName,
          note: mail.directCustomerContact,
        })
      })

      await refresh()
      return txId
    },
    [refresh],
  )

  const cancelUnpaidDirectMail = useCallback(
    async (mailId: string) => {
      const mail = await db.mails.get(mailId)
      if (!mail || mail.status !== 'sold' || mail.directPaymentStatus !== 'unpaid') return
      await db.mails.put({
        ...mail,
        status: 'unused',
        directCustomerName: undefined,
        directCustomerContact: undefined,
        directSoldPrice: undefined,
        directSoldAt: undefined,
        directPaymentStatus: undefined,
        directTransactionId: undefined,
        updatedAt: new Date().toISOString(),
      })
      await refresh()
    },
    [refresh],
  )

  const syncEmailsFromInventory = useCallback(async () => {
    const [existingMails, allAccounts] = await Promise.all([
      db.mails.toArray(),
      db.items.where('kind').equals('account').toArray(),
    ])
    const mailByEmail = new Map(
      existingMails.map((m) => [m.email.trim().toLowerCase(), m]),
    )
    const now = new Date().toISOString()
    const toWrite: MailEntry[] = []

    for (const acc of allAccounts) {
      if (!acc.email) continue
      const norm = acc.email.trim().toLowerCase()
      const curMail = mailByEmail.get(norm)
      if (!curMail) {
        toWrite.push({
          id: createId('mail'),
          email: acc.email.trim(),
          password: acc.password,
          recoveryEmail: acc.recoveryEmail,
          twoFactor: acc.twoFactor,
          provider: inferMailProvider(acc.email),
          source: acc.source,
          costPrice: acc.costPrice,
          status: acc.status === 'faulty' ? 'faulty' : 'upgraded',
          linkedItemId: acc.id,
          linkedCategoryId: acc.categoryId,
          upgradedAt: acc.createdAt,
          note: acc.note,
          createdAt: acc.createdAt,
          updatedAt: now,
        })
      } else if (!curMail.linkedItemId) {
        toWrite.push({
          ...curMail,
          status: acc.status === 'faulty' ? 'faulty' : 'upgraded',
          linkedItemId: acc.id,
          linkedCategoryId: acc.categoryId,
          upgradedAt: curMail.upgradedAt ?? acc.createdAt,
          updatedAt: now,
        })
      }
    }

    if (toWrite.length > 0) {
      await db.mails.bulkPut(toWrite)
      await refresh()
    }
    return toWrite.length
  }, [refresh])

  const resetClean = useCallback(async () => {
    await clearAllAndStartFresh()
    await refresh()
  }, [refresh])

  const resetDemo = useCallback(async () => {
    await loadDemoData()
    await refresh()
  }, [refresh])

  return {
    loading,
    categories,
    items,
    transactions,
    mails,
    settings,
    localMutationSeq,
    refresh,
    updateSettings,
    addSingleItem,
    bulkImportItems,
    updateItem,
    deleteItem,
    bulkDeleteItems,
    bulkMarkFaulty,
    sellItemSlot,
    confirmAssignmentPayment,
    cancelUnpaidAssignment,
    updateAssignment,
    markItemFaulty,
    restoreItemFromFaulty,
    warrantyReplace,
    warrantyRefund,
    addManualTransaction,
    deleteTransaction,
    saveCategory,
    deleteCategory,
    addSingleMail,
    bulkImportMails,
    updateMail,
    deleteMail,
    bulkDeleteMails,
    markMailsFaulty,
    restoreMailUnused,
    upgradeMailsToPro,
    sellDirectMail,
    confirmDirectMailPayment,
    cancelUnpaidDirectMail,
    syncEmailsFromInventory,
    runBackup,
    exportSnapshot,
    applyCloudSnapshot,
    importBackup,
    resetClean,
    resetDemo,
  }
}

export type SellerStore = ReturnType<typeof useSellerStore>
