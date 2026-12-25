export type ProductKind = 'account' | 'key' | 'service'

export type AccentColor = 'emerald' | 'sky' | 'violet' | 'amber' | 'rose' | 'cyan'

export type AccountFieldType = 'text' | 'secret' | '2fa' | 'url' | 'multiline'

export type AccountImportDelimiter = 'auto' | '|' | ':' | ';' | '\t' | ','

export type AccountFormatPresetId =
  | 'mail_2fa'
  | 'username_pass'
  | 'share_profile'
  | 'token_cookie'
  | 'link_redeem'
  | 'key_license'
  | 'service_add_slot'
  | 'custom'

export interface AccountFieldDef {
  id: string
  key: string
  label: string
  type: AccountFieldType
  required?: boolean
  isPrimary?: boolean
  placeholder?: string
}

export interface ProductCategory {
  id: string
  name: string
  kind: ProductKind
  defaultSlots: number
  defaultCost: number
  defaultPrice: number
  defaultWarrantyDays: number
  lowStockThreshold: number
  color: AccentColor
  deliveryTemplate: string
  formatPreset?: AccountFormatPresetId
  fields?: AccountFieldDef[]
  importDelimiter?: AccountImportDelimiter
  createdAt: string
}

export type AssignmentStatus = 'active' | 'expired' | 'replaced' | 'refunded' | 'cancelled'

export type PaymentStatus = 'paid' | 'unpaid'

export interface SlotAssignment {
  id: string
  customerName: string
  customerContact?: string
  soldPrice: number
  soldAt: string // ISO datetime
  saleDate?: string // Local YYYY-MM-DD (export / sale date)
  customerExpiry?: string // YYYY-MM-DD
  note?: string
  status: AssignmentStatus
  paymentStatus?: PaymentStatus
  paidAt?: string // ISO datetime when payment was confirmed
  replacedByItemId?: string
  transactionId?: string
}

export type ItemStatus = 'available' | 'partial' | 'sold' | 'faulty'

export interface InventoryItem {
  id: string
  categoryId: string
  kind: ProductKind
  // Account fields
  email?: string
  password?: string
  twoFactor?: string
  recoveryEmail?: string
  // Key fields
  keyCode?: string
  planLabel?: string
  // Custom & extended account format fields (username, pin, profile, region, token, link, ...)
  customFields?: Record<string, string>
  // Inventory & slot fields
  totalSlots: number
  assignments: SlotAssignment[]
  source?: string
  costPrice: number
  importDate?: string // Local YYYY-MM-DD
  originExpiry?: string // YYYY-MM-DD
  status: ItemStatus
  faultReason?: string
  note?: string
  createdAt: string
  updatedAt: string
}

export type TransactionType = 'income' | 'expense'

export type TransactionCategory =
  | 'sale'
  | 'stock_import'
  | 'refund'
  | 'ads'
  | 'tool_fee'
  | 'service'
  | 'other'

export interface CashTransaction {
  id: string
  type: TransactionType
  category: TransactionCategory
  amount: number // Always positive VND
  cogs?: number // Proportional cost of goods sold for 'sale'
  date: string // Local YYYY-MM-DD
  timestamp: string // ISO datetime
  title: string
  note?: string
  relatedItemId?: string
  relatedAssignmentId?: string
  customerName?: string
}

export type WallpaperId = 'aurora' | 'tahoe' | 'nebula' | 'sunset' | 'obsidian'

export interface AppSettings {
  id: 'main'
  theme: 'dark' | 'light'
  wallpaper: WallpaperId
  privacyMode: boolean
  expiryWarningDays: number
  lastBackupAt?: string
  shopName: string
  isDemoSeeded?: boolean
}

export type MailStatus = 'unused' | 'upgraded' | 'sold' | 'faulty'

export type MailProvider = 'gmail' | 'outlook' | 'edu' | 'domain' | 'other'

export interface MailEntry {
  id: string
  email: string
  password?: string
  recoveryEmail?: string
  twoFactor?: string
  provider: MailProvider
  source?: string
  costPrice: number
  importDate?: string // Local YYYY-MM-DD
  status: MailStatus
  faultReason?: string
  // Two-way link when promoted into an InventoryItem (Gemini Pro / ChatGPT Plus / Ultra)
  linkedItemId?: string
  linkedCategoryId?: string
  upgradeCost?: number
  upgradedAt?: string
  // Direct sale fields when sold as raw mail without upgrading
  directCustomerName?: string
  directCustomerContact?: string
  directSoldPrice?: number
  directSoldAt?: string
  directSaleDate?: string // Local YYYY-MM-DD
  directPaymentStatus?: PaymentStatus
  directTransactionId?: string
  note?: string
  createdAt: string
  updatedAt: string
}

export type ServiceOrderStatus = 'pending_slot' | 'completed' | 'cancelled' | 'refunded'

export interface ServiceOrder {
  id: string
  categoryId: string
  customerEmail: string
  customFields?: Record<string, string>
  customerName: string
  customerContact?: string
  supplierName?: string
  thirdPartyCost: number
  soldPrice: number
  saleDate: string // Local YYYY-MM-DD
  soldAt: string // ISO datetime
  customerExpiry?: string // YYYY-MM-DD
  note?: string
  status: ServiceOrderStatus
  paymentStatus: PaymentStatus
  paidAt?: string
  completedAt?: string
  saleTransactionId?: string
  costTransactionId?: string
  refundTransactionId?: string
  createdAt: string
  updatedAt: string
}

export interface BackupPayload {
  version: 1 | 2 | 3
  exportedAt: string
  app: 'SellerHub'
  categories: ProductCategory[]
  items: InventoryItem[]
  transactions: CashTransaction[]
  mails?: MailEntry[]
  serviceOrders?: ServiceOrder[]
  settings: AppSettings
}

export type ActiveTab = 'dashboard' | 'inventory' | 'mails' | 'sales' | 'finance' | 'settings'
