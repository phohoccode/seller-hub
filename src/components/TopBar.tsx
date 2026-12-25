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
  { value: 'sales', label: 'Đơn hàng', icon: <ShieldCheck /> },
  { value: 'finance', label: 'Thu & Chi', icon: <Wallet /> },
  { value: 'settings', label: 'Cài đặt', icon: <Settings /> },
]

const MOBILE_NAV_OPTIONS: AppTabOption<ActiveTab>[] = NAV_OPTIONS.filter(
  (opt) => opt.value !== 'settings',
)

export function SidebarNav({
  activeTab,
  onTabChange,
  settings,
  onOpenBackup,
  cloudSync,
  canInstallPwa,
  onInstallPwa,
}: {
  activeTab: ActiveTab
  onTabChange: (tab: ActiveTab) => void
  settings: AppSettings
  onOpenBackup: () => void
  cloudSync: CloudSyncController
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
            className="flex cursor-pointer items-center gap-2.5 px-1.5 text-left transition-opacity hover:opacity-80"
          >
            <BrandLogo size={32} />
            <span className="truncate text-[15px] font-semibold tracking-tight text-neutral-900 dark:text-white">
              {settings.shopName || 'SellerHub'}
            </span>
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
              <span>Cài ứng dụng về máy</span>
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
                    ? 'Dữ liệu lệch · Chọn bản giữ'
                    : cloudSync.status === 'offline'
                      ? 'Mất mạng · Chờ kết nối'
                      : cloudSync.status === 'error'
                        ? 'Lỗi đồng bộ · Thử lại'
                        : syncTimeShort
                          ? `Đã đồng bộ · ${syncTimeShort}`
                          : 'Đám mây · Đã bật'}
              </span>
            </button>
            ) : backupOverdue ? (
              <button
                type="button"
                onClick={onOpenBackup}
                className="flex cursor-pointer items-center gap-2 rounded-xl px-2.5 py-2 text-left text-xs font-medium text-amber-600 transition hover:bg-amber-500/10 dark:text-amber-400"
              >
                <CloudAlert className="size-4 shrink-0" />
                <span>Chưa bật đồng bộ / sao lưu</span>
              </button>
            ) : (
              <div className="flex items-center gap-2 px-2.5 py-1 text-[11px] text-neutral-500 dark:text-neutral-400">
                <Database className="size-3.5 shrink-0 opacity-75" />
                <span>Lưu trên máy này</span>
              </div>
            )}
          </div>
      </aside>

      {/* Mobile Docked Full-Width iOS Tab Bar with Safe Area */}
      <nav
        aria-label="Điều hướng di động"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-black/[0.08] bg-white/92 px-1.5 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] backdrop-blur-2xl lg:hidden dark:border-white/[0.1] dark:bg-zinc-950/92"
      >
        <div className="mx-auto grid w-full max-w-xl grid-cols-5 gap-1">
          {MOBILE_NAV_OPTIONS.map((opt) => {
            const active = opt.value === activeTab
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => onTabChange(opt.value)}
                className={`flex h-12 min-w-0 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-xl px-1 text-[11px] font-medium transition outline-none focus-visible:ring-2 focus-visible:ring-[#007aff] ${
                  active
                    ? 'bg-[#007aff]/12 font-semibold text-[#007aff]'
                    : 'text-neutral-500 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-white'
                }`}
              >
                <span className="[&_svg]:size-[18px]">{opt.icon}</span>
                <span className="max-w-full truncate">{opt.label}</span>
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
  canInstallPwa,
  onInstallPwa,
}: {
  activeTab: ActiveTab
  onTabChange: (tab: ActiveTab) => void
  settings: AppSettings
  onToggleTheme: () => void
  onTogglePrivacy: () => void
  onQuickSell: () => void
  canInstallPwa?: boolean
  onInstallPwa?: () => void
}) {
  return (
    <header className="z-30 shrink-0 border-b border-black/[0.06] bg-[#f5f5f7] pt-[env(safe-area-inset-top)] dark:border-white/[0.08] dark:bg-[#09090b]">
      <div className="flex h-16 w-full items-center justify-between gap-1.5 px-3 sm:gap-3 sm:px-6 lg:px-8">
        {/* Left: Brand on mobile */}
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
          </button>
        </div>

        {/* Right: Only minimal core actions (Install PWA if available + Bán nhanh + Privacy + Theme) */}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
          {canInstallPwa && onInstallPwa && (
            <AppButton
              size="md"
              onClick={onInstallPwa}
              icon={<Download />}
              iconPosition="start"
              aria-label="Cài đặt ứng dụng về máy"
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
              title={settings.theme === 'dark' ? 'Chuyển sang giao diện Sáng' : 'Chuyển sang giao diện Tối'}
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
