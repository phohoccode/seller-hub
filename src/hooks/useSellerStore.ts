import { useCallback, useEffect, useLayoutEffect, useState } from 'react'
import {
  DEFAULT_SETTINGS,
  clearAllAndStartFresh,
  db,
  ensureInitialized,
  exportFullBackup,
  loadDemoData,
  restoreFullBackup,
} from '@/db/database'
import type {
  AppSettings,
  BackupPayload,
  CashTransaction,
  InventoryItem,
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
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS)

  const refresh = useCallback(async () => {
    const [cats, allItems, allTxs, st] = await Promise.all([
      db.categories.toArray(),
      db.items.orderBy('createdAt').reverse().toArray(),
      db.transactions.orderBy('timestamp').reverse().toArray(),
      db.settings.get('main'),
    ])
    setCategories(cats)
    setItems(allItems)
    setTransactions(allTxs)
    if (st) {
      applyHtmlTheme(st.theme)
      setSettings(st)
    }
  }, [])

  useEffect(() => {
    let active = true
    ;(async () => {
      try {
        await ensureInitialized()
        if (active) {
          await refresh()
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
    },
    [],
  )

  const addSingleItem = useCallback(
    async (input: NewItemInput, recordExpenseToday: boolean) => {
      const cat = categories.find((c) => c.id === input.categoryId)
      if (!cat) throw new Error('Không tìm thấy danh mục sản phẩm.')
      const now = new Date().toISOString()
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
        originExpiry: input.originExpiry || undefined,
        status: 'available',
        note: input.note?.trim() || undefined,
        createdAt: now,
        updatedAt: now,
      }

      await db.transaction('rw', db.items, db.transactions, async () => {
        await db.items.put(item)
        if (recordExpenseToday && item.costPrice > 0) {
          const tx: CashTransaction = {
            id: createId('tx'),
            type: 'expense',
            category: 'stock_import',
            amount: item.costPrice,
            date: todayDateStr(),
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
          originExpiry: common.originExpiry || undefined,
          status: 'available',
          note: row.note?.trim() || common.note?.trim() || undefined,
          createdAt: ts,
          updatedAt: ts,
        }
      })

      const totalCost = newItems.reduce((sum, it) => sum + it.costPrice, 0)

      await db.transaction('rw', db.items, db.transactions, async () => {
        await db.items.bulkPut(newItems)
        if (recordExpenseToday && totalCost > 0) {
          const tx: CashTransaction = {
            id: createId('tx'),
            type: 'expense',
            category: 'stock_import',
            amount: totalCost,
            date: todayDateStr(),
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
      await db.items.delete(id)
      await refresh()
    },
    [refresh],
  )

  const bulkDeleteItems = useCallback(
    async (ids: string[]) => {
      if (ids.length === 0) return
      await db.items.bulkDelete(ids)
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
      if (item.status === 'faulty') throw new Error('Sản phẩm đang bị đánh dấu Lỗi/Die.')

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
      const txId = isUnpaid ? undefined : createId('tx')
      const assignmentId = createId('asg')
      const soldPrice = Math.max(0, Math.round(input.soldPrice))
      const proportionalCogs = Math.round(item.costPrice / Math.max(1, item.totalSlots))

      const assignment: SlotAssignment = {
        id: assignmentId,
        customerName: input.customerName.trim() || 'Khách lẻ',
        customerContact: input.customerContact?.trim() || undefined,
        soldPrice,
        soldAt: now,
        customerExpiry: input.customerExpiry || undefined,
        note: input.note?.trim() || undefined,
        status: 'active',
        paymentStatus: isUnpaid ? 'unpaid' : 'paid',
        paidAt: isUnpaid ? undefined : now,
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
        faultReason: faultReason.trim() || 'Đánh dấu lỗi / die',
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
    await refresh()
    return payload
  }, [refresh])

  const importBackup = useCallback(
    async (payload: BackupPayload, mode: 'replace' | 'merge') => {
      await restoreFullBackup(payload, mode)
      await refresh()
    },
    [refresh],
  )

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
    settings,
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
    runBackup,
    importBackup,
    resetClean,
    resetDemo,
  }
}

export type SellerStore = ReturnType<typeof useSellerStore>
