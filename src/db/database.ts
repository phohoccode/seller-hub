import Dexie, { type Table } from 'dexie'
import type {
  AppSettings,
  BackupPayload,
  CashTransaction,
  InventoryItem,
  ProductCategory,
} from '@/types/seller'
import { addDaysToDate, todayDateStr } from '@/utils/format'

class SellerHubDB extends Dexie {
  categories!: Table<ProductCategory, string>
  items!: Table<InventoryItem, string>
  transactions!: Table<CashTransaction, string>
  settings!: Table<AppSettings, string>

  constructor() {
    super('SellerHubLocalDB')
    this.version(1).stores({
      categories: 'id, kind, name',
      items: 'id, categoryId, kind, status, originExpiry, createdAt',
      transactions: 'id, type, category, date, timestamp',
      settings: 'id',
    })
  }
}

export const db = new SellerHubDB()

export const DEFAULT_SETTINGS: AppSettings = {
  id: 'main',
  theme: 'dark',
  wallpaper: 'aurora',
  privacyMode: false,
  expiryWarningDays: 5,
  shopName: 'SellerHub',
  isDemoSeeded: true,
}

export function buildDefaultCategories(): ProductCategory[] {
  const now = new Date().toISOString()
  return [
    {
      id: 'cat_chatgpt_private',
      name: 'ChatGPT Plus (Acc 1-1)',
      kind: 'account',
      defaultSlots: 1,
      defaultCost: 140000,
      defaultPrice: 220000,
      defaultWarrantyDays: 30,
      lowStockThreshold: 3,
      color: 'emerald',
      deliveryTemplate:
        '✅ Thông tin {{product}} của {{customerName}}:\n• Email: {{email}}\n• Mật khẩu: {{password}}\n• 2FA: {{twoFactor}}\n• Bảo hành đến: {{customerExpiry}}\n⚠️ Vui lòng không đổi thông tin bảo mật để được bảo hành trọn gói.',
      createdAt: now,
    },
    {
      id: 'cat_gemini_pro_acc',
      name: 'Gemini Pro (Acc 1-1)',
      kind: 'account',
      defaultSlots: 1,
      defaultCost: 110000,
      defaultPrice: 199000,
      defaultWarrantyDays: 365,
      lowStockThreshold: 3,
      color: 'sky',
      deliveryTemplate:
        '✅ Thông tin {{product}} của {{customerName}}:\n• Email: {{email}}\n• Mật khẩu: {{password}}\n• 2FA: {{twoFactor}}\n• Bảo hành đến: {{customerExpiry}}\n⚠️ Không đổi thông tin bảo mật để được bảo hành trọn gói.',
      createdAt: now,
    },
    {
      id: 'cat_gemini_ultra_acc',
      name: 'Gemini Ultra (Acc 1-1)',
      kind: 'account',
      defaultSlots: 1,
      defaultCost: 220000,
      defaultPrice: 390000,
      defaultWarrantyDays: 30,
      lowStockThreshold: 3,
      color: 'amber',
      deliveryTemplate:
        '✅ Thông tin {{product}} của {{customerName}}:\n• Email: {{email}}\n• Mật khẩu: {{password}}\n• 2FA: {{twoFactor}}\n• Bảo hành đến: {{customerExpiry}}\n⚠️ Không đổi thông tin bảo mật để được bảo hành trọn gói.',
      createdAt: now,
    },
    {
      id: 'cat_gemini_key',
      name: 'Key nâng Gemini',
      kind: 'key',
      defaultSlots: 1,
      defaultCost: 110000,
      defaultPrice: 199000,
      defaultWarrantyDays: 365,
      lowStockThreshold: 5,
      color: 'violet',
      deliveryTemplate:
        '✨ Key nâng {{product}} của {{customerName}}:\n• Mã Key: {{keyCode}}\n• Gói: {{planLabel}}\n• Bảo hành đến: {{customerExpiry}}\n👉 Nhắn lại cho shop ngay sau khi kích hoạt thành công nhé!',
      createdAt: now,
    },
  ]
}

export function buildDemoSeedData(): {
  categories: ProductCategory[]
  items: InventoryItem[]
  transactions: CashTransaction[]
} {
  const today = todayDateStr()
  const yesterday = addDaysToDate(today, -1)
  const twoDaysAgo = addDaysToDate(today, -2)
  const nowIso = new Date().toISOString()
  const categories = buildDefaultCategories()

  const items: InventoryItem[] = [
    {
      id: 'item_gpt_01',
      categoryId: 'cat_chatgpt_private',
      kind: 'account',
      email: 'plus.vip01@gptmail.pro',
      password: 'Gpt#9921!Alpha',
      twoFactor: 'JBSWY3DPEHPK3PXP',
      recoveryEmail: 'rec01@backup.vn',
      totalSlots: 1,
      assignments: [],
      source: 'Kho Tổng SG',
      costPrice: 140000,
      originExpiry: addDaysToDate(today, 28),
      status: 'available',
      note: 'Acc sạch mới tạo, chưa login thiết bị lạ',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'item_gpt_02',
      categoryId: 'cat_chatgpt_private',
      kind: 'account',
      email: 'plus.vip02@gptmail.pro',
      password: 'Gpt#4482!Bravo',
      twoFactor: 'KRSXG5CTMVRXEZLU',
      recoveryEmail: 'rec02@backup.vn',
      totalSlots: 1,
      assignments: [],
      source: 'Kho Tổng SG',
      costPrice: 140000,
      originExpiry: addDaysToDate(today, 3),
      status: 'available',
      note: 'Ưu tiên xả trước vì sắp tới hạn gốc',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'item_gpt_03',
      categoryId: 'cat_chatgpt_private',
      kind: 'account',
      email: 'plus.sold03@gptmail.pro',
      password: 'Gpt#7730!Delta',
      twoFactor: 'MFRGGZDFMZTWQ2LK',
      totalSlots: 1,
      assignments: [
        {
          id: 'asg_01',
          customerName: 'Nguyễn Minh Quân',
          customerContact: 'Zalo 0912345678',
          soldPrice: 220000,
          soldAt: nowIso,
          customerExpiry: addDaysToDate(today, 30),
          status: 'active',
          transactionId: 'tx_sale_01',
        },
      ],
      source: 'Kho Tổng SG',
      costPrice: 140000,
      originExpiry: addDaysToDate(today, 31),
      status: 'sold',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'item_gpt_04',
      categoryId: 'cat_chatgpt_private',
      kind: 'account',
      email: 'plus.check04@gptmail.pro',
      password: 'Gpt#8159!Check',
      twoFactor: 'NB2HI4DTHIXS653P',
      totalSlots: 1,
      assignments: [
        {
          id: 'asg_check_04',
          customerName: 'Hoàng Minh Anh',
          customerContact: 'Zalo 0908112233',
          soldPrice: 220000,
          soldAt: nowIso,
          customerExpiry: addDaysToDate(today, 30),
          note: 'Khách đang login kiểm tra acc trước khi CK',
          status: 'active',
          paymentStatus: 'unpaid',
        },
      ],
      source: 'Kho Tổng SG',
      costPrice: 140000,
      originExpiry: addDaysToDate(today, 30),
      status: 'sold',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'item_gem_pro_01',
      categoryId: 'cat_gemini_pro_acc',
      kind: 'account',
      email: 'gemini.pro01@workspace.ai',
      password: 'GemPro@2026!A',
      twoFactor: 'NBSWY3DPEB3W64TM',
      recoveryEmail: 'rec.gem01@backup.vn',
      totalSlots: 1,
      assignments: [],
      source: 'Kho Tổng SG',
      costPrice: 110000,
      originExpiry: addDaysToDate(today, 60),
      status: 'available',
      note: 'Tài khoản Gemini Pro 1-1 sẵn sàng',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'item_gem_pro_02',
      categoryId: 'cat_gemini_pro_acc',
      kind: 'account',
      email: 'gemini.pro02@workspace.ai',
      password: 'GemPro@2026!B',
      twoFactor: 'KRSXG5CTMVRXEZLU',
      totalSlots: 1,
      assignments: [
        {
          id: 'asg_gem_pro_1',
          customerName: 'Lê Hoàng Nam',
          customerContact: 'Zalo 0987654321',
          soldPrice: 199000,
          soldAt: new Date(Date.now() - 86400000).toISOString(),
          customerExpiry: addDaysToDate(today, 2),
          status: 'active',
          transactionId: 'tx_sale_prev_1',
        },
      ],
      source: 'Kho Tổng SG',
      costPrice: 110000,
      originExpiry: addDaysToDate(today, 40),
      status: 'sold',
      note: 'Khách sắp tới hạn gia hạn',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'item_gem_ultra_01',
      categoryId: 'cat_gemini_ultra_acc',
      kind: 'account',
      email: 'gemini.ultra01@workspace.ai',
      password: 'GemUltra@2026!X',
      twoFactor: 'MFRGGZDFMZTWQ2LK',
      totalSlots: 1,
      assignments: [],
      source: 'Kho Ultra VIP',
      costPrice: 220000,
      originExpiry: addDaysToDate(today, 25),
      status: 'available',
      note: 'Tài khoản Gemini Ultra 1-1 mới nhập',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'item_gem_01',
      categoryId: 'cat_gemini_key',
      kind: 'key',
      keyCode: 'GEMPRO-2026-X9K4-M8P2',
      planLabel: 'Gemini Pro 12 tháng',
      totalSlots: 1,
      assignments: [],
      source: 'NCC Key VN',
      costPrice: 110000,
      originExpiry: addDaysToDate(today, 45),
      status: 'available',
      note: 'Key sạch nạp thẳng mail chính chủ',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'item_gem_02',
      categoryId: 'cat_gemini_key',
      kind: 'key',
      keyCode: 'GEMPRO-2026-Q7W1-Z3N9',
      planLabel: 'Gemini Pro 12 tháng',
      totalSlots: 1,
      assignments: [],
      source: 'NCC Key VN',
      costPrice: 110000,
      originExpiry: addDaysToDate(today, 4),
      status: 'available',
      note: 'Hạn redeem sắp hết, cần bán sớm',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'item_gem_03',
      categoryId: 'cat_gemini_key',
      kind: 'key',
      keyCode: 'GEMPRO-2026-L4V8-R2T5',
      planLabel: 'Gemini Pro 12 tháng',
      totalSlots: 1,
      assignments: [
        {
          id: 'asg_gem_1',
          customerName: 'Đỗ Khánh Linh',
          customerContact: 'Zalo 0934567890',
          soldPrice: 199000,
          soldAt: nowIso,
          customerExpiry: addDaysToDate(today, 365),
          status: 'active',
          transactionId: 'tx_sale_03',
        },
      ],
      source: 'NCC Key VN',
      costPrice: 110000,
      originExpiry: addDaysToDate(today, 60),
      status: 'sold',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'item_gem_04',
      categoryId: 'cat_gemini_key',
      kind: 'key',
      keyCode: 'GEMPRO-2026-ERR0-BAD9',
      planLabel: 'Gemini Pro 12 tháng',
      totalSlots: 1,
      assignments: [],
      source: 'NCC Key VN',
      costPrice: 110000,
      originExpiry: addDaysToDate(today, 20),
      status: 'faulty',
      faultReason: 'Key báo đã redeem, đang chờ NCC đổi',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ]

  const transactions: CashTransaction[] = [
    {
      id: 'tx_sale_01',
      type: 'income',
      category: 'sale',
      amount: 220000,
      cogs: 140000,
      date: today,
      timestamp: nowIso,
      title: 'Bán ChatGPT Plus (Acc 1-1) — plus.sold03@gptmail.pro',
      customerName: 'Nguyễn Minh Quân',
      relatedItemId: 'item_gpt_03',
      relatedAssignmentId: 'asg_01',
    },
    {
      id: 'tx_sale_02',
      type: 'income',
      category: 'sale',
      amount: 390000,
      cogs: 220000,
      date: today,
      timestamp: nowIso,
      title: 'Bán Gemini Ultra (Acc 1-1) — ultra.vip@workspace.ai',
      customerName: 'Trần Thảo Vy',
    },
    {
      id: 'tx_sale_03',
      type: 'income',
      category: 'sale',
      amount: 199000,
      cogs: 110000,
      date: today,
      timestamp: nowIso,
      title: 'Bán Key nâng Gemini Pro — GEMPRO-2026-L4V8-R2T5',
      customerName: 'Đỗ Khánh Linh',
      relatedItemId: 'item_gem_03',
      relatedAssignmentId: 'asg_gem_1',
    },
    {
      id: 'tx_imp_01',
      type: 'expense',
      category: 'stock_import',
      amount: 220000,
      date: today,
      timestamp: nowIso,
      title: 'Nhập 2 Key nâng Gemini Pro (NCC Key VN)',
      note: 'Thanh toán chuyển khoản lô sáng nay',
    },
    {
      id: 'tx_ads_01',
      type: 'expense',
      category: 'ads',
      amount: 85000,
      date: today,
      timestamp: nowIso,
      title: 'Chạy bài seeding nhóm AI',
      note: 'Chi phí marketing trong ngày',
    },
    {
      id: 'tx_sale_prev_1',
      type: 'income',
      category: 'sale',
      amount: 199000,
      cogs: 110000,
      date: yesterday,
      timestamp: new Date(Date.now() - 86400000).toISOString(),
      title: 'Bán Gemini Pro (Acc 1-1) — gemini.pro02@workspace.ai',
      customerName: 'Lê Hoàng Nam',
      relatedItemId: 'item_gem_pro_02',
      relatedAssignmentId: 'asg_gem_pro_1',
    },
    {
      id: 'tx_sale_prev_2',
      type: 'income',
      category: 'sale',
      amount: 220000,
      cogs: 140000,
      date: twoDaysAgo,
      timestamp: new Date(Date.now() - 2 * 86400000).toISOString(),
      title: 'Bán ChatGPT Plus (Acc 1-1) — plus.vip09@gptmail.pro',
      customerName: 'Phạm Gia Huy',
    },
  ]

  return { categories, items, transactions }
}

export async function ensureInitialized(): Promise<AppSettings> {
  const existingSettings = await db.settings.get('main')
  if (existingSettings) {
    const hasOldSlotCat = Boolean(await db.categories.get('cat_chatgpt_slot'))
    const hasGeminiProAcc = Boolean(await db.categories.get('cat_gemini_pro_acc'))
    const hasGeminiUltraAcc = Boolean(await db.categories.get('cat_gemini_ultra_acc'))

    if (existingSettings.isDemoSeeded && hasOldSlotCat) {
      const seed = buildDemoSeedData()
      await db.transaction('rw', db.categories, db.items, db.transactions, async () => {
        await db.categories.clear()
        await db.items.clear()
        await db.transactions.clear()
        await db.categories.bulkPut(seed.categories)
        await db.items.bulkPut(seed.items)
        await db.transactions.bulkPut(seed.transactions)
      })
    } else if (hasOldSlotCat || !hasGeminiProAcc || !hasGeminiUltraAcc) {
      const defaults = buildDefaultCategories()
      const proCat = defaults.find((c) => c.id === 'cat_gemini_pro_acc')!
      const ultraCat = defaults.find((c) => c.id === 'cat_gemini_ultra_acc')!
      await db.transaction('rw', db.categories, db.items, async () => {
        if (hasOldSlotCat) {
          const slotItemsCount = await db.items.where('categoryId').equals('cat_chatgpt_slot').count()
          if (slotItemsCount === 0) {
            await db.categories.delete('cat_chatgpt_slot')
          }
        }
        if (!hasGeminiProAcc) await db.categories.put(proCat)
        if (!hasGeminiUltraAcc) await db.categories.put(ultraCat)
        const oldGemKey = await db.categories.get('cat_gemini_key')
        if (oldGemKey && oldGemKey.name === 'Key nâng Gemini Pro') {
          await db.categories.put({ ...oldGemKey, name: 'Key nâng Gemini' })
        }
      })
    }
    return existingSettings
  }

  const seed = buildDemoSeedData()
  await db.transaction('rw', db.categories, db.items, db.transactions, db.settings, async () => {
    await db.categories.bulkPut(seed.categories)
    await db.items.bulkPut(seed.items)
    await db.transactions.bulkPut(seed.transactions)
    await db.settings.put(DEFAULT_SETTINGS)
  })
  return DEFAULT_SETTINGS
}

export async function clearAllAndStartFresh(): Promise<void> {
  const defaultCats = buildDefaultCategories()
  const currentSettings = (await db.settings.get('main')) ?? DEFAULT_SETTINGS
  await db.transaction('rw', db.categories, db.items, db.transactions, db.settings, async () => {
    await db.items.clear()
    await db.transactions.clear()
    await db.categories.clear()
    await db.categories.bulkPut(defaultCats)
    await db.settings.put({ ...currentSettings, isDemoSeeded: false })
  })
}

export async function loadDemoData(): Promise<void> {
  const seed = buildDemoSeedData()
  const currentSettings = (await db.settings.get('main')) ?? DEFAULT_SETTINGS
  await db.transaction('rw', db.categories, db.items, db.transactions, db.settings, async () => {
    await db.categories.clear()
    await db.items.clear()
    await db.transactions.clear()
    await db.categories.bulkPut(seed.categories)
    await db.items.bulkPut(seed.items)
    await db.transactions.bulkPut(seed.transactions)
    await db.settings.put({ ...currentSettings, isDemoSeeded: true })
  })
}

export async function exportFullBackup(): Promise<BackupPayload> {
  const [categories, items, transactions, settings] = await Promise.all([
    db.categories.toArray(),
    db.items.toArray(),
    db.transactions.toArray(),
    db.settings.get('main'),
  ])
  const now = new Date().toISOString()
  const nextSettings: AppSettings = { ...(settings ?? DEFAULT_SETTINGS), lastBackupAt: now }
  await db.settings.put(nextSettings)
  return {
    version: 1,
    exportedAt: now,
    app: 'SellerHub',
    categories,
    items,
    transactions,
    settings: nextSettings,
  }
}

export async function restoreFullBackup(payload: BackupPayload, mode: 'replace' | 'merge'): Promise<void> {
  await db.transaction('rw', db.categories, db.items, db.transactions, db.settings, async () => {
    if (mode === 'replace') {
      await db.categories.clear()
      await db.items.clear()
      await db.transactions.clear()
    }
    if (payload.categories.length) await db.categories.bulkPut(payload.categories)
    if (payload.items.length) await db.items.bulkPut(payload.items)
    if (payload.transactions.length) await db.transactions.bulkPut(payload.transactions)
    if (payload.settings) {
      await db.settings.put({ ...DEFAULT_SETTINGS, ...payload.settings, id: 'main', isDemoSeeded: false })
    }
  })
}
