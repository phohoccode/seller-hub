import {
  Check,
  CheckCircle2,
  Cloud,
  CloudOff,
  Copy,
  Download,
  Edit3,
  Eye,
  EyeOff,
  FileSpreadsheet,
  KeyRound,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Smartphone,
  Sparkles,
  Trash2,
  Unlink,
  Upload,
} from 'lucide-react'
import { useRef, useState } from 'react'
import {
  AppActionMenuTrigger,
  AppButton,
  AppButtonGroup,
  AppButtonGroupItem,
  AppButtonGroupSeparator,
  AppConfirmAlert,
  AppDialog,
  AppDialogBody,
  AppDialogClose,
  AppDialogContent,
  AppDialogDescription,
  AppDialogFooter,
  AppDialogHeader,
  AppDialogTitle,
  AppInput,
  AppMenu,
  AppMenuContent,
  AppMenuGroup,
  AppMenuGroupLabel,
  AppMenuItem,
  AppMenuItemIcon,
  AppMenuSeparator,
  AppSelect,
  AppSlider,
  AppSwitch,
  toast,
} from '@/components/ui'
import type { CloudSyncController } from '@/hooks/useCloudSync'
import type {
  AppSettings,
  BackupPayload,
  CashTransaction,
  InventoryItem,
  MailEntry,
  ProductCategory,
  ProductKind,
} from '@/types/seller'
import {
  downloadBackupJSON,
  exportInventoryCSV,
  exportMailsCSV,
  exportTransactionsCSV,
  validateBackupPayload,
} from '@/utils/export'
import { formatDateTimeVN, formatVND } from '@/utils/format'

const KIND_OPTIONS = [
  { value: 'account', label: 'Tài khoản (Email / Pass / 2FA)' },
  { value: 'key', label: 'Key nâng cấp (Mã Key)' },
]

const IMPORT_MODE_OPTIONS = [
  { value: 'replace', label: 'Ghi đè toàn bộ dữ liệu cũ' },
  { value: 'merge', label: 'Gộp thêm vào dữ liệu hiện có' },
]

const EMPTY_CATEGORY: Omit<ProductCategory, 'id' | 'createdAt'> = {
  name: '',
  kind: 'account',
  defaultSlots: 1,
  defaultCost: 100000,
  defaultPrice: 180000,
  defaultWarrantyDays: 30,
  lowStockThreshold: 3,
  color: 'sky',
  deliveryTemplate:
    '✅ Thông tin {{product}} của {{customerName}}:\n• Email/Key: {{email}}{{keyCode}}\n• Mật khẩu: {{password}}\n• 2FA: {{twoFactor}}\n• Bảo hành đến: {{customerExpiry}}',
}

export function SettingsView({
  categories,
  items,
  transactions,
  mails,
  settings,
  onUpdateSettings,
  onSaveCategory,
  onDeleteCategory,
  onRunBackup,
  onImportBackup,
  onResetClean,
  onResetDemo,
  pwa,
  cloudSync,
}: {
  categories: ProductCategory[]
  items: InventoryItem[]
  transactions: CashTransaction[]
  mails: MailEntry[]
  settings: AppSettings
  onUpdateSettings: (patch: Partial<AppSettings>) => Promise<void>
  onSaveCategory: (
    cat: Omit<ProductCategory, 'id' | 'createdAt'> & { id?: string; createdAt?: string },
  ) => Promise<unknown>
  onDeleteCategory: (catId: string) => Promise<void>
  onRunBackup: () => Promise<BackupPayload>
  onImportBackup: (payload: BackupPayload, mode: 'replace' | 'merge') => Promise<void>
  onResetClean: () => Promise<void>
  onResetDemo: () => Promise<void>
  pwa: {
    canInstall: boolean
    isInstalled: boolean
    isIosSafari: boolean
    promptInstall: () => Promise<boolean>
  }
  cloudSync: CloudSyncController
}) {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [importMode, setImportMode] = useState<'replace' | 'merge'>('replace')
  const [editingCatId, setEditingCatId] = useState<string | null>(null)
  const [catForm, setCatForm] = useState<
    Omit<ProductCategory, 'id' | 'createdAt'> & { id?: string; createdAt?: string }
  >(EMPTY_CATEGORY)
  const [showCatEditor, setShowCatEditor] = useState(false)
  const [shopNameDraft, setShopNameDraft] = useState(settings.shopName)
  const [deleteCatTarget, setDeleteCatTarget] = useState<ProductCategory | null>(null)
  const [confirmDemoOpen, setConfirmDemoOpen] = useState(false)
  const [confirmCleanOpen, setConfirmCleanOpen] = useState(false)
  const [syncKeyDraft, setSyncKeyDraft] = useState('')
  const [showSyncKey, setShowSyncKey] = useState(false)
  const [copiedSyncKey, setCopiedSyncKey] = useState(false)
  const [confirmDeleteCloudOpen, setConfirmDeleteCloudOpen] = useState(false)

  const handleCopySyncKey = async () => {
    if (!cloudSync.syncKey) return
    try {
      await navigator.clipboard.writeText(cloudSync.syncKey)
      setCopiedSyncKey(true)
      toast.success('Đã copy Mã đồng bộ — dán lên thiết bị khác để nối kho.')
      window.setTimeout(() => setCopiedSyncKey(false), 1800)
    } catch {
      toast.error('Không thể truy cập clipboard.')
    }
  }

  const openNewCat = () => {
    setEditingCatId(null)
    setCatForm(EMPTY_CATEGORY)
    setShowCatEditor(true)
  }

  const openEditCat = (cat: ProductCategory) => {
    setEditingCatId(cat.id)
    setCatForm({ ...cat })
    setShowCatEditor(true)
  }

  const handleSaveCat = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!catForm.name.trim()) {
      toast.error('Vui lòng nhập tên sản phẩm.')
      return
    }
    await onSaveCategory(catForm)
    toast.success(editingCatId ? 'Đã cập nhật danh mục.' : 'Đã thêm sản phẩm mới.')
    setShowCatEditor(false)
  }

  const requestDeleteCat = (cat: ProductCategory) => {
    const count = items.filter((i) => i.categoryId === cat.id).length
    if (count > 0) {
      toast.error(`Không thể xóa vì đang có ${count} mục thuộc danh mục "${cat.name}".`)
      return
    }
    setDeleteCatTarget(cat)
  }

  const handleDeleteCat = async (cat: ProductCategory) => {
    try {
      await onDeleteCategory(cat.id)
      toast.success(`Đã xóa danh mục "${cat.name}".`)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Không thể xóa danh mục này.')
    }
  }

  const handleBackupDownload = async () => {
    const payload = await onRunBackup()
    downloadBackupJSON(payload)
    toast.success('Đã tải xuống file sao lưu JSON.')
  }

  const handleFileImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    try {
      const text = await file.text()
      const parsed = validateBackupPayload(JSON.parse(text))
      await onImportBackup(parsed, importMode)
      toast.success(
        importMode === 'replace'
          ? `Đã khôi phục ${parsed.items.length} mục kho & ${parsed.transactions.length} giao dịch.`
          : 'Đã gộp dữ liệu từ bản sao lưu JSON.',
      )
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'File JSON không hợp lệ.')
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-neutral-900 sm:text-[28px] dark:text-white">
          Cài đặt
        </h1>
        <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
          Quản lý danh mục sản phẩm, mẫu tin nhắn giao khách, hiển thị và sao lưu cục bộ.
        </p>
      </div>

      {/* Section 1: Product Categories & Delivery Templates */}
      <section className="grid grid-cols-1 gap-5 border-t border-black/[0.08] pt-6 lg:grid-cols-[260px_minmax(0,1fr)] lg:gap-10 dark:border-white/[0.08]">
        <div className="flex flex-col items-start gap-3">
          <div>
            <h2 className="text-[15px] font-semibold text-neutral-900 dark:text-white">
              Danh mục sản phẩm ({categories.length})
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-neutral-500 dark:text-neutral-400">
              Cấu hình giá nhập/bán mặc định, hạn bảo hành và mẫu tin 1-click Copy cho từng loại sản phẩm.
            </p>
          </div>
          <AppButton
            size="md"
            variant="primary"
            onClick={openNewCat}
            icon={<Plus />}
            iconPosition="start"
          >
            Thêm sản phẩm
          </AppButton>
        </div>

        <div className="divide-y divide-black/[0.07] border-y border-black/[0.07] dark:divide-white/[0.08] dark:border-white/[0.08]">
          {categories.map((cat) => {
            const count = items.filter((i) => i.categoryId === cat.id).length
            return (
              <div
                key={cat.id}
                className="flex flex-col gap-2.5 py-3.5 transition-colors sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-neutral-900 dark:text-white">
                      {cat.name}
                    </span>
                    <span className="inline-flex items-center rounded-full bg-black/[0.05] px-2 py-0.5 text-[11px] font-medium text-neutral-600 dark:bg-white/[0.08] dark:text-neutral-300">
                      {cat.kind === 'key' ? 'Key' : 'Tài khoản'}
                    </span>
                  </div>
                  <div className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
                    Nhập <span className="font-mono text-neutral-700 dark:text-neutral-300">{formatVND(cat.defaultCost)}</span> · Bán{' '}
                    <span className="font-mono text-neutral-700 dark:text-neutral-300">{formatVND(cat.defaultPrice)}</span> · BH{' '}
                    {cat.defaultWarrantyDays} ngày · {count} mục trong kho
                  </div>
                </div>
                <div className="shrink-0">
                  <AppButtonGroup aria-label={cat.name}>
                    <AppButtonGroupItem onClick={() => openEditCat(cat)} className="gap-1.5 px-3.5">
                      <Edit3 />
                      <span>Sửa & Mẫu</span>
                    </AppButtonGroupItem>
                    <AppButtonGroupSeparator />
                    <AppButtonGroupItem
                      onClick={() => requestDeleteCat(cat)}
                      aria-label={`Xóa ${cat.name}`}
                      className="text-rose-500"
                    >
                      <Trash2 />
                    </AppButtonGroupItem>
                  </AppButtonGroup>
                </div>
              </div>
            )
          })}
        </div>
      </section>

      {/* Section 2: Appearance, Privacy & Expiry Alerts */}
      <section className="grid grid-cols-1 gap-5 border-t border-black/[0.08] pt-6 lg:grid-cols-[260px_minmax(0,1fr)] lg:gap-10 dark:border-white/[0.08]">
        <div>
          <h2 className="text-[15px] font-semibold text-neutral-900 dark:text-white">
            Hiển thị & Riêng tư
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-neutral-500 dark:text-neutral-400">
            Tùy chỉnh giao diện sáng/tối, làm mờ số liệu khi chia sẻ màn hình, ngưỡng báo hết hạn và ứng dụng PWA.
          </p>
        </div>

        <div className="divide-y divide-black/[0.07] border-y border-black/[0.07] dark:divide-white/[0.08] dark:border-white/[0.08]">
          <AppSwitch
            flat
            checked={settings.theme === 'dark'}
            onChange={(isDark) => onUpdateSettings({ theme: isDark ? 'dark' : 'light' })}
            label="Giao diện Tối (Dark Mode)"
            description="Tắt để dùng nền sáng trắng ngà chuẩn Apple (#F5F5F7)"
          />

          <AppSwitch
            flat
            checked={settings.privacyMode}
            onChange={(privacyMode) => onUpdateSettings({ privacyMode })}
            label="Chế độ riêng tư (Privacy Blur)"
            description="Làm mờ doanh thu, giá vốn, email và mật khẩu; di chuột hoặc nhấn giữ để xem tạm"
          />

          <div className="flex flex-col gap-2.5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="text-sm font-medium text-neutral-900 dark:text-white">
                Tên cửa hàng hiển thị
              </div>
              <p className="mt-0.5 text-xs text-neutral-500 dark:text-neutral-400">
                Hiển thị trên thanh bên và tiêu đề ứng dụng
              </p>
            </div>
            <div className="flex w-full items-center gap-2 sm:w-auto">
              <AppInput
                surface="page"
                value={shopNameDraft}
                onValueChange={setShopNameDraft}
                placeholder="SellerHub"
                clearLabel="Xóa"
                className="w-full sm:w-52"
              />
              <AppButton
                size="md"
                variant="primary"
                onClick={async () => {
                  await onUpdateSettings({ shopName: shopNameDraft.trim() || 'SellerHub' })
                  toast.success('Đã lưu tên cửa hàng.')
                }}
              >
                Lưu
              </AppButton>
            </div>
          </div>

          <div className="py-4">
            <AppSlider
              min={1}
              max={30}
              step={1}
              value={settings.expiryWarningDays}
              onChange={(days) => onUpdateSettings({ expiryWarningDays: days })}
              label="Báo sắp hết hạn trước"
              unit=" ngày"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 py-4">
            <div className="flex items-start gap-2.5">
              <Smartphone className="mt-0.5 size-4 shrink-0 text-[#007aff]" />
              <div>
                <div className="text-sm font-medium text-neutral-900 dark:text-white">
                  Ứng dụng PWA & Hoạt động Offline
                </div>
                <p className="mt-0.5 text-xs text-neutral-500 dark:text-neutral-400">
                  {pwa.isInstalled
                    ? 'Đang chạy ở chế độ ứng dụng độc lập (PWA) và lưu toàn bộ dữ liệu offline.'
                    : pwa.isIosSafari
                      ? 'Trên iPhone/iPad: bấm Chia sẻ (Share) → Thêm vào Màn hình chính (Add to Home Screen).'
                      : 'Hỗ trợ cài đặt trực tiếp thành ứng dụng trên điện thoại/máy tính và chạy không cần Internet.'}
                </p>
              </div>
            </div>
            {pwa.isInstalled ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/12 px-3 py-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                <CheckCircle2 className="size-3.5" />
                Đã cài đặt PWA
              </span>
            ) : pwa.canInstall ? (
              <AppButton
                size="md"
                variant="primary"
                onClick={async () => {
                  const accepted = await pwa.promptInstall()
                  if (accepted) toast.success('Đã cài SellerHub thành công!')
                }}
                icon={<Download />}
                iconPosition="start"
              >
                Cài đặt ứng dụng
              </AppButton>
            ) : null}
          </div>
        </div>
      </section>

      {/* Section 3: Cloud Sync (End-to-End Encrypted Cloudflare KV) */}
      <section className="grid grid-cols-1 gap-5 border-t border-black/[0.08] pt-6 lg:grid-cols-[260px_minmax(0,1fr)] lg:gap-10 dark:border-white/[0.08]">
        <div>
          <h2 className="text-[15px] font-semibold text-neutral-900 dark:text-white">
            Đồng bộ Cloud (E2E)
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-neutral-500 dark:text-neutral-400">
            Tự động đồng bộ Máy tính ↔ Điện thoại qua Cloudflare KV. Toàn bộ dữ liệu được mã hóa AES-256-GCM ngay trên trình duyệt bằng Mã đồng bộ riêng của bạn.
          </p>
        </div>

        <div className="divide-y divide-black/[0.07] border-y border-black/[0.07] dark:divide-white/[0.08] dark:border-white/[0.08]">
          {!cloudSync.configured ? (
            <div className="flex flex-col gap-3 py-4">
              <div>
                <div className="text-sm font-medium text-neutral-900 dark:text-white">
                  Kết nối hoặc tạo Mã đồng bộ mới
                </div>
                <p className="mt-0.5 text-xs text-neutral-500 dark:text-neutral-400">
                  Máy đầu tiên: bấm <b>Tạo mã</b> rồi <b>Kích hoạt</b>. Sang điện thoại hoặc máy khác: dán đúng mã đó và bấm <b>Kích hoạt</b> để tự tải toàn bộ kho về.
                </p>
              </div>
              <form
                onSubmit={async (e) => {
                  e.preventDefault()
                  const ok = await cloudSync.connectSyncKey(syncKeyDraft)
                  if (ok) setSyncKeyDraft('')
                }}
                className="flex flex-col gap-2.5 sm:flex-row sm:items-center"
              >
                <AppInput
                  surface="page"
                  value={syncKeyDraft}
                  onValueChange={setSyncKeyDraft}
                  placeholder="Nhập mã đồng bộ (tối thiểu 8 ký tự)..."
                  clearLabel="Xóa"
                  start={<KeyRound />}
                  className="w-full font-mono sm:flex-1"
                />
                <div className="flex shrink-0 items-center gap-2">
                  <AppButton
                    size="md"
                    type="button"
                    onClick={() => setSyncKeyDraft(cloudSync.generateNewKey())}
                    icon={<Sparkles />}
                    iconPosition="start"
                  >
                    Tạo mã
                  </AppButton>
                  <AppButton
                    size="md"
                    type="submit"
                    variant="primary"
                    disabled={cloudSync.status === 'syncing' || syncKeyDraft.trim().length < 8}
                    icon={<Cloud />}
                    iconPosition="start"
                  >
                    {cloudSync.status === 'syncing' ? 'Đang kết nối...' : 'Kích hoạt'}
                  </AppButton>
                </div>
              </form>
              {cloudSync.errorMessage && (
                <p className="text-xs font-medium text-rose-600 dark:text-rose-400">
                  {cloudSync.errorMessage}
                </p>
              )}
            </div>
          ) : (
            <>
              {cloudSync.status === 'conflict' && cloudSync.conflict && (
                <div className="flex flex-col gap-3 bg-amber-500/[0.06] px-3 py-3.5 text-xs sm:flex-row sm:items-center sm:justify-between">
                  <div className="text-amber-800 dark:text-amber-300">
                    <div className="font-semibold">
                      Phát hiện lệch phiên bản (Cloud đang ở v{cloudSync.conflict.serverRevision})
                    </div>
                    <p className="mt-0.5 opacity-85">
                      Thiết bị <b>{cloudSync.conflict.serverDeviceLabel}</b> vừa cập nhật lúc{' '}
                      {formatDateTimeVN(cloudSync.conflict.serverUpdatedAt)}. Chọn bản bạn muốn giữ:
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    <AppButton
                      size="sm"
                      variant="primary"
                      onClick={() => void cloudSync.resolveConflict('pull')}
                    >
                      Tải bản Cloud về
                    </AppButton>
                    <AppButton
                      size="sm"
                      onClick={() => void cloudSync.resolveConflict('push')}
                    >
                      Ghi đè bản máy này lên Cloud
                    </AppButton>
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 py-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-medium text-neutral-900 dark:text-white">
                      Trạng thái đồng bộ
                    </span>
                    <span
                      className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                        cloudSync.status === 'synced'
                          ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                          : cloudSync.status === 'syncing'
                            ? 'bg-[#007aff]/12 text-[#007aff]'
                            : cloudSync.status === 'conflict'
                              ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                              : cloudSync.status === 'error'
                                ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                                : 'bg-black/[0.06] text-neutral-600 dark:bg-white/[0.1] dark:text-neutral-300'
                      }`}
                    >
                      {cloudSync.status === 'synced'
                        ? `Đã đồng bộ (v${cloudSync.revision})`
                        : cloudSync.status === 'syncing'
                          ? 'Đang đồng bộ...'
                          : cloudSync.status === 'conflict'
                            ? 'Cần xử lý xung đột'
                            : cloudSync.status === 'offline'
                              ? 'Ngoại tuyến'
                              : cloudSync.status === 'error'
                                ? 'Lỗi kết nối'
                                : `Sẵn sàng (v${cloudSync.revision})`}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
                    {cloudSync.lastSyncedAt
                      ? `Lần cuối: ${formatDateTimeVN(cloudSync.lastSyncedAt)}${cloudSync.lastRemoteDevice ? ` · ${cloudSync.lastRemoteDevice}` : ''}`
                      : 'Chưa có lần đồng bộ nào'}
                  </p>
                  {cloudSync.status === 'error' && cloudSync.errorMessage && (
                    <p className="mt-1 text-xs font-medium text-rose-600 dark:text-rose-400">
                      {cloudSync.errorMessage}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <AppButton
                    size="md"
                    variant="primary"
                    disabled={cloudSync.status === 'syncing'}
                    onClick={() => void cloudSync.syncNow()}
                    icon={
                      <RefreshCw
                        className={cloudSync.status === 'syncing' ? 'animate-spin' : ''}
                      />
                    }
                    iconPosition="start"
                  >
                    Đồng bộ ngay
                  </AppButton>

                  <AppMenu>
                    <AppActionMenuTrigger label="Tùy chọn" />
                    <AppMenuContent align="end">
                      <AppMenuItem onSelect={() => void handleCopySyncKey()}>
                        <AppMenuItemIcon>
                          <Copy />
                        </AppMenuItemIcon>
                        <span>Copy Mã đồng bộ</span>
                      </AppMenuItem>
                      <AppMenuItem onSelect={() => cloudSync.disconnectSync()}>
                        <AppMenuItemIcon>
                          <Unlink />
                        </AppMenuItemIcon>
                        <span>Ngắt đồng bộ trên máy này</span>
                      </AppMenuItem>
                      <AppMenuSeparator />
                      <AppMenuItem
                        destructive
                        onSelect={() => setConfirmDeleteCloudOpen(true)}
                      >
                        <AppMenuItemIcon>
                          <CloudOff />
                        </AppMenuItemIcon>
                        <span>Xóa bản lưu trên Cloud</span>
                      </AppMenuItem>
                    </AppMenuContent>
                  </AppMenu>
                </div>
              </div>

              <div className="flex flex-col gap-2 py-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <div className="text-sm font-medium text-neutral-900 dark:text-white">
                    Mã đồng bộ của bạn
                  </div>
                  <p className="mt-0.5 text-xs text-neutral-500 dark:text-neutral-400">
                    Lưu lại mã này để đăng nhập trên điện thoại hoặc máy tính khác
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <code className="rounded-full bg-black/[0.05] px-3 py-1.5 font-mono text-xs font-semibold text-neutral-900 dark:bg-white/[0.08] dark:text-white">
                    {showSyncKey
                      ? cloudSync.syncKey
                      : `${cloudSync.syncKey.slice(0, 5)}••••••••${cloudSync.syncKey.slice(-3)}`}
                  </code>
                  <button
                    type="button"
                    onClick={() => setShowSyncKey((v) => !v)}
                    aria-label={showSyncKey ? 'Ẩn mã đồng bộ' : 'Hiện mã đồng bộ'}
                    className="inline-flex size-8 cursor-pointer items-center justify-center rounded-full text-neutral-500 transition hover:bg-black/[0.06] hover:text-neutral-900 dark:text-neutral-400 dark:hover:bg-white/[0.1] dark:hover:text-white"
                  >
                    {showSyncKey ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleCopySyncKey()}
                    aria-label="Copy mã đồng bộ"
                    className="inline-flex size-8 cursor-pointer items-center justify-center rounded-full text-neutral-500 transition hover:bg-black/[0.06] hover:text-neutral-900 dark:text-neutral-400 dark:hover:bg-white/[0.1] dark:hover:text-white"
                  >
                    {copiedSyncKey ? (
                      <Check className="size-4 text-emerald-500" />
                    ) : (
                      <Copy className="size-4" />
                    )}
                  </button>
                </div>
              </div>

              <AppSwitch
                flat
                checked={cloudSync.autoSync}
                onChange={(enabled) => cloudSync.setAutoSync(enabled)}
                label="Tự động đồng bộ 2 chiều"
                description="Tự đẩy thay đổi sau 2.5 giây (khi có mạng) và tự kiểm tra bản mới mỗi khi mở app, quay lại tab hoặc mỗi 60 giây"
              />
            </>
          )}
        </div>
      </section>

      {/* Section 4: Local Backup & Data Management */}
      <section className="grid grid-cols-1 gap-5 border-t border-black/[0.08] pt-6 pb-4 lg:grid-cols-[260px_minmax(0,1fr)] lg:gap-10 dark:border-white/[0.08]">
        <div>
          <h2 className="text-[15px] font-semibold text-neutral-900 dark:text-white">
            Sao lưu & Dữ liệu
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-neutral-500 dark:text-neutral-400">
            Dữ liệu lưu cục bộ trên trình duyệt (IndexedDB). Xuất bản sao lưu JSON định kỳ hoặc tải báo cáo CSV.
          </p>
        </div>

        <div className="divide-y divide-black/[0.07] border-y border-black/[0.07] dark:divide-white/[0.08] dark:border-white/[0.08]">
          <div className="flex flex-wrap items-center justify-between gap-2 py-4 text-xs text-neutral-500 dark:text-neutral-400">
            <span>
              Đang lưu:{' '}
              <b className="text-neutral-900 dark:text-white">{categories.length}</b> danh mục ·{' '}
              <b className="text-neutral-900 dark:text-white">{items.length}</b> mục kho ·{' '}
              <b className="text-neutral-900 dark:text-white">{mails.length}</b> mail ·{' '}
              <b className="text-neutral-900 dark:text-white">{transactions.length}</b> phiếu thu/chi
            </span>
            <span>
              Sao lưu gần nhất:{' '}
              <b className="text-neutral-900 dark:text-white">
                {settings.lastBackupAt ? formatDateTimeVN(settings.lastBackupAt) : 'Chưa sao lưu'}
              </b>
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 py-4">
            <div>
              <div className="text-sm font-medium text-neutral-900 dark:text-white">
                Sao lưu & Xuất báo cáo
              </div>
              <p className="mt-0.5 text-xs text-neutral-500 dark:text-neutral-400">
                Tải file JSON toàn bộ dữ liệu hoặc xuất CSV / khôi phục / đặt lại kho
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <AppButton
                size="md"
                variant="primary"
                onClick={handleBackupDownload}
                icon={<Download />}
                iconPosition="start"
              >
                Sao lưu JSON
              </AppButton>

              <AppMenu>
                <AppActionMenuTrigger label="Thao tác" />
                <AppMenuContent align="end">
                  <AppMenuGroup>
                    <AppMenuGroupLabel>Khôi phục</AppMenuGroupLabel>
                    <AppMenuItem onSelect={() => fileInputRef.current?.click()}>
                      <AppMenuItemIcon>
                        <Upload />
                      </AppMenuItemIcon>
                      <span>Khôi phục từ file JSON</span>
                    </AppMenuItem>
                  </AppMenuGroup>
                  <AppMenuSeparator />
                  <AppMenuGroup>
                    <AppMenuGroupLabel>Xuất Excel CSV</AppMenuGroupLabel>
                    <AppMenuItem
                      onSelect={() => {
                        exportInventoryCSV(items, categories)
                        toast.success('Đã xuất CSV Kho hàng.')
                      }}
                    >
                      <AppMenuItemIcon>
                        <FileSpreadsheet />
                      </AppMenuItemIcon>
                      <span>Xuất CSV Kho hàng</span>
                    </AppMenuItem>
                    <AppMenuItem
                      onSelect={() => {
                        exportMailsCSV(mails, items, categories)
                        toast.success('Đã xuất CSV Kho Mail.')
                      }}
                    >
                      <AppMenuItemIcon>
                        <FileSpreadsheet />
                      </AppMenuItemIcon>
                      <span>Xuất CSV Kho Mail</span>
                    </AppMenuItem>
                    <AppMenuItem
                      onSelect={() => {
                        exportTransactionsCSV(transactions)
                        toast.success('Đã xuất CSV Sổ Thu/Chi.')
                      }}
                    >
                      <AppMenuItemIcon>
                        <FileSpreadsheet />
                      </AppMenuItemIcon>
                      <span>Xuất CSV Sổ Thu/Chi</span>
                    </AppMenuItem>
                  </AppMenuGroup>
                  <AppMenuSeparator />
                  <AppMenuGroup>
                    <AppMenuGroupLabel>Quản lý dữ liệu</AppMenuGroupLabel>
                    <AppMenuItem onSelect={() => setConfirmDemoOpen(true)}>
                      <AppMenuItemIcon>
                        <RotateCcw />
                      </AppMenuItemIcon>
                      <span>Nạp lại dữ liệu mẫu</span>
                    </AppMenuItem>
                    <AppMenuItem
                      destructive
                      onSelect={() => setConfirmCleanOpen(true)}
                    >
                      <AppMenuItemIcon>
                        <Trash2 />
                      </AppMenuItemIcon>
                      <span>Xóa sạch dữ liệu</span>
                    </AppMenuItem>
                  </AppMenuGroup>
                </AppMenuContent>
              </AppMenu>

              <input
                ref={fileInputRef}
                type="file"
                accept="application/json,.json"
                onChange={handleFileImport}
                className="hidden"
              />
            </div>
          </div>

          <div className="flex flex-col gap-2.5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="text-sm font-medium text-neutral-900 dark:text-white">
                Chế độ khi khôi phục JSON
              </div>
              <p className="mt-0.5 text-xs text-neutral-500 dark:text-neutral-400">
                Chọn ghi đè toàn bộ hoặc gộp thêm khi nhập file sao lưu
              </p>
            </div>
            <div className="w-full sm:w-64">
              <AppSelect
                surface="page"
                options={IMPORT_MODE_OPTIONS}
                value={importMode}
                onValueChange={(v) => v && setImportMode(v as 'replace' | 'merge')}
              />
            </div>
          </div>
        </div>
      </section>

      {/* Responsive Dialog: Add / Edit Product Category & Delivery Template */}
      <AppDialog
        open={showCatEditor}
        onOpenChange={setShowCatEditor}
        snapPoints={[0.78, 0.94]}
        defaultSnapPoint={0.78}
      >
        <AppDialogContent className="md:max-w-xl">
          <AppDialogHeader>
            <AppDialogTitle>
              {editingCatId ? `Chỉnh sửa: ${catForm.name}` : 'Tạo sản phẩm mới'}
            </AppDialogTitle>
            <AppDialogDescription>
              Cấu hình đơn giá mặc định, thời hạn bảo hành và mẫu tin nhắn 1-click Copy giao khách.
            </AppDialogDescription>
          </AppDialogHeader>

          <form onSubmit={handleSaveCat} className="flex min-h-0 flex-1 flex-col">
            <AppDialogBody className="space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="flex flex-col gap-1.5">
                  <span className="text-xs font-medium opacity-70">Tên sản phẩm *</span>
                  <AppInput
                    required
                    value={catForm.name}
                    onValueChange={(v) => setCatForm((p) => ({ ...p, name: v }))}
                    placeholder="VD: Claude Pro (Acc 1-1)"
                    clearLabel="Xóa"
                    className="w-full"
                  />
                </div>
                <AppSelect
                  label="Loại sản phẩm"
                  options={KIND_OPTIONS}
                  value={catForm.kind}
                  onValueChange={(v) => v && setCatForm((p) => ({ ...p, kind: v as ProductKind }))}
                />
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="flex flex-col gap-1.5">
                  <span className="text-xs font-medium opacity-70">Giá nhập (VNĐ)</span>
                  <AppInput
                    type="number"
                    min={0}
                    step={1000}
                    clearable={false}
                    value={String(catForm.defaultCost)}
                    onValueChange={(v) =>
                      setCatForm((p) => ({ ...p, defaultCost: Math.max(0, Number(v) || 0) }))
                    }
                    className="w-full"
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <span className="text-xs font-medium opacity-70">Giá bán (VNĐ)</span>
                  <AppInput
                    type="number"
                    min={0}
                    step={1000}
                    clearable={false}
                    value={String(catForm.defaultPrice)}
                    onValueChange={(v) =>
                      setCatForm((p) => ({ ...p, defaultPrice: Math.max(0, Number(v) || 0) }))
                    }
                    className="w-full"
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <span className="text-xs font-medium opacity-70">Bảo hành (ngày)</span>
                  <AppInput
                    type="number"
                    min={1}
                    clearable={false}
                    value={String(catForm.defaultWarrantyDays)}
                    onValueChange={(v) =>
                      setCatForm((p) => ({
                        ...p,
                        defaultWarrantyDays: Math.max(1, Number(v) || 30),
                      }))
                    }
                    className="w-full"
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <span className="text-xs font-medium opacity-70">Báo sắp hết ≤</span>
                  <AppInput
                    type="number"
                    min={0}
                    clearable={false}
                    value={String(catForm.lowStockThreshold)}
                    onValueChange={(v) =>
                      setCatForm((p) => ({
                        ...p,
                        lowStockThreshold: Math.max(0, Number(v) || 0),
                      }))
                    }
                    className="w-full"
                  />
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                <span className="text-xs font-medium opacity-70">
                  Mẫu tin giao khách (Biến: <code>{'{{product}}'}</code>, <code>{'{{email}}'}</code>,{' '}
                  <code>{'{{password}}'}</code>, <code>{'{{twoFactor}}'}</code>, <code>{'{{keyCode}}'}</code>,{' '}
                  <code>{'{{customerName}}'}</code>, <code>{'{{customerExpiry}}'}</code>)
                </span>
                <textarea
                  rows={5}
                  value={catForm.deliveryTemplate}
                  onChange={(e) => setCatForm((p) => ({ ...p, deliveryTemplate: e.target.value }))}
                  className="w-full rounded-2xl border border-black/10 bg-black/[0.03] p-3 font-mono text-base outline-none focus:border-[#007aff] md:text-xs dark:border-white/12 dark:bg-white/[0.04]"
                />
              </div>
            </AppDialogBody>

            <AppDialogFooter>
              <AppDialogClose variant="quiet">Hủy</AppDialogClose>
              <AppButton
                size="md"
                type="submit"
                variant="primary"
                icon={<Save />}
                iconPosition="start"
                className="px-5"
              >
                Lưu danh mục
              </AppButton>
            </AppDialogFooter>
          </form>
        </AppDialogContent>
      </AppDialog>

      <AppConfirmAlert
        open={Boolean(deleteCatTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteCatTarget(null)
        }}
        title="Xóa danh mục sản phẩm?"
        description={
          deleteCatTarget ? (
            <>
              Bạn chắc chắn muốn xóa danh mục{' '}
              <b className="text-neutral-900 dark:text-white">{deleteCatTarget.name}</b> cùng mẫu tin nhắn giao khách của danh mục này? Hành động này không thể hoàn tác.
            </>
          ) : null
        }
        confirmLabel="Xóa danh mục"
        onConfirm={async () => {
          if (!deleteCatTarget) return
          await handleDeleteCat(deleteCatTarget)
          setDeleteCatTarget(null)
        }}
      />

      <AppConfirmAlert
        open={confirmDemoOpen}
        onOpenChange={setConfirmDemoOpen}
        title="Nạp lại dữ liệu mẫu?"
        description="Toàn bộ Kho hàng, Kho Mail, đơn hàng và lịch sử Thu/Chi hiện tại sẽ bị ghi đè bằng bộ dữ liệu mẫu mặc định. Hãy sao lưu JSON trước nếu bạn cần giữ lại dữ liệu hiện có."
        confirmLabel="Nạp dữ liệu mẫu"
        onConfirm={async () => {
          await onResetDemo()
          toast.success('Đã nạp lại dữ liệu mẫu.')
        }}
      />

      <AppConfirmAlert
        open={confirmDeleteCloudOpen}
        onOpenChange={setConfirmDeleteCloudOpen}
        title="Xóa bản đồng bộ trên Cloudflare?"
        description="Bản sao mã hóa trên Cloudflare KV sẽ bị xóa vĩnh viễn và thiết bị này sẽ ngắt kết nối Cloud Sync. Dữ liệu hiện tại trên trình duyệt của bạn vẫn được giữ nguyên."
        confirmLabel="Xóa trên Cloud"
        onConfirm={async () => {
          await cloudSync.deleteCloudVault()
        }}
      />

      <AppConfirmAlert
        open={confirmCleanOpen}
        onOpenChange={setConfirmCleanOpen}
        title="Xóa toàn bộ dữ liệu?"
        description="Toàn bộ sản phẩm trong Kho hàng, Kho Mail, đơn hàng đã bán và lịch sử thu/chi trên trình duyệt sẽ bị xóa sạch (chỉ giữ lại 4 danh mục sản phẩm mặc định). Hành động này không thể hoàn tác."
        confirmLabel="Xóa sạch"
        onConfirm={async () => {
          await onResetClean()
          toast.success('Kho đã được làm sạch để bạn nhập hàng thật.')
        }}
      />
    </div>
  )
}
