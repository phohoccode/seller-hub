import {
  CheckCircle2,
  Download,
  Edit3,
  FileSpreadsheet,
  Plus,
  RotateCcw,
  Save,
  Smartphone,
  Trash2,
  Upload,
} from 'lucide-react'
import { useRef, useState } from 'react'
import {
  AppAccordion,
  AppAccordionContent,
  AppAccordionItem,
  AppAccordionTrigger,
  AppAlertDialog,
  AppAlertDialogClose,
  AppAlertDialogContent,
  AppAlertDialogDescription,
  AppAlertDialogFooter,
  AppAlertDialogTitle,
  AppAlertDialogTrigger,
  AppButton,
  AppButtonGroup,
  AppButtonGroupItem,
  AppButtonGroupSeparator,
  AppConfirmAlert,
  AppInput,
  AppSelect,
  AppSlider,
  AppSwitch,
  toast,
} from '@/components/ui'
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
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-neutral-900 sm:text-[28px] dark:text-white">
          Cài đặt
        </h1>
        <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
          Quản lý danh mục sản phẩm, mẫu tin nhắn giao khách, ngưỡng cảnh báo và sao lưu cục bộ.
        </p>
      </div>

      <AppAccordion
        multiple
        defaultValue={['categories', 'appearance', 'backup']}
        className="w-full"
      >
        {/* Tile 1: Product Categories & Delivery Templates */}
        <AppAccordionItem value="categories">
          <AppAccordionTrigger>
            Danh mục sản phẩm & Mẫu tin giao khách ({categories.length})
          </AppAccordionTrigger>
          <AppAccordionContent>
            <div className="flex flex-col gap-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs opacity-70">
                  Cấu hình giá mặc định và mẫu tin nhắn 1-click Copy cho từng loại sản phẩm.
                </p>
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

              <div className="divide-y divide-black/[0.06] border-y border-black/[0.06] dark:divide-white/[0.08] dark:border-white/[0.08]">
                {categories.map((cat) => {
                  const count = items.filter((i) => i.categoryId === cat.id).length
                  return (
                    <div
                      key={cat.id}
                      className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div>
                        <div className="text-sm font-semibold">{cat.name}</div>
                        <div className="mt-0.5 text-xs opacity-65">
                          {cat.kind === 'key' ? 'Key' : 'Tài khoản'} · Nhập{' '}
                          {formatVND(cat.defaultCost)} · Bán {formatVND(cat.defaultPrice)} · BH{' '}
                          {cat.defaultWarrantyDays} ngày · {count} mục trong kho
                        </div>
                      </div>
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
                  )
                })}
              </div>

              {showCatEditor && (
                <form
                  onSubmit={handleSaveCat}
                  className="flex flex-col gap-4 border-t border-black/10 pt-4 dark:border-white/12"
                >
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold">
                      {editingCatId ? `Chỉnh sửa: ${catForm.name}` : 'Tạo sản phẩm mới'}
                    </h3>
                    <button
                      type="button"
                      onClick={() => setShowCatEditor(false)}
                      className="cursor-pointer text-xs opacity-65 hover:opacity-100"
                    >
                      Đóng
                    </button>
                  </div>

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
                      rows={4}
                      value={catForm.deliveryTemplate}
                      onChange={(e) => setCatForm((p) => ({ ...p, deliveryTemplate: e.target.value }))}
                      className="w-full rounded-2xl border border-black/10 bg-black/[0.03] p-3 font-mono text-base outline-none focus:border-[#007aff] md:text-xs dark:border-white/12 dark:bg-white/[0.04]"
                    />
                  </div>

                  <div className="flex justify-end gap-2">
                    <AppButton size="md" onClick={() => setShowCatEditor(false)}>
                      Hủy
                    </AppButton>
                    <AppButton
                      size="md"
                      type="submit"
                      variant="primary"
                      icon={<Save />}
                      iconPosition="start"
                    >
                      Lưu danh mục
                    </AppButton>
                  </div>
                </form>
              )}
            </div>
          </AppAccordionContent>
        </AppAccordionItem>

        {/* Tile 2: Display, Privacy & Expiry Warning */}
        <AppAccordionItem value="appearance">
          <AppAccordionTrigger>Giao diện, Riêng tư & Cảnh báo hạn dùng</AppAccordionTrigger>
          <AppAccordionContent>
            <div className="flex flex-col gap-5">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <AppSwitch
                  checked={settings.theme === 'dark'}
                  onChange={(isDark) => onUpdateSettings({ theme: isDark ? 'dark' : 'light' })}
                  label="Giao diện Tối (Dark Mode)"
                  description="Tắt để chuyển sang nền trắng ngà chuẩn Apple (#F5F5F7)"
                />
                <AppSwitch
                  checked={settings.privacyMode}
                  onChange={(privacyMode) => onUpdateSettings({ privacyMode })}
                  label="Chế độ riêng tư (Privacy Blur)"
                  description="Làm mờ toàn bộ doanh thu, giá vốn và mật khẩu"
                />
              </div>

              <div className="grid grid-cols-1 gap-6 border-t border-black/[0.06] pt-4 sm:grid-cols-2 dark:border-white/[0.08]">
                <div className="flex flex-col gap-1.5">
                  <span className="text-xs font-medium opacity-70">Tên cửa hàng hiển thị</span>
                  <div className="flex items-center gap-2">
                    <AppInput
                      value={shopNameDraft}
                      onValueChange={setShopNameDraft}
                      placeholder="SellerHub"
                      clearLabel="Xóa"
                      className="flex-1"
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

                <div className="py-1">
                  <AppSlider
                    min={1}
                    max={30}
                    step={1}
                    value={settings.expiryWarningDays}
                    onChange={(days) => onUpdateSettings({ expiryWarningDays: days })}
                    label="Báo sắp hết hạn trước (ngày)"
                    unit=" ngày"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-black/[0.06] pt-4 dark:border-white/[0.08]">
                <div className="flex items-start gap-2.5 text-xs">
                  <Smartphone className="mt-0.5 size-4 shrink-0 text-[#007aff]" />
                  <div>
                    <div className="font-semibold text-neutral-900 dark:text-white">
                      Ứng dụng PWA & Hoạt động Offline
                    </div>
                    <p className="mt-0.5 text-neutral-500 dark:text-neutral-400">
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
          </AppAccordionContent>
        </AppAccordionItem>

        {/* Tile 3: Local IndexedDB Backup, CSV & Clean Reset */}
        <AppAccordionItem value="backup">
          <AppAccordionTrigger>Sao lưu cục bộ (JSON / CSV) & Quản lý dữ liệu</AppAccordionTrigger>
          <AppAccordionContent>
            <div className="flex flex-col gap-5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="opacity-70">
                  Lưu cục bộ trên trình duyệt: <b>{categories.length}</b> danh mục · <b>{items.length}</b> mục kho ·{' '}
                  <b>{mails.length}</b> mail · <b>{transactions.length}</b> phiếu thu/chi
                </span>
                <span className="opacity-70">
                  Sao lưu gần nhất:{' '}
                  <b>{settings.lastBackupAt ? formatDateTimeVN(settings.lastBackupAt) : 'Chưa sao lưu'}</b>
                </span>
              </div>

              <div className="grid grid-cols-1 items-end gap-4 sm:grid-cols-2">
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
                  <AppButton
                    size="md"
                    onClick={() => fileInputRef.current?.click()}
                    icon={<Upload />}
                    iconPosition="start"
                  >
                    Khôi phục JSON
                  </AppButton>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="application/json,.json"
                    onChange={handleFileImport}
                    className="hidden"
                  />
                </div>

                <AppSelect
                  label="Chế độ khi khôi phục JSON"
                  options={IMPORT_MODE_OPTIONS}
                  value={importMode}
                  onValueChange={(v) => v && setImportMode(v as 'replace' | 'merge')}
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-black/[0.06] pt-4 dark:border-white/[0.08]">
                <AppButtonGroup aria-label="Xuất file Excel CSV" className="max-w-full">
                  <AppButtonGroupItem
                    onClick={() => {
                      exportInventoryCSV(items, categories)
                      toast.success('Đã xuất CSV Kho hàng.')
                    }}
                    className="gap-1.5 px-2.5 text-xs sm:px-3.5 sm:text-sm"
                  >
                    <FileSpreadsheet />
                    <span>
                      <span className="hidden sm:inline">Xuất </span>CSV Kho
                    </span>
                  </AppButtonGroupItem>
                  <AppButtonGroupSeparator />
                  <AppButtonGroupItem
                    onClick={() => {
                      exportMailsCSV(mails, items, categories)
                      toast.success('Đã xuất CSV Kho Mail.')
                    }}
                    className="gap-1.5 px-2.5 text-xs sm:px-3.5 sm:text-sm"
                  >
                    <FileSpreadsheet />
                    <span>
                      <span className="hidden sm:inline">Xuất </span>CSV Mail
                    </span>
                  </AppButtonGroupItem>
                  <AppButtonGroupSeparator />
                  <AppButtonGroupItem
                    onClick={() => {
                      exportTransactionsCSV(transactions)
                      toast.success('Đã xuất CSV Sổ Thu/Chi.')
                    }}
                    className="gap-1.5 px-2.5 text-xs sm:px-3.5 sm:text-sm"
                  >
                    <FileSpreadsheet />
                    <span>
                      <span className="hidden sm:inline">Xuất </span>CSV Thu/Chi
                    </span>
                  </AppButtonGroupItem>
                </AppButtonGroup>

                <AppButton
                  size="md"
                  onClick={() => setConfirmDemoOpen(true)}
                  icon={<RotateCcw />}
                  iconPosition="start"
                >
                  Nạp lại dữ liệu mẫu
                </AppButton>
              </div>

              {/* Clean start confirmation using @ui-sdk/react AlertDialog */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-black/[0.06] pt-4 dark:border-white/[0.08]">
                <div className="text-xs font-medium text-rose-500">
                  Xóa toàn bộ dữ liệu hiện tại & bắt đầu kho trống (giữ lại 4 danh mục mặc định)
                </div>
                <AppAlertDialog>
                  <AppAlertDialogTrigger
                    render={
                      <AppButton variant="danger" size="md" icon={<Trash2 />}>
                        Xóa sạch dữ liệu
                      </AppButton>
                    }
                  />
                  <AppAlertDialogContent>
                    <AppAlertDialogTitle>Xóa toàn bộ dữ liệu?</AppAlertDialogTitle>
                    <AppAlertDialogDescription>
                      Toàn bộ sản phẩm trong Kho hàng, Kho Mail, đơn hàng đã bán và lịch sử thu/chi trên trình duyệt sẽ bị xóa sạch
                      (chỉ giữ lại 4 danh mục sản phẩm mặc định). Hành động này không thể hoàn tác.
                    </AppAlertDialogDescription>
                    <AppAlertDialogFooter>
                      <AppAlertDialogClose variant="quiet">Hủy</AppAlertDialogClose>
                      <AppAlertDialogClose
                        variant="destructive"
                        action={async () => {
                          await onResetClean()
                          toast.success('Kho đã được làm sạch để bạn nhập hàng thật.')
                        }}
                      >
                        Xóa sạch
                      </AppAlertDialogClose>
                    </AppAlertDialogFooter>
                  </AppAlertDialogContent>
                </AppAlertDialog>
              </div>
            </div>
          </AppAccordionContent>
        </AppAccordionItem>
      </AppAccordion>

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
    </div>
  )
}
