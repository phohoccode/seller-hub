import {
  ArrowRight,
  Cloud,
  CloudAlert,
  CloudOff,
  Database,
  Download,
  Eye,
  EyeOff,
  LayoutDashboard,
  Mail,
  Moon,
  Package,
  RefreshCw,
  Settings,
  ShieldCheck,
  Sun,
  Wallet,
} from 'lucide-react'
import { BrandLogo } from '@/components/BrandLogo'
import {
  AppButton,
  AppButtonGroup,
  AppButtonGroupItem,
  AppButtonGroupSeparator,
  AppTabs,
  type AppTabOption,
} from '@/components/ui'
import type { CloudSyncController } from '@/hooks/useCloudSync'
import type { ActiveTab, AppSettings } from '@/types/seller'
import { daysUntil, formatDateTimeVN } from '@/utils/format'

const NAV_OPTIONS: AppTabOption<ActiveTab>[] = [
  { value: 'dashboard', label: 'Tổng quan', icon: <LayoutDashboard /> },
  { value: 'inventory', label: 'Kho hàng', icon: <Package /> },
  { value: 'mails', label: 'Kho Mail', icon: <Mail /> },
  { value: 'sales', label: 'Đơn & BH', icon: <ShieldCheck /> },
  { value: 'finance', label: 'Thu & Chi', icon: <Wallet /> },
  { value: 'settings', label: 'Cài đặt', icon: <Settings /> },
]

const MOBILE_NAV_OPTIONS: AppTabOption<ActiveTab>[] = NAV_OPTIONS.filter(
  (opt) => opt.value !== 'settings',
)

const TAB_TITLES: Record<ActiveTab, string> = {
  dashboard: 'Tổng quan',
  inventory: 'Kho hàng',
  mails: 'Kho Mail',
  sales: 'Đơn hàng & Bảo hành',
  finance: 'Sổ Thu & Chi',
  settings: 'Cài đặt',
}

export function SidebarNav({
  activeTab,
  onTabChange,
  settings,
  onOpenBackup,
  cloudSync,
  alertCount,
  canInstallPwa,
  onInstallPwa,
}: {
  activeTab: ActiveTab
  onTabChange: (tab: ActiveTab) => void
  settings: AppSettings
  onOpenBackup: () => void
  cloudSync: CloudSyncController
  alertCount: number
  canInstallPwa?: boolean
  onInstallPwa?: () => void
}) {
  const backupOverdue = (() => {
    if (cloudSync.configured) return false
    if (!settings.lastBackupAt) return true
    const diff = daysUntil(settings.lastBackupAt.slice(0, 10))
    return diff !== null && Math.abs(diff) >= 7
  })()

  const syncTimeShort = cloudSync.lastSyncedAt
    ? formatDateTimeVN(cloudSync.lastSyncedAt).split(' ')[0]
    : null

  return (
    <>
      {/* Desktop Left Sidebar */}
      <aside className="hidden w-60 shrink-0 flex-col justify-between border-r border-black/[0.07] bg-[#f5f5f7] px-3.5 py-5 lg:flex lg:h-full dark:border-white/[0.08] dark:bg-[#09090b]">
        <div className="flex flex-col gap-6">
          {/* Brand */}
          <button
            type="button"
            onClick={() => onTabChange('dashboard')}
            className="flex cursor-pointer items-center justify-between gap-2 px-1.5 text-left transition-opacity hover:opacity-80"
          >
            <div className="flex items-center gap-2.5">
              <BrandLogo size={32} />
              <span className="truncate text-[15px] font-semibold tracking-tight text-neutral-900 dark:text-white">
                {settings.shopName || 'SellerHub'}
              </span>
            </div>
            {alertCount > 0 && (
              <span
                title={`${alertCount} mục sắp hết hạn hoặc quá hạn`}
                className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-black/[0.07] px-1.5 text-[11px] font-semibold text-neutral-700 dark:bg-white/[0.12] dark:text-neutral-200"
              >
                {alertCount}
              </span>
            )}
          </button>

          {/* Vertical Navigation Tabs */}
          <AppTabs
            aria-label="Điều hướng chính"
            orientation="vertical"
            value={activeTab}
            onValueChange={onTabChange}
            options={NAV_OPTIONS}
            size="lg"
            className="w-full bg-transparent p-0 dark:bg-transparent"
            indicatorClassName="bg-white shadow-xs dark:bg-zinc-800"
          />
        </div>

        {/* Bottom Status, PWA Install & Backup Shortcut */}
        <div className="flex flex-col gap-2 border-t border-black/[0.07] pt-3.5 dark:border-white/[0.08]">
          {canInstallPwa && onInstallPwa && (
            <button
              type="button"
              onClick={onInstallPwa}
              className="flex cursor-pointer items-center gap-2 rounded-xl bg-[#007aff]/10 px-2.5 py-2 text-left text-xs font-semibold text-[#007aff] transition hover:bg-[#007aff]/15"
            >
              <Download className="size-4 shrink-0" />
              <span>Cài ứng dụng (PWA)</span>
            </button>
          )}
          {cloudSync.configured ? (
            <button
              type="button"
              onClick={() => {
                if (cloudSync.status === 'conflict') {
                  onOpenBackup()
                } else {
                  void cloudSync.syncNow()
                }
              }}
              title="Bấm để đồng bộ ngay"
              className={`flex cursor-pointer items-center gap-2 rounded-xl px-2.5 py-2 text-left text-xs font-medium transition ${
                cloudSync.status === 'conflict'
                  ? 'text-amber-600 hover:bg-amber-500/10 dark:text-amber-400'
                  : cloudSync.status === 'error'
                    ? 'text-rose-600 hover:bg-rose-500/10 dark:text-rose-400'
                    : 'text-neutral-700 hover:bg-black/[0.05] dark:text-neutral-200 dark:hover:bg-white/[0.06]'
              }`}
            >
              {cloudSync.status === 'syncing' ? (
                <RefreshCw className="size-4 shrink-0 animate-spin text-[#007aff]" />
              ) : cloudSync.status === 'conflict' ? (
                <CloudAlert className="size-4 shrink-0" />
              ) : cloudSync.status === 'offline' ? (
                <CloudOff className="size-4 shrink-0 text-neutral-400" />
              ) : cloudSync.status === 'error' ? (
                <CloudAlert className="size-4 shrink-0" />
              ) : (
                <Cloud className="size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
              )}
              <span className="truncate">
                {cloudSync.status === 'syncing'
                  ? 'Đang đồng bộ...'
                  : cloudSync.status === 'conflict'
                    ? 'Xung đột Cloud · Xử lý'
                    : cloudSync.status === 'offline'
                      ? 'Ngoại tuyến · Chờ mạng'
                      : cloudSync.status === 'error'
                        ? 'Lỗi đồng bộ · Thử lại'
                        : syncTimeShort
                          ? `Đã đồng bộ · ${syncTimeShort}`
                          : `Cloud Sync · v${cloudSync.revision}`}
              </span>
            </button>
          ) : (
            backupOverdue && (
              <button
                type="button"
                onClick={onOpenBackup}
                className="flex cursor-pointer items-center gap-2 rounded-xl px-2.5 py-2 text-left text-xs font-medium text-amber-600 transition hover:bg-amber-500/10 dark:text-amber-400"
              >
                <CloudAlert className="size-4 shrink-0" />
                <span>Chưa bật đồng bộ / sao lưu</span>
              </button>
            )
          )}
          <div className="flex items-center gap-2 px-2.5 text-[11px] text-neutral-500 dark:text-neutral-400">
            <Database className="size-3.5 shrink-0 opacity-75" />
            <span>{cloudSync.configured ? 'Cloudflare KV · E2E AES-256' : 'Lưu cục bộ · IndexedDB'}</span>
          </div>
        </div>
      </aside>

      {/* Mobile Floating Bottom Bar (5 core items; Settings lives in mobile header) */}
      <nav
        aria-label="Điều hướng di động"
        className="fixed inset-x-3 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-40 flex justify-center lg:hidden"
      >
        <div className="flex w-full max-w-md items-center justify-between gap-1 rounded-full border border-black/10 bg-white/90 p-1.5 backdrop-blur-2xl dark:border-white/12 dark:bg-neutral-900/95">
          {MOBILE_NAV_OPTIONS.map((opt) => {
            const active = opt.value === activeTab
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => onTabChange(opt.value)}
                className={`flex h-10 flex-1 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-full text-[11px] font-medium transition ${
                  active
                    ? 'bg-[#007aff] text-white'
                    : 'text-neutral-500 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-white'
                }`}
              >
                <span className="[&_svg]:size-4">{opt.icon}</span>
                <span className="truncate">{opt.label}</span>
              </button>
            )
          })}
        </div>
      </nav>
    </>
  )
}

export function TopBar({
  activeTab,
  onTabChange,
  settings,
  onToggleTheme,
  onTogglePrivacy,
  onQuickSell,
  alertCount,
  canInstallPwa,
  onInstallPwa,
}: {
  activeTab: ActiveTab
  onTabChange: (tab: ActiveTab) => void
  settings: AppSettings
  onToggleTheme: () => void
  onTogglePrivacy: () => void
  onQuickSell: () => void
  alertCount: number
  canInstallPwa?: boolean
  onInstallPwa?: () => void
}) {
  return (
    <header className="z-30 shrink-0 border-b border-black/[0.06] bg-[#f5f5f7] pt-[env(safe-area-inset-top)] dark:border-white/[0.08] dark:bg-[#09090b]">
      <div className="flex h-16 w-full items-center justify-between gap-1.5 px-3 sm:gap-3 sm:px-6 lg:px-8">
        {/* Left: Brand on mobile, crisp section title on desktop */}
        <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={() => onTabChange('dashboard')}
            className="flex min-w-0 items-center gap-1.5 sm:gap-2 lg:hidden"
          >
            <BrandLogo size={28} />
            <span className="truncate text-[14px] font-semibold text-neutral-900 sm:text-[15px] dark:text-white">
              {settings.shopName || 'SellerHub'}
            </span>
            {alertCount > 0 && (
              <span className="inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-black/[0.07] px-1.5 text-[11px] font-semibold dark:bg-white/[0.12]">
                {alertCount}
              </span>
            )}
          </button>
          <span className="hidden text-sm font-semibold tracking-tight text-neutral-500 lg:inline dark:text-neutral-400">
            {TAB_TITLES[activeTab]}
          </span>
        </div>

        {/* Right: Only minimal core actions (Install PWA if available + Bán nhanh + Privacy + Theme) */}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
          {canInstallPwa && onInstallPwa && (
            <AppButton
              size="md"
              onClick={onInstallPwa}
              icon={<Download />}
              iconPosition="start"
              aria-label="Cài đặt ứng dụng PWA"
              className="lg:hidden px-2.5 text-xs sm:px-3"
            >
              <span className="hidden sm:inline">Cài app</span>
            </AppButton>
          )}
          <AppButton
            size="md"
            compactMobile
            variant="primary"
            aria-label="Bán nhanh"
            onClick={() => onQuickSell()}
            icon={<ArrowRight className="hidden sm:inline-flex" />}
            iconPosition="end"
          >
            Bán nhanh
          </AppButton>

          <AppButtonGroup aria-label="Tùy chỉnh hiển thị">
            <AppButtonGroupItem
              compactMobile
              onClick={onTogglePrivacy}
              aria-label={settings.privacyMode ? 'Tắt chế độ riêng tư' : 'Bật chế độ riêng tư'}
              title={settings.privacyMode ? 'Đang bật chế độ riêng tư' : 'Làm mờ số tiền & mật khẩu'}
              className={settings.privacyMode ? 'text-[#007aff]' : ''}
            >
              {settings.privacyMode ? <EyeOff /> : <Eye />}
            </AppButtonGroupItem>
            <AppButtonGroupSeparator />
            <AppButtonGroupItem
              compactMobile
              onClick={onToggleTheme}
              aria-label={settings.theme === 'dark' ? 'Chuyển sang giao diện Sáng' : 'Chuyển sang giao diện Tối'}
              title={settings.theme === 'dark' ? 'Chuyển sang Light' : 'Chuyển sang Dark'}
            >
              {settings.theme === 'dark' ? <Sun /> : <Moon />}
            </AppButtonGroupItem>
            <AppButtonGroupSeparator className="lg:hidden" />
            <AppButtonGroupItem
              compactMobile
              onClick={() => onTabChange('settings')}
              aria-label="Cài đặt"
              title="Cài đặt"
              className={`lg:hidden ${activeTab === 'settings' ? 'text-[#007aff]' : ''}`}
            >
              <Settings />
            </AppButtonGroupItem>
          </AppButtonGroup>
        </div>
      </div>
    </header>
  )
}
