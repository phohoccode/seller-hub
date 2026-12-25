import {
  ArrowDown,
  ArrowUp,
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
  AppAlertDialog,
  AppAlertDialogClose,
  AppAlertDialogContent,
  AppAlertDialogDescription,
  AppAlertDialogFooter,
  AppAlertDialogTitle,
  AppButton,
  AppButtonGroup,
  AppButtonGroupItem,
  AppButtonGroupSeparator,
  AppConfirmAlert,
  AppDialog,
  AppDialogBody,
  AppDialogClose,
  AppDialogContent,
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
  PendingConfirmAlert,
  toast,
  type ConfirmPrompt,
} from '@/components/ui'
import type { CloudSyncController } from '@/hooks/useCloudSync'
import type {
  AccountFieldDef,
  AccountFieldType,
  AccountFormatPresetId,
  AccountImportDelimiter,
  AppSettings,
  BackupPayload,
  CashTransaction,
  InventoryItem,
  MailEntry,
  ProductCategory,
  ProductKind,
} from '@/types/seller'
import {
  ACCOUNT_FIELD_TYPE_LABELS,
  ACCOUNT_FORMAT_PRESETS,
  BUILTIN_FIELD_LIBRARY,
  IMPORT_DELIMITER_OPTIONS,
  buildDefaultDeliveryTemplate,
  buildFormatExampleLine,
  getCategoryFields,
  getCategoryImportDelimiter,
  getPresetById,
  slugifyFieldKey,
} from '@/utils/accountFormats'
import {
  downloadBackupJSON,
  exportInventoryCSV,
  exportMailsCSV,
  exportTransactionsCSV,
  validateBackupPayload,
} from '@/utils/export'
import { formatDateTimeVN, formatVND } from '@/utils/format'

const FIELD_TYPE_OPTIONS = (Object.keys(ACCOUNT_FIELD_TYPE_LABELS) as AccountFieldType[]).map(
  (value) => ({
    value,
    label: ACCOUNT_FIELD_TYPE_LABELS[value],
  }),
)

const PRESET_OPTIONS = ACCOUNT_FORMAT_PRESETS.map((p) => ({
  value: p.id,
  label: p.label,
}))

const KIND_OPTIONS = [
  { value: 'account', label: 'Tài khoản (Đăng nhập / Share)' },
  { value: 'key', label: 'Key / Link / Voucher' },
  { value: 'service', label: 'Dịch vụ / Add Slot (nhận mail khách)' },
]

const IMPORT_MODE_OPTIONS = [
  { value: 'replace', label: 'Ghi đè toàn bộ dữ liệu cũ' },
  { value: 'merge', label: 'Gộp thêm vào dữ liệu hiện có' },
]

const DEFAULT_PRESET = getPresetById('mail_2fa')!

const EMPTY_CATEGORY: Omit<ProductCategory, 'id' | 'createdAt'> = {
  name: '',
  kind: 'account',
  defaultSlots: 1,
  defaultCost: 100000,
  defaultPrice: 180000,
  defaultWarrantyDays: 30,
  lowStockThreshold: 3,
  color: 'sky',
  formatPreset: 'mail_2fa',
  fields: DEFAULT_PRESET.fields.map((f) => ({ ...f })),
  importDelimiter: DEFAULT_PRESET.importDelimiter,
  deliveryTemplate: buildDefaultDeliveryTemplate(DEFAULT_PRESET.fields, 'account'),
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
  const [importPreview, setImportPreview] = useState<BackupPayload | null>(null)
  const [pendingConfirm, setPendingConfirm] = useState<ConfirmPrompt | null>(null)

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
    setCatForm({
      ...EMPTY_CATEGORY,
      fields: DEFAULT_PRESET.fields.map((f) => ({ ...f })),
    })
    setShowCatEditor(true)
  }

  const openEditCat = (cat: ProductCategory) => {
    setEditingCatId(cat.id)
    setCatForm({
      ...cat,
      formatPreset:
        cat.formatPreset ??
        (cat.kind === 'service' ? 'service_add_slot' : cat.kind === 'key' ? 'key_license' : 'mail_2fa'),
      fields: getCategoryFields(cat),
      importDelimiter: getCategoryImportDelimiter(cat),
    })
    setShowCatEditor(true)
  }

  const activeCatFields = getCategoryFields(catForm)
  const activeDelimiter = getCategoryImportDelimiter(catForm)

  const handleSelectPreset = (presetId: string | null) => {
    if (!presetId) return
    const preset = getPresetById(presetId)
    if (!preset) return
    if (preset.id === 'custom') {
      setCatForm((p) => ({
        ...p,
        formatPreset: 'custom',
        fields: p.fields && p.fields.length > 0 ? p.fields : preset.fields.map((f) => ({ ...f })),
      }))
      return
    }
    const nextFields = preset.fields.map((f) => ({ ...f }))
    setCatForm((p) => ({
      ...p,
      formatPreset: preset.id,
      kind: preset.kind,
      defaultSlots: preset.defaultSlots,
      importDelimiter: preset.importDelimiter,
      fields: nextFields,
      deliveryTemplate: !editingCatId
        ? buildDefaultDeliveryTemplate(nextFields, preset.kind)
        : p.deliveryTemplate,
    }))
  }

  const updateCatFields = (updater: (prev: AccountFieldDef[]) => AccountFieldDef[]) => {
    setCatForm((p) => {
      const next = updater(getCategoryFields(p))
      if (next.length > 0 && !next.some((f) => f.isPrimary)) {
        next[0] = { ...next[0], isPrimary: true }
      }
      return {
        ...p,
        formatPreset: 'custom',
        fields: next,
      }
    })
  }

  const handleAddLibraryField = (tpl: Omit<AccountFieldDef, 'id'>) => {
    updateCatFields((prev) => {
      if (prev.some((f) => f.key === tpl.key)) return prev
      return [
        ...prev,
        {
          ...tpl,
          id: `fld_${tpl.key}_${Date.now().toString(36)}`,
          isPrimary: prev.length === 0,
        },
      ]
    })
  }

  const handleAddCustomField = () => {
    updateCatFields((prev) => {
      const existing = new Set(prev.map((f) => f.key))
      const key = slugifyFieldKey('Trường mới', existing)
      return [
        ...prev,
        {
          id: `fld_custom_${Date.now().toString(36)}`,
          key,
          label: 'Trường mới',
          type: 'text',
          required: false,
          isPrimary: prev.length === 0,
        },
      ]
    })
  }

  const handleMoveField = (idx: number, dir: -1 | 1) => {
    updateCatFields((prev) => {
      const target = idx + dir
      if (target < 0 || target >= prev.length) return prev
      const copy = [...prev]
      const [moved] = copy.splice(idx, 1)
      copy.splice(target, 0, moved)
      return copy
    })
  }

  const handleSaveCat = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!catForm.name.trim()) {
      toast.error('Vui lòng nhập tên sản phẩm.')
      return
    }
    const normalizedFields = getCategoryFields(catForm).map((f, idx) => ({
      ...f,
      label: f.label.trim() || f.key || `Trường ${idx + 1}`,
      key: f.key.trim() || `field_${idx + 1}`,
    }))
    if (normalizedFields.length === 0) {
      toast.error('Danh mục cần ít nhất 1 trường thông tin.')
      return
    }
    await onSaveCategory({
      ...catForm,
      defaultSlots: Math.max(1, Math.round(catForm.defaultSlots || 1)),
      fields: normalizedFields,
      importDelimiter: activeDelimiter,
    })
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
    toast.success('Đã tải xuống bản sao lưu.')
  }

  const handleFileImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    try {
      const text = await file.text()
      const parsed = validateBackupPayload(JSON.parse(text))
      setImportMode('replace')
      setImportPreview(parsed)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'File sao lưu không hợp lệ.')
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
      </div>

      {/* Section 1: Product Categories & Delivery Templates */}
      <section className="grid grid-cols-1 gap-5 border-t border-black/[0.08] pt-6 lg:grid-cols-[260px_minmax(0,1fr)] lg:gap-10 dark:border-white/[0.08]">
        <div className="flex flex-col items-start gap-3">
          <div>
            <h2 className="text-[15px] font-semibold text-neutral-900 dark:text-white">
              Danh mục sản phẩm ({categories.length})
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-neutral-500 dark:text-neutral-400">
              Giá nhập/bán mặc định, hạn bảo hành và mẫu tin giao khách.
            </p>
          </div>
          <AppButton
            size="responsive"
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
                      {cat.kind === 'service'
                        ? 'Add Slot / Dịch vụ'
                        : cat.kind === 'key'
                          ? 'Key'
                          : 'Tài khoản'}
                    </span>
                  </div>
                  <div className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
                    {cat.kind === 'service' ? (
                      <>
                        Nhận mail khách gửi bên thứ 3 · Thông tin đơn:{' '}
                        <span className="font-mono text-neutral-700 dark:text-neutral-300">
                          {getCategoryFields(cat)
                            .map((f) => f.label)
                            .join(', ')}
                        </span>
                      </>
                    ) : (
                      <>
                        Định dạng:{' '}
                        <span className="font-mono text-neutral-700 dark:text-neutral-300">
                          {buildFormatExampleLine(getCategoryFields(cat), getCategoryImportDelimiter(cat))}
                        </span>
                        {cat.defaultSlots > 1 && ` · ${cat.defaultSlots} slot/acc`}
                      </>
                    )}
                  </div>
                  <div className="mt-0.5 text-xs text-neutral-500 dark:text-neutral-400">
                    {cat.kind === 'service' ? 'Chi bên thứ 3' : 'Nhập'}{' '}
                    <span className="font-mono text-neutral-700 dark:text-neutral-300">{formatVND(cat.defaultCost)}</span> · Bán{' '}
                    <span className="font-mono text-neutral-700 dark:text-neutral-300">{formatVND(cat.defaultPrice)}</span> · Bảo hành{' '}
                    {cat.defaultWarrantyDays} ngày{cat.kind !== 'service' ? ` · ${count} mục trong kho` : ''}
                  </div>
                </div>
                <div className="shrink-0">
                  <AppButtonGroup aria-label={cat.name}>
                    <AppButtonGroupItem onClick={() => openEditCat(cat)} className="gap-1.5 px-3.5">
                      <Edit3 />
                      <span>Sửa</span>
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
            Giao diện, chế độ riêng tư và ngưỡng cảnh báo hết hạn.
          </p>
        </div>

        <div className="divide-y divide-black/[0.07] border-y border-black/[0.07] dark:divide-white/[0.08] dark:border-white/[0.08]">
          <AppSwitch
            flat
            checked={settings.theme === 'dark'}
            onChange={(isDark) => onUpdateSettings({ theme: isDark ? 'dark' : 'light' })}
            label="Giao diện tối"
          />

          <AppSwitch
            flat
            checked={settings.privacyMode}
            onChange={(privacyMode) => onUpdateSettings({ privacyMode })}
            label="Chế độ riêng tư (Làm mờ số liệu)"
          />

          <div className="flex flex-col gap-2.5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="text-sm font-medium text-neutral-900 dark:text-white">
              Tên cửa hàng hiển thị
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

          {(pwa.isInstalled || pwa.canInstall || pwa.isIosSafari) && (
            <div className="flex flex-wrap items-center justify-between gap-3 py-4">
              <div className="flex items-start gap-2.5">
                <Smartphone className="mt-0.5 size-4 shrink-0 text-[#007aff]" />
                <div>
                  <div className="text-sm font-medium text-neutral-900 dark:text-white">
                    Ứng dụng trên máy
                  </div>
                  {pwa.isIosSafari && !pwa.isInstalled && (
                    <p className="mt-0.5 text-xs text-neutral-500 dark:text-neutral-400">
                      Trên iPhone/iPad: bấm Chia sẻ → Thêm vào Màn hình chính.
                    </p>
                  )}
                </div>
              </div>
              {pwa.isInstalled ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/12 px-3 py-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                  <CheckCircle2 className="size-3.5" />
                  Đã cài trên máy
                </span>
              ) : pwa.canInstall ? (
                <AppButton
                  size="responsive"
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
          )}
        </div>
      </section>

      {/* Section 3: Cloud Sync (End-to-End Encrypted Cloudflare KV) */}
      <section className="grid grid-cols-1 gap-5 border-t border-black/[0.08] pt-6 lg:grid-cols-[260px_minmax(0,1fr)] lg:gap-10 dark:border-white/[0.08]">
        <div>
          <h2 className="text-[15px] font-semibold text-neutral-900 dark:text-white">
            Đồng bộ giữa các thiết bị
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-neutral-500 dark:text-neutral-400">
            Đồng bộ dữ liệu giữa máy tính và điện thoại bằng mã riêng.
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
                      Dữ liệu trên máy và bản lưu trên mạng đang khác nhau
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
                      Lấy bản trên mạng về
                    </AppButton>
                    <AppButton
                      size="sm"
                      onClick={() => void cloudSync.resolveConflict('push')}
                    >
                      Giữ bản trên máy này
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
                        ? 'Đã đồng bộ'
                        : cloudSync.status === 'syncing'
                          ? 'Đang đồng bộ...'
                          : cloudSync.status === 'conflict'
                            ? 'Cần chọn bản giữ'
                            : cloudSync.status === 'offline'
                              ? 'Đang mất mạng'
                              : cloudSync.status === 'error'
                                ? 'Lỗi kết nối'
                                : 'Sẵn sàng đồng bộ'}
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

                <div className="flex flex-wrap items-center gap-2 md:gap-2.5">
                  <AppButton
                    size="responsive"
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
                    <AppActionMenuTrigger label="Tùy chọn" size="responsive" />
                    <AppMenuContent align="end">
                      <AppMenuItem
                        destructive
                        onSelect={() =>
                          setPendingConfirm({
                            title: 'Ngắt đồng bộ trên máy này?',
                            description:
                              'Thiết bị này sẽ ngừng đồng bộ với đám mây (dữ liệu hiện tại trên máy vẫn giữ nguyên). Hãy chắc chắn bạn đã lưu lại Mã đồng bộ trước khi ngắt.',
                            confirmLabel: 'Ngắt đồng bộ',
                            confirmVariant: 'destructive',
                            onConfirm: () => {
                              cloudSync.disconnectSync()
                            },
                          })
                        }
                      >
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
                        <span>Xóa bản lưu trên đám mây</span>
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
            Tải bản sao lưu, xuất CSV hoặc đặt lại dữ liệu.
          </p>
        </div>

        <div className="divide-y divide-black/[0.07] border-y border-black/[0.07] dark:divide-white/[0.08] dark:border-white/[0.08]">
          <div className="flex flex-wrap items-center justify-between gap-3 py-4">
            <div>
              <div className="text-sm font-medium text-neutral-900 dark:text-white">
                Sao lưu & Xuất báo cáo
              </div>
              {settings.lastBackupAt && (
                <p className="mt-0.5 text-xs text-neutral-500 dark:text-neutral-400">
                  Lần cuối: {formatDateTimeVN(settings.lastBackupAt)}
                </p>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2 md:gap-2.5">
              <AppButton
                size="responsive"
                variant="primary"
                onClick={handleBackupDownload}
                icon={<Download />}
                iconPosition="start"
              >
                Tải bản sao lưu
              </AppButton>

              <AppMenu>
                <AppActionMenuTrigger label="Thao tác" size="responsive" />
                <AppMenuContent align="end">
                  <AppMenuGroup>
                    <AppMenuGroupLabel>Khôi phục</AppMenuGroupLabel>
                    <AppMenuItem onSelect={() => fileInputRef.current?.click()}>
                      <AppMenuItemIcon>
                        <Upload />
                      </AppMenuItemIcon>
                      <span>Khôi phục từ file sao lưu</span>
                    </AppMenuItem>
                  </AppMenuGroup>
                  <AppMenuSeparator />
                  <AppMenuGroup>
                    <AppMenuGroupLabel>Xuất bảng tính (CSV)</AppMenuGroupLabel>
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
        </div>
      </section>

      {/* Responsive Dialog: Add / Edit Product Category & Delivery Template */}
      <AppDialog
        open={showCatEditor}
        onOpenChange={setShowCatEditor}
        snapPoints={[0.84, 0.96]}
        defaultSnapPoint={0.84}
      >
        <AppDialogContent className="md:max-w-2xl">
          <AppDialogHeader>
            <AppDialogTitle>
              {editingCatId ? `Chỉnh sửa: ${catForm.name}` : 'Tạo sản phẩm mới'}
            </AppDialogTitle>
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
                    placeholder="VD: Netflix 4K Share, NordVPN, Game Steam..."
                    clearLabel="Xóa"
                    className="w-full"
                  />
                </div>
                <AppSelect
                  label="Bộ định dạng (Preset)"
                  options={PRESET_OPTIONS}
                  value={catForm.formatPreset ?? 'mail_2fa'}
                  onValueChange={handleSelectPreset}
                />
              </div>

              <div
                className={`grid gap-3 ${
                  catForm.kind === 'service'
                    ? 'grid-cols-1 sm:grid-cols-3'
                    : 'grid-cols-2 sm:grid-cols-5'
                }`}
              >
                <div className="flex flex-col gap-1.5">
                  <span className="text-xs font-medium opacity-70">
                    {catForm.kind === 'service' ? 'Chi bên thứ 3 (VNĐ)' : 'Giá nhập (VNĐ)'}
                  </span>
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
                {catForm.kind !== 'service' && (
                  <>
                    <div className="flex flex-col gap-1.5">
                      <span className="text-xs font-medium opacity-70">Số slot / acc</span>
                      <AppInput
                        type="number"
                        min={1}
                        clearable={false}
                        value={String(catForm.defaultSlots || 1)}
                        onValueChange={(v) =>
                          setCatForm((p) => ({
                            ...p,
                            defaultSlots: Math.max(1, Number(v) || 1),
                          }))
                        }
                        className="w-full"
                      />
                    </div>
                    <div className="col-span-2 flex flex-col gap-1.5 sm:col-span-1">
                      <span className="text-xs font-medium opacity-70">Cảnh báo tồn ≤</span>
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
                  </>
                )}
              </div>

              {/* Dynamic Format Builder */}
              <div className="space-y-3 rounded-2xl border border-black/10 bg-black/[0.02] p-3.5 dark:border-white/10 dark:bg-white/[0.03]">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <div className="text-xs font-semibold text-neutral-900 dark:text-white">
                      {catForm.kind === 'service'
                        ? 'Thông tin cần thu từ khách khi bán Add Slot'
                        : 'Cấu trúc trường & thứ tự cột nhập lô'}
                    </div>
                    {catForm.kind !== 'service' && (
                      <p className="mt-0.5 text-[11px] text-neutral-500 dark:text-neutral-400">
                        Định dạng dòng nhập:{' '}
                        <code className="font-mono text-[#007aff]">
                          {buildFormatExampleLine(activeCatFields, activeDelimiter)}
                        </code>
                      </p>
                    )}
                  </div>
                  {(catForm.formatPreset === 'custom' || catForm.kind !== 'service') && (
                    <div className="flex flex-wrap items-center gap-2">
                      {catForm.formatPreset === 'custom' && (
                        <AppSelect
                          aria-label="Phân loại gốc"
                          options={KIND_OPTIONS}
                          value={catForm.kind}
                          onValueChange={(v) => v && setCatForm((p) => ({ ...p, kind: v as ProductKind }))}
                        />
                      )}
                      {catForm.kind !== 'service' && (
                        <AppSelect
                          aria-label="Dấu phân cách nhập lô"
                          options={IMPORT_DELIMITER_OPTIONS}
                          value={activeDelimiter}
                          onValueChange={(v) =>
                            v && setCatForm((p) => ({ ...p, importDelimiter: v as AccountImportDelimiter }))
                          }
                        />
                      )}
                    </div>
                  )}
                </div>

                <div className="space-y-2">
                  {activeCatFields.map((field, idx) => (
                    <div
                      key={field.id}
                      className="flex flex-wrap items-center gap-2 rounded-xl border border-black/8 bg-white/80 p-2 dark:border-white/10 dark:bg-white/[0.04]"
                    >
                      <span className="w-5 text-center font-mono text-[11px] font-semibold opacity-55">
                        #{idx + 1}
                      </span>

                      <div className="flex shrink-0 items-center gap-0.5">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => handleMoveField(idx, -1)}
                          title="Đưa lên"
                          className="cursor-pointer rounded-md p-1 opacity-70 hover:bg-black/5 disabled:cursor-not-allowed disabled:opacity-25 dark:hover:bg-white/10"
                        >
                          <ArrowUp className="size-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === activeCatFields.length - 1}
                          onClick={() => handleMoveField(idx, 1)}
                          title="Đưa xuống"
                          className="cursor-pointer rounded-md p-1 opacity-70 hover:bg-black/5 disabled:cursor-not-allowed disabled:opacity-25 dark:hover:bg-white/10"
                        >
                          <ArrowDown className="size-3.5" />
                        </button>
                      </div>

                      <div className="min-w-[130px] flex-1">
                        <AppInput
                          clearable={false}
                          value={field.label}
                          onValueChange={(nextLabel) => {
                            updateCatFields((prev) => {
                              const otherKeys = new Set(
                                prev.filter((f) => f.id !== field.id).map((f) => f.key),
                              )
                              const isCustomKey = field.id.startsWith('fld_custom_')
                              return prev.map((f) =>
                                f.id === field.id
                                  ? {
                                      ...f,
                                      label: nextLabel,
                                      key: isCustomKey && nextLabel.trim()
                                        ? slugifyFieldKey(nextLabel, otherKeys)
                                        : f.key,
                                    }
                                  : f,
                              )
                            })
                          }}
                          placeholder="Tên trường..."
                          className="w-full"
                        />
                      </div>

                      <div className="w-[140px] shrink-0">
                        <AppSelect
                          options={FIELD_TYPE_OPTIONS}
                          value={field.type}
                          onValueChange={(v) => {
                            if (!v) return
                            updateCatFields((prev) =>
                              prev.map((f) =>
                                f.id === field.id ? { ...f, type: v as AccountFieldType } : f,
                              ),
                            )
                          }}
                        />
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          updateCatFields((prev) =>
                            prev.map((f) => ({ ...f, isPrimary: f.id === field.id })),
                          )
                        }
                        title="Dùng làm tên hiển thị chính trên bảng & check trùng"
                        className={`cursor-pointer rounded-full px-2.5 py-1 text-[11px] font-medium transition ${
                          field.isPrimary
                            ? 'bg-[#007aff] text-white'
                            : 'bg-black/[0.05] text-neutral-600 hover:bg-black/10 dark:bg-white/[0.08] dark:text-neutral-300'
                        }`}
                      >
                        Chính
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          updateCatFields((prev) =>
                            prev.map((f) =>
                              f.id === field.id ? { ...f, required: !f.required } : f,
                            ),
                          )
                        }
                        className={`cursor-pointer rounded-full px-2.5 py-1 text-[11px] font-medium transition ${
                          field.required
                            ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                            : 'bg-black/[0.05] text-neutral-500 hover:bg-black/10 dark:bg-white/[0.08] dark:text-neutral-400'
                        }`}
                      >
                        Bắt buộc
                      </button>

                      <button
                        type="button"
                        disabled={activeCatFields.length <= 1}
                        onClick={() =>
                          updateCatFields((prev) => prev.filter((f) => f.id !== field.id))
                        }
                        title="Xóa trường"
                        className="cursor-pointer rounded-md p-1.5 text-rose-500 transition hover:bg-rose-500/10 disabled:cursor-not-allowed disabled:opacity-25"
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    </div>
                  ))}
                </div>

                {/* Quick add field chips */}
                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  <span className="mr-1 text-[11px] font-medium opacity-60">Thêm nhanh:</span>
                  {BUILTIN_FIELD_LIBRARY.filter(
                    (tpl) => !activeCatFields.some((f) => f.key === tpl.key),
                  ).map((tpl) => (
                    <button
                      key={tpl.key}
                      type="button"
                      onClick={() => handleAddLibraryField(tpl)}
                      className="cursor-pointer rounded-full border border-black/10 bg-white px-2.5 py-0.5 text-[11px] font-medium text-neutral-700 transition hover:border-[#007aff] hover:text-[#007aff] dark:border-white/12 dark:bg-white/[0.06] dark:text-neutral-200"
                    >
                      + {tpl.label}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={handleAddCustomField}
                    className="cursor-pointer rounded-full border border-dashed border-[#007aff]/50 bg-[#007aff]/8 px-2.5 py-0.5 text-[11px] font-semibold text-[#007aff] transition hover:bg-[#007aff]/15"
                  >
                    + Trường tự đặt
                  </button>
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-medium opacity-70">
                    Mẫu tin nhắn giao khách (tự động điền theo đơn hàng)
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setCatForm((p) => ({
                        ...p,
                        deliveryTemplate: buildDefaultDeliveryTemplate(activeCatFields, p.kind),
                      }))
                    }
                    className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-[#007aff]/10 px-2.5 py-1 text-[11px] font-semibold text-[#007aff] transition hover:bg-[#007aff]/20"
                  >
                    <Sparkles className="size-3" />
                    <span>Tạo mẫu tự động</span>
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {[
                    { key: 'product', label: 'Tên SP' },
                    { key: 'customerName', label: 'Tên khách' },
                    ...activeCatFields.map((f) => ({ key: f.key, label: f.label })),
                    { key: 'customerExpiry', label: 'Hạn BH' },
                  ].map((v) => (
                    <button
                      key={v.key}
                      type="button"
                      onClick={() =>
                        setCatForm((p) => ({
                          ...p,
                          deliveryTemplate: p.deliveryTemplate
                            ? `${p.deliveryTemplate}${p.deliveryTemplate.endsWith('\n') || p.deliveryTemplate.endsWith(' ') ? '' : ' '}{{${v.key}}}`
                            : `{{${v.key}}}`,
                        }))
                      }
                      title={`Chèn {{${v.key}}}`}
                      className="cursor-pointer rounded-md border border-black/10 bg-black/[0.03] px-2 py-0.5 font-mono text-[11px] text-neutral-700 transition hover:border-[#007aff] hover:text-[#007aff] dark:border-white/12 dark:bg-white/[0.05] dark:text-neutral-300"
                    >
                      {`{{${v.key}}}`}
                    </button>
                  ))}
                </div>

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
              Xóa danh mục{' '}
              <b className="text-neutral-900 dark:text-white">{deleteCatTarget.name}</b>? Hành động này không thể hoàn tác.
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
        description="Toàn bộ dữ liệu hiện tại sẽ bị thay bằng dữ liệu mẫu mặc định."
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
        description="Bản lưu trên Cloudflare sẽ bị xóa vĩnh viễn; dữ liệu hiện tại trên máy vẫn giữ nguyên."
        confirmLabel="Xóa trên Cloud"
        onConfirm={async () => {
          await cloudSync.deleteCloudVault()
        }}
      />

      <AppConfirmAlert
        open={confirmCleanOpen}
        onOpenChange={setConfirmCleanOpen}
        title="Xóa toàn bộ dữ liệu?"
        description="Toàn bộ Kho hàng, Kho Mail, đơn hàng và Thu/Chi sẽ bị xóa sạch. Hành động này không thể hoàn tác."
        confirmLabel="Xóa sạch"
        onConfirm={async () => {
          await onResetClean()
          toast.success('Kho đã được làm sạch để bạn nhập hàng thật.')
        }}
      />

      <AppAlertDialog
        open={Boolean(importPreview)}
        onOpenChange={(open) => {
          if (!open) setImportPreview(null)
        }}
      >
        <AppAlertDialogContent>
          <AppAlertDialogTitle>Khôi phục từ bản sao lưu?</AppAlertDialogTitle>
          <AppAlertDialogDescription>
            {importPreview ? (
              <>
                File chứa <b>{importPreview.items.length}</b> mục kho,{' '}
                <b>{importPreview.mails?.length ?? 0}</b> mail và{' '}
                <b>{importPreview.transactions.length}</b> giao dịch.{' '}
                {importMode === 'replace'
                  ? 'Toàn bộ dữ liệu hiện tại trên máy sẽ bị thay thế hoàn toàn.'
                  : 'Dữ liệu mới trong file sẽ được gộp thêm vào dữ liệu hiện có.'}
              </>
            ) : null}
          </AppAlertDialogDescription>
          <div className="mt-4">
            <AppSelect
              label="Cách xử lý khi khôi phục"
              options={IMPORT_MODE_OPTIONS}
              value={importMode}
              onValueChange={(v) => v && setImportMode(v as 'replace' | 'merge')}
            />
          </div>
          <AppAlertDialogFooter>
            <AppAlertDialogClose variant="quiet">Hủy</AppAlertDialogClose>
            <AppAlertDialogClose
              variant={importMode === 'replace' ? 'destructive' : 'solid'}
              action={async () => {
                if (!importPreview) return
                await onImportBackup(importPreview, importMode)
                toast.success(
                  importMode === 'replace'
                    ? `Đã khôi phục ${importPreview.items.length} mục kho & ${importPreview.transactions.length} giao dịch.`
                    : 'Đã gộp dữ liệu từ bản sao lưu.',
                )
                setImportPreview(null)
              }}
            >
              {importMode === 'replace' ? 'Khôi phục & Ghi đè' : 'Gộp dữ liệu'}
            </AppAlertDialogClose>
          </AppAlertDialogFooter>
        </AppAlertDialogContent>
      </AppAlertDialog>

      <PendingConfirmAlert prompt={pendingConfirm} onClose={() => setPendingConfirm(null)} />
    </div>
  )
}
