import {
  ArrowUpRight,
  Check,
  Copy,
  Dices,
  Edit3,
  Eye,
  KeyRound,
  Layers,
  MoreHorizontal,
  Plus,
  Receipt,
  RefreshCw,
  RotateCcw,
  Search,
  SearchCheck,
  ShieldAlert,
  Sparkles,
  Trash2,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { LiveTotpRow } from '@/components/LiveTotpRow'
import {
  AppActionMenuTrigger,
  AppButton,
  AppButtonGroup,
  AppButtonGroupItem,
  AppButtonGroupSeparator,
  AppCheckbox,
  AppConfirmAlert,
  AppInput,
  AppMenu,
  AppMenuContent,
  AppMenuGroup,
  AppMenuGroupLabel,
  AppMenuItem,
  AppMenuItemIcon,
  AppMenuSeparator,
  AppMenuTrigger,
  AppPagination,
  AppPopover,
  AppPopoverContent,
  AppPopoverTitle,
  AppPopoverTrigger,
  AppSelect,
  PendingConfirmAlert,
  toast,
  usePagination,
  type ConfirmPrompt,
} from '@/components/ui'
import type {
  AppSettings,
  InventoryItem,
  MailEntry,
  ProductCategory,
} from '@/types/seller'
import { copyPasswordQuietly, generateStrongPassword } from '@/utils/password'
import {
  MAIL_PROVIDER_LABELS,
  type ResolvedMailInfo,
  formatDateVN,
  formatVND,
  getAssignmentSaleDate,
  getMailImportDate,
  getMailSaleDate,
  resolveMailViewState,
} from '@/utils/format'

type MailStatusFilter = 'all' | 'unused' | 'upgraded_ready' | 'sold' | 'faulty'

interface EnrichedMail {
  mail: MailEntry
  info: ResolvedMailInfo
}

export function MailView({
  mails,
  items,
  categories,
  settings,
  onOpenAdd,
  onOpenBulk,
  onOpenCheck,
  onOpenGet2FA,
  onEditMail,
  onOpenUpgrade,
  onOpenSellDirect,
  onSellLinkedItem,
  onConfirmLinkedPayment,
  onCancelUnpaidLinked,
  onConfirmDirectPayment,
  onCancelUnpaidDirect,
  onMarkFaultyBulk,
  onRestoreUnused,
  onDeleteMail,
  onBulkDeleteMails,
  onSyncFromInventory,
}: {
  mails: MailEntry[]
  items: InventoryItem[]
  categories: ProductCategory[]
  settings: AppSettings
  onOpenAdd: () => void
  onOpenBulk: () => void
  onOpenCheck: () => void
  onOpenGet2FA: (secret?: string, label?: string) => void
  onEditMail: (mail: MailEntry) => void
  onOpenUpgrade: (targetMails: MailEntry[]) => void
  onOpenSellDirect: (mail: MailEntry) => void
  onSellLinkedItem: (item: InventoryItem) => void
  onConfirmLinkedPayment: (itemId: string, assignmentId: string) => Promise<unknown>
  onCancelUnpaidLinked: (itemId: string, assignmentId: string) => Promise<void>
  onConfirmDirectPayment: (mailId: string) => Promise<unknown>
  onCancelUnpaidDirect: (mailId: string) => Promise<void>
  onMarkFaultyBulk: (ids: string[], reason: string) => Promise<void>
  onRestoreUnused: (id: string) => Promise<void>
  onDeleteMail: (id: string) => Promise<void>
  onBulkDeleteMails: (ids: string[]) => Promise<void>
  onSyncFromInventory: () => Promise<number>
}) {
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<MailStatusFilter>('all')
  const [planFilter, setPlanFilter] = useState<string>('all')
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [copiedKey, setCopiedKey] = useState<string | null>(null)
  const [syncing, setSyncing] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<
    { type: 'single'; mail: MailEntry } | { type: 'bulk'; mails: MailEntry[] } | null
  >(null)
  const [pendingConfirm, setPendingConfirm] = useState<ConfirmPrompt | null>(null)

  const blurClass = settings.privacyMode ? 'privacy-blur' : ''

  const itemsById = useMemo(() => new Map(items.map((i) => [i.id, i])), [items])
  const itemsByEmail = useMemo(
    () =>
      new Map(
        items
          .filter((i) => i.kind === 'account' && i.email)
          .map((i) => [i.email!.trim().toLowerCase(), i]),
      ),
    [items],
  )
  const catMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories])
  const accountCategories = useMemo(
    () => categories.filter((c) => c.kind === 'account'),
    [categories],
  )

  const enriched = useMemo<EnrichedMail[]>(
    () =>
      mails.map((mail) => ({
        mail,
        info: resolveMailViewState(mail, itemsById, itemsByEmail, catMap),
      })),
    [mails, itemsById, itemsByEmail, catMap],
  )

  const unsyncedAccountCount = useMemo(() => {
    const mailEmails = new Set(mails.map((m) => m.email.trim().toLowerCase()))
    const seenAcc = new Set<string>()
    let count = 0
    for (const it of items) {
      if (it.kind !== 'account' || !it.email) continue
      const norm = it.email.trim().toLowerCase()
      if (seenAcc.has(norm)) continue
      seenAcc.add(norm)
      if (!mailEmails.has(norm)) count++
    }
    return count
  }, [mails, items])

  const counts = useMemo(() => {
    let unused = 0
    let upgradedReady = 0
    let sold = 0
    let unpaid = 0
    let faulty = 0
    for (const { info } of enriched) {
      if (info.state === 'unused') unused++
      else if (info.state === 'upgraded_ready') upgradedReady++
      else if (info.state === 'faulty') faulty++
      else if (info.isSold) {
        sold++
        if (info.isUnpaid) unpaid++
      }
    }
    return { all: enriched.length, unused, upgradedReady, sold, unpaid, faulty }
  }, [enriched])

  const planOptions = useMemo(
    () => [
      { value: 'all', label: 'Tất cả gói' },
      ...accountCategories.map((c) => ({
        value: c.id,
        label: c.name,
      })),
      { value: 'direct_sold', label: 'Mail bán lẻ' },
    ],
    [accountCategories],
  )

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return enriched.filter(({ mail, info }) => {
      if (statusFilter === 'unused' && info.state !== 'unused') return false
      if (statusFilter === 'upgraded_ready' && info.state !== 'upgraded_ready') return false
      if (statusFilter === 'sold' && !info.isSold) return false
      if (statusFilter === 'faulty' && info.state !== 'faulty') return false

      if (planFilter === 'direct_sold' && info.state !== 'sold_direct' && info.state !== 'unpaid_direct') {
        return false
      } else if (
        planFilter !== 'all' &&
        planFilter !== 'direct_sold' &&
        info.linkedCategory?.id !== planFilter
      ) {
        return false
      }

      if (!q) return true
      const hay = [
        mail.email,
        mail.recoveryEmail,
        mail.source,
        mail.note,
        mail.faultReason,
        info.linkedItem?.faultReason,
        MAIL_PROVIDER_LABELS[mail.provider],
        info.linkedCategory?.name,
        info.customerName,
        info.customerContact,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
      return hay.includes(q)
    })
  }, [enriched, statusFilter, planFilter, search])

  const pagination = usePagination(
    filtered,
    `${statusFilter}|${planFilter}|${search}`,
  )
  const pagedMails = pagination.pagedItems

  const allPageSelected =
    pagedMails.length > 0 && pagedMails.every(({ mail }) => selectedIds.has(mail.id))

  const toggleSelectAll = (checked: boolean) => {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      for (const { mail } of pagedMails) {
        if (checked) next.add(mail.id)
        else next.delete(mail.id)
      }
      return next
    })
  }

  const toggleRow = (id: string, checked: boolean) => {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (checked) next.add(id)
      else next.delete(id)
      return next
    })
  }

  const selectedEntries = useMemo(
    () => enriched.filter(({ mail }) => selectedIds.has(mail.id)),
    [enriched, selectedIds],
  )
  const selectedUnusedMails = useMemo(
    () => selectedEntries.filter(({ info }) => info.state === 'unused').map(({ mail }) => mail),
    [selectedEntries],
  )

  const requestConfirmLinkedPayment = (info: ResolvedMailInfo) => {
    if (!info.linkedItem || !info.activeAssignment) return
    const itemId = info.linkedItem.id
    const assignment = info.activeAssignment
    setPendingConfirm({
      title: 'Xác nhận đã thu tiền?',
      description: (
        <>
          Xác nhận đã thu{' '}
          <span className="font-mono font-semibold text-neutral-900 dark:text-white">
            {formatVND(assignment.soldPrice)}
          </span>{' '}
          từ khách <b>{assignment.customerName}</b> và ghi vào Doanh thu hôm nay?
        </>
      ),
      confirmLabel: `Thu ${formatVND(assignment.soldPrice)}`,
      confirmVariant: 'solid',
      onConfirm: async () => {
        await onConfirmLinkedPayment(itemId, assignment.id)
        toast.success(`Đã xác nhận thu tiền · +${formatVND(assignment.soldPrice)}`)
      },
    })
  }

  const requestConfirmDirectPayment = (mail: MailEntry) => {
    const price = mail.directSoldPrice ?? 0
    setPendingConfirm({
      title: 'Xác nhận đã thu tiền mail lẻ?',
      description: (
        <>
          Xác nhận đã thu{' '}
          <span className="font-mono font-semibold text-neutral-900 dark:text-white">
            {formatVND(price)}
          </span>{' '}
          cho mail <span className="font-mono">{mail.email}</span>
          {mail.directCustomerName ? (
            <>
              {' '}
              (khách <b>{mail.directCustomerName}</b>)
            </>
          ) : null}{' '}
          và ghi vào Doanh thu hôm nay?
        </>
      ),
      confirmLabel: `Thu ${formatVND(price)}`,
      confirmVariant: 'solid',
      onConfirm: async () => {
        await onConfirmDirectPayment(mail.id)
        toast.success(`Đã thu ${formatVND(price)} vào Doanh thu hôm nay.`)
      },
    })
  }

  const requestCancelUnpaidLinked = (info: ResolvedMailInfo) => {
    if (!info.linkedItem || !info.activeAssignment) return
    const linkedItem = info.linkedItem
    const assignment = info.activeAssignment
    setPendingConfirm({
      title: 'Thu hồi tài khoản về kho?',
      description: (
        <>
          Hủy đơn chờ thanh toán của <b>{assignment.customerName}</b>?{' '}
          {linkedItem.status === 'faulty'
            ? 'Tài khoản vẫn giữ nguyên trạng thái Bị lỗi.'
            : 'Tài khoản sẽ trở về trạng thái Sẵn sàng trong kho.'}
        </>
      ),
      confirmLabel: 'Thu hồi về kho',
      confirmVariant: 'destructive',
      onConfirm: async () => {
        await onCancelUnpaidLinked(linkedItem.id, assignment.id)
        toast.success(
          linkedItem.status === 'faulty'
            ? 'Đã thu hồi đơn (tài khoản giữ trạng thái Bị lỗi).'
            : 'Đã thu hồi tài khoản về trạng thái Sẵn sàng.',
        )
      },
    })
  }

  const requestCancelUnpaidDirect = (mail: MailEntry) => {
    setPendingConfirm({
      title: 'Thu hồi mail về Chưa sử dụng?',
      description: (
        <>
          Hủy đơn bán lẻ chờ thanh toán cho{' '}
          <span className="font-mono font-semibold text-neutral-900 dark:text-white">
            {mail.email}
          </span>{' '}
          và đưa mail về lại Chưa sử dụng?
        </>
      ),
      confirmLabel: 'Thu hồi',
      confirmVariant: 'destructive',
      onConfirm: async () => {
        await onCancelUnpaidDirect(mail.id)
        toast.success('Đã thu hồi mail về Chưa sử dụng.')
      },
    })
  }

  const requestRestoreUnused = (mail: MailEntry) => {
    setPendingConfirm({
      title: 'Khôi phục mail?',
      description: (
        <>
          Gỡ đánh dấu lỗi cho{' '}
          <span className="font-mono font-semibold text-neutral-900 dark:text-white">
            {mail.email}
          </span>{' '}
          và đồng bộ mở khóa tài khoản liên kết (nếu có)?
        </>
      ),
      confirmLabel: 'Khôi phục',
      confirmVariant: 'solid',
      onConfirm: async () => {
        await onRestoreUnused(mail.id)
        toast.success('Đã khôi phục mail.')
      },
    })
  }

  const requestMarkFaulty = (targets: MailEntry[], clearSelection = false) => {
    if (targets.length === 0) return
    const isSingle = targets.length === 1
    setPendingConfirm({
      title: isSingle ? 'Báo lỗi / Khóa mail này?' : `Báo lỗi ${targets.length} mail đã chọn?`,
      description: isSingle ? (
        <>
          Đánh dấu{' '}
          <span className="font-mono font-semibold text-neutral-900 dark:text-white">
            {targets[0].email}
          </span>{' '}
          là Bị lỗi / Khóa? Tài khoản liên kết bên Kho hàng (nếu có) cũng sẽ tự động khóa không cho
          bán.
        </>
      ) : (
        <>
          Đánh dấu lỗi cho <b>{targets.length}</b> mail đã chọn (tự động đồng bộ khóa sang Kho hàng
          nếu có liên kết)?
        </>
      ),
      confirmLabel: isSingle ? 'Báo lỗi / Khóa' : `Báo lỗi (${targets.length})`,
      confirmVariant: 'destructive',
      onConfirm: async () => {
        await onMarkFaultyBulk(
          targets.map((m) => m.id),
          isSingle ? 'Mail lỗi / bị khóa' : 'Đánh dấu lỗi hàng loạt',
        )
        if (clearSelection) setSelectedIds(new Set())
        toast.success(isSingle ? 'Đã đánh dấu mail lỗi.' : `Đã báo lỗi ${targets.length} mail.`)
      },
    })
  }

  const copyText = async (key: string, value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value)
      setCopiedKey(key)
      toast.success(`Đã sao chép ${label}.`)
      setTimeout(() => setCopiedKey(null), 1500)
    } catch {
      toast.error('Không thể tự động sao chép.')
    }
  }

  const handleSyncInventory = async () => {
    setSyncing(true)
    try {
      const synced = await onSyncFromInventory()
      toast.success(
        synced > 0
          ? `Đã đồng bộ ${synced} tài khoản từ Kho hàng sang Kho Mail.`
          : 'Tất cả tài khoản trong Kho hàng đã được đồng bộ.',
      )
    } finally {
      setSyncing(false)
    }
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-neutral-900 sm:text-[28px] dark:text-white">
            Kho Mail
          </h1>
          <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
            {counts.all} mail
          </p>
        </div>

        <div className="flex flex-nowrap items-center gap-2 md:gap-2.5">
          <AppMenu>
            <AppActionMenuTrigger label="Thao tác" size="responsive" />
            <AppMenuContent align="end">
              <AppMenuGroup>
                <AppMenuGroupLabel>Công cụ</AppMenuGroupLabel>
                <AppMenuItem onSelect={() => onOpenGet2FA()}>
                  <AppMenuItemIcon>
                    <KeyRound />
                  </AppMenuItemIcon>
                  <span>Lấy mã 2FA (6 số)</span>
                </AppMenuItem>
                <AppMenuItem
                  onSelect={async () => {
                    const pw = generateStrongPassword(18)
                    const copied = await copyPasswordQuietly(pw)
                    toast.success(
                      copied ? `Đã tạo & copy pass: ${pw}` : `Đã tạo mật khẩu: ${pw}`,
                    )
                  }}
                >
                  <AppMenuItemIcon>
                    <Dices />
                  </AppMenuItemIcon>
                  <span>Tạo mật khẩu mạnh (18 ký tự)</span>
                </AppMenuItem>
                <AppMenuItem onSelect={onOpenCheck}>
                  <AppMenuItemIcon>
                    <SearchCheck />
                  </AppMenuItemIcon>
                  <span>Kiểm tra nhanh danh sách Mail</span>
                </AppMenuItem>
              </AppMenuGroup>
              <AppMenuSeparator />
              <AppMenuGroup>
                <AppMenuGroupLabel>Kho & Dữ liệu</AppMenuGroupLabel>
                <AppMenuItem onSelect={onOpenBulk}>
                  <AppMenuItemIcon>
                    <Layers />
                  </AppMenuItemIcon>
                  <span>Nhập lô Mail hàng loạt</span>
                </AppMenuItem>
              </AppMenuGroup>
            </AppMenuContent>
          </AppMenu>

          <AppButton
            size="responsive"
            variant="primary"
            onClick={onOpenAdd}
            icon={<Plus />}
            iconPosition="start"
          >
            Thêm Mail
          </AppButton>
        </div>
      </div>

      {/* Flat Sync Reminder Strip */}
      {unsyncedAccountCount > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-y border-[#007aff]/20 bg-[#007aff]/[0.04] px-3 py-2.5 text-xs dark:border-[#007aff]/25 dark:bg-[#007aff]/[0.07]">
          <span className="text-neutral-700 dark:text-neutral-200">
            Phát hiện <b>{unsyncedAccountCount}</b> tài khoản bên Kho hàng chưa được lưu trong Kho Mail.
          </span>
          <AppButton
            size="sm"
            variant="primary"
            disabled={syncing}
            onClick={handleSyncInventory}
            icon={<RefreshCw />}
            iconPosition="start"
          >
            {syncing ? 'Đang đồng bộ...' : `Đồng bộ (${unsyncedAccountCount})`}
          </AppButton>
        </div>
      )}

      {/* Search & Filters */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <AppInput
          surface="page"
          value={search}
          onValueChange={setSearch}
          placeholder="Tìm email, mail khôi phục, khách hàng, nguồn nhập..."
          clearLabel="Xóa"
          start={<Search />}
          className="w-full lg:w-88"
        />

        <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
          <div className="min-w-0 w-full sm:w-64">
            <AppSelect
              surface="page"
              options={planOptions}
              value={planFilter}
              onValueChange={(v) => v && setPlanFilter(v)}
            />
          </div>
          <div className="min-w-0 w-full sm:w-52">
            <AppSelect
              surface="page"
              value={statusFilter}
              onValueChange={(v) => v && setStatusFilter(v as MailStatusFilter)}
              options={[
                { value: 'all', label: `Mọi trạng thái (${counts.all})` },
                { value: 'unused', label: `Chưa dùng (${counts.unused})` },
                { value: 'upgraded_ready', label: `Đã lên gói (${counts.upgradedReady})` },
                { value: 'sold', label: `Đã bán (${counts.sold})` },
                { value: 'faulty', label: `Lỗi (${counts.faulty})` },
              ]}
            />
          </div>
        </div>
      </div>

      {/* Flat Batch Action Strip */}
      {selectedEntries.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-y border-[#007aff]/20 bg-[#007aff]/[0.05] px-3 py-2.5 dark:border-[#007aff]/25 dark:bg-[#007aff]/[0.08]">
          <span className="text-sm font-medium">
            Đã chọn <span className="font-semibold text-[#007aff]">{selectedEntries.length}</span> mail
            {selectedUnusedMails.length > 0
              ? ` (${selectedUnusedMails.length} chưa dùng)`
              : ''}
          </span>
          <div className="flex flex-wrap items-center gap-2">
            {selectedUnusedMails.length > 0 && (
              <AppButton
                size="md"
                variant="primary"
                onClick={() => {
                  onOpenUpgrade(selectedUnusedMails)
                  setSelectedIds(new Set())
                }}
                icon={<Sparkles />}
                iconPosition="start"
              >
                Lên gói ({selectedUnusedMails.length})
              </AppButton>
            )}

            <AppButton
              size="md"
              onClick={() =>
                requestMarkFaulty(
                  selectedEntries.map((s) => s.mail),
                  true,
                )
              }
              icon={<ShieldAlert />}
              iconPosition="start"
            >
              Báo lỗi ({selectedEntries.length})
            </AppButton>

            <AppButton
              size="md"
              onClick={() =>
                setDeleteTarget({
                  type: 'bulk',
                  mails: selectedEntries.map((s) => s.mail),
                })
              }
              icon={<Trash2 />}
              iconPosition="start"
              className="text-rose-600 dark:text-rose-400"
            >
              Xóa ({selectedEntries.length})
            </AppButton>

            <button
              type="button"
              onClick={() => setSelectedIds(new Set())}
              className="h-10 cursor-pointer px-3 text-sm font-medium opacity-65 transition hover:opacity-100"
            >
              Bỏ chọn
            </button>
          </div>
        </div>
      )}

      {/* Mobile Stacked Cards + Desktop Table */}
      {filtered.length === 0 ? (
        <div className="border-y border-black/[0.07] py-14 text-center dark:border-white/[0.08]">
          <p className="text-sm font-medium text-neutral-600 dark:text-neutral-300">
            Không có mail nào khớp bộ lọc.
          </p>
          <p className="mt-1 text-xs text-neutral-500">
            Thử đổi bộ lọc hoặc bấm Thêm Mail / Nhập lô để lưu mail gốc.
          </p>
        </div>
      ) : (
        <>
          {/* Mobile Cards (< md) */}
          <div className="flex flex-col gap-2.5 md:hidden">
            <div className="flex items-center justify-between px-1 py-0.5">
              <AppCheckbox
                checked={allPageSelected}
                onChange={toggleSelectAll}
                label={`Chọn tất cả (${pagedMails.length})`}
              />
            </div>

            {pagedMails.map(({ mail, info }) => {
              const isSelected = selectedIds.has(mail.id)

              return (
                <div
                  key={mail.id}
                  className={`flex flex-col gap-2.5 rounded-2xl border p-3.5 transition-colors ${
                    isSelected
                      ? 'border-[#007aff]/40 bg-[#e8f1ff]/65 dark:border-[#007aff]/50 dark:bg-[#0e1b2e]/80'
                      : 'border-black/[0.08] bg-white dark:border-white/[0.1] dark:bg-[#141417]'
                  }`}
                >
                  {/* Top row */}
                  <div className="flex items-center gap-2">
                    <AppCheckbox
                      checked={isSelected}
                      onChange={(checked) => toggleRow(mail.id, checked)}
                    />
                    <span className={`min-w-0 flex-1 truncate font-mono text-[13px] font-semibold text-neutral-900 dark:text-white ${blurClass}`}>
                      {mail.email}
                    </span>
                    <button
                      type="button"
                      onClick={() => copyText(`${mail.id}-m-email`, mail.email, 'Email')}
                      title="Sao chép email"
                      className="shrink-0 cursor-pointer rounded p-1 text-neutral-400 transition hover:text-neutral-900 dark:hover:text-white"
                    >
                      {copiedKey === `${mail.id}-m-email` ? (
                        <Check className="size-3.5 text-emerald-500" />
                      ) : (
                        <Copy className="size-3.5" />
                      )}
                    </button>

                    <AppPopover>
                      <AppPopoverTrigger className="inline-flex h-7 shrink-0 cursor-pointer items-center gap-1 rounded-full border border-black/[0.08] bg-black/[0.03] px-2.5 text-xs font-medium text-neutral-700 transition-colors hover:bg-neutral-100 outline-none focus-visible:ring-2 focus-visible:ring-[#007aff] dark:border-white/[0.12] dark:bg-white/[0.06] dark:text-neutral-200 dark:hover:bg-zinc-800">
                        <Eye className="size-3.5" />
                        <span>Xem</span>
                      </AppPopoverTrigger>
                      <AppPopoverContent
                        side="bottom"
                        align="end"
                        sideOffset={6}
                        className="w-[min(25rem,calc(100vw-2rem))] space-y-2.5"
                      >
                        <AppPopoverTitle>Chi tiết Mail gốc</AppPopoverTitle>
                        <div className="space-y-2 text-xs">
                          <div className="flex items-center justify-between gap-3 rounded-xl bg-black/[0.04] px-3 py-2 dark:bg-white/[0.06]">
                            <span className="shrink-0 opacity-65">Email</span>
                            <button
                              type="button"
                              onClick={() => copyText(`${mail.id}-m-pe`, mail.email, 'Email')}
                              className={`min-w-0 truncate cursor-pointer font-mono font-medium hover:text-[#007aff] ${blurClass}`}
                            >
                              {mail.email}
                            </button>
                          </div>
                          <div className="flex items-center justify-between gap-3 rounded-xl bg-black/[0.04] px-3 py-2 dark:bg-white/[0.06]">
                            <span className="shrink-0 opacity-65">Mật khẩu</span>
                            <button
                              type="button"
                              onClick={() =>
                                mail.password && copyText(`${mail.id}-m-pp`, mail.password, 'Mật khẩu')
                              }
                              className={`min-w-0 truncate cursor-pointer font-mono font-medium hover:text-[#007aff] ${blurClass}`}
                            >
                              {mail.password || '—'}
                            </button>
                          </div>
                          {mail.twoFactor && (
                            <>
                              <div className="flex items-center justify-between gap-3 rounded-xl bg-black/[0.04] px-3 py-2 dark:bg-white/[0.06]">
                                <span className="shrink-0 opacity-65">2FA</span>
                                <button
                                  type="button"
                                  onClick={() => copyText(`${mail.id}-m-2fa`, mail.twoFactor!, '2FA')}
                                  className={`min-w-0 truncate cursor-pointer font-mono font-medium hover:text-[#007aff] ${blurClass}`}
                                >
                                  {mail.twoFactor}
                                </button>
                              </div>
                              <LiveTotpRow secret={mail.twoFactor} blurClass={blurClass} />
                            </>
                          )}
                          {mail.recoveryEmail && (
                            <div className="flex items-center justify-between gap-3 rounded-xl bg-black/[0.04] px-3 py-2 dark:bg-white/[0.06]">
                              <span className="shrink-0 opacity-65">Khôi phục</span>
                              <span className="min-w-0 truncate font-mono">{mail.recoveryEmail}</span>
                            </div>
                          )}
                          <div className="space-y-1 border-t border-black/[0.06] pt-2 text-[11px] opacity-75 dark:border-white/[0.08]">
                            <div>
                              Loại: {MAIL_PROVIDER_LABELS[mail.provider]} · Nhập:{' '}
                              {formatDateVN(getMailImportDate(mail))}
                              {info.activeAssignment
                                ? ` · Xuất: ${formatDateVN(getAssignmentSaleDate(info.activeAssignment))}`
                                : info.isSold
                                  ? ` · Xuất: ${formatDateVN(getMailSaleDate(mail))}`
                                  : mail.upgradedAt
                                    ? ` · Lên gói ${formatDateVN(mail.upgradedAt)}`
                                    : ''}
                            </div>
                            {mail.upgradeCost !== undefined && mail.upgradeCost > 0 && (
                              <div className={`font-mono ${blurClass}`}>
                                Vốn mail {formatVND(mail.costPrice)} + Phí nâng {formatVND(mail.upgradeCost)}
                              </div>
                            )}
                            {mail.note && (
                              <div className="break-words [overflow-wrap:anywhere]">Ghi chú: {mail.note}</div>
                            )}
                          </div>
                        </div>
                      </AppPopoverContent>
                    </AppPopover>

                    {mail.twoFactor && (
                      <span className="inline-flex h-5 shrink-0 items-center rounded-full bg-[#007aff]/10 px-2 text-[10px] font-semibold text-[#007aff]">
                        2FA
                      </span>
                    )}
                  </div>

                  {/* Status + Package + Customer + Cost */}
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`inline-flex shrink-0 items-center whitespace-nowrap rounded-full border px-2 py-0.5 text-[11px] font-semibold ${info.badgeClass}`}
                      >
                        {info.statusLabel}
                      </span>
                      {(info.linkedCategory || info.customerName || info.state === 'sold_direct' || info.state === 'unpaid_direct') && (
                        <span className="font-medium text-neutral-700 dark:text-neutral-300">
                          {info.linkedCategory?.name ?? 'Mail lẻ'}
                          {info.customerName ? ` · ${info.customerName}` : ''}
                        </span>
                      )}
                    </div>
                    <span className={`font-mono font-semibold text-neutral-900 dark:text-white ${blurClass}`}>
                      {formatVND(mail.costPrice + (mail.upgradeCost ?? 0))}
                    </span>
                  </div>

                  {(mail.source || mail.faultReason || info.linkedItem?.faultReason) && (
                    <div className="flex flex-wrap items-center gap-x-1.5 text-xs text-neutral-500 dark:text-neutral-400">
                      {mail.source && <span>{mail.source}</span>}
                      {(mail.faultReason || info.linkedItem?.faultReason) && (
                        <span className="font-medium text-rose-500">
                          {mail.source ? '· ' : ''}
                          {mail.faultReason || info.linkedItem?.faultReason}
                        </span>
                      )}
                    </div>
                  )}

                  {/* Bottom action row */}
                  <div className="flex items-center justify-end border-t border-black/[0.06] pt-2.5 dark:border-white/[0.08]">
                    <AppMenu>
                      <AppButtonGroup aria-label="Thao tác Mail">
                        {info.state === 'unused' && (
                          <AppButtonGroupItem
                            onClick={() => onOpenUpgrade([mail])}
                            className="gap-1.5 px-3 text-[#007aff]"
                          >
                            <Sparkles />
                            <span>Lên gói</span>
                          </AppButtonGroupItem>
                        )}
                        {info.state === 'upgraded_ready' && info.linkedItem && (
                          <AppButtonGroupItem
                            onClick={() => onSellLinkedItem(info.linkedItem!)}
                            className="gap-1.5 px-3 text-[#007aff]"
                          >
                            <Receipt />
                            <span>Bán tài khoản</span>
                          </AppButtonGroupItem>
                        )}
                        {info.state === 'unpaid_upgraded' && info.linkedItem && info.activeAssignment && (
                          <AppButtonGroupItem
                            onClick={() => requestConfirmLinkedPayment(info)}
                            className="gap-1.5 px-3 text-emerald-600 dark:text-emerald-400"
                          >
                            <Check />
                            <span>Đã thu tiền</span>
                          </AppButtonGroupItem>
                        )}
                        {info.state === 'unpaid_direct' && (
                          <AppButtonGroupItem
                            onClick={() => requestConfirmDirectPayment(mail)}
                            className="gap-1.5 px-3 text-emerald-600 dark:text-emerald-400"
                          >
                            <Check />
                            <span>Đã thu tiền</span>
                          </AppButtonGroupItem>
                        )}
                        {(info.state === 'sold_upgraded' || info.state === 'sold_direct') && (
                          <AppButtonGroupItem
                            onClick={() => copyText(`${mail.id}-m-row`, mail.email, 'Email')}
                            className="gap-1.5 px-3"
                          >
                            <Copy />
                            <span>Copy mail</span>
                          </AppButtonGroupItem>
                        )}
                        {info.state === 'faulty' && (
                          <AppButtonGroupItem
                            onClick={() => requestRestoreUnused(mail)}
                            className="gap-1.5 px-3"
                          >
                            <RotateCcw />
                            <span>Khôi phục</span>
                          </AppButtonGroupItem>
                        )}
                        <AppButtonGroupSeparator />
                        <AppMenuTrigger
                          render={
                            <AppButtonGroupItem aria-label="Thêm thao tác mail">
                              <MoreHorizontal />
                            </AppButtonGroupItem>
                          }
                        />
                      </AppButtonGroup>

                      <AppMenuContent align="end">
                        {info.state === 'unused' && (
                          <>
                            <AppMenuItem onSelect={() => onOpenSellDirect(mail)}>
                              <AppMenuItemIcon>
                                <ArrowUpRight />
                              </AppMenuItemIcon>
                              <span>Bán mail lẻ (chưa lên gói)</span>
                            </AppMenuItem>
                            <AppMenuSeparator />
                          </>
                        )}
                        {info.state === 'unpaid_upgraded' && info.linkedItem && info.activeAssignment && (
                          <>
                            <AppMenuItem onSelect={() => requestCancelUnpaidLinked(info)}>
                              <AppMenuItemIcon>
                                <RotateCcw />
                              </AppMenuItemIcon>
                              <span>Thu hồi tài khoản về kho</span>
                            </AppMenuItem>
                            <AppMenuSeparator />
                          </>
                        )}
                        {info.state === 'unpaid_direct' && (
                          <>
                            <AppMenuItem onSelect={() => requestCancelUnpaidDirect(mail)}>
                              <AppMenuItemIcon>
                                <RotateCcw />
                              </AppMenuItemIcon>
                              <span>Thu hồi về Chưa sử dụng</span>
                            </AppMenuItem>
                            <AppMenuSeparator />
                          </>
                        )}
                        <AppMenuItem onSelect={() => onEditMail(mail)}>
                          <AppMenuItemIcon>
                            <Edit3 />
                          </AppMenuItemIcon>
                          <span>Chỉnh sửa thông tin</span>
                        </AppMenuItem>
                        {info.state !== 'faulty' && (
                          <AppMenuItem onSelect={() => requestMarkFaulty([mail])}>
                            <AppMenuItemIcon>
                              <ShieldAlert />
                            </AppMenuItemIcon>
                            <span>Báo lỗi / Khóa</span>
                          </AppMenuItem>
                        )}
                        <AppMenuSeparator />
                        <AppMenuItem
                          destructive
                          onSelect={() => setDeleteTarget({ type: 'single', mail })}
                        >
                          <AppMenuItemIcon>
                            <Trash2 />
                          </AppMenuItemIcon>
                          <span>Xóa khỏi Kho Mail</span>
                        </AppMenuItem>
                      </AppMenuContent>
                    </AppMenu>
                  </div>
                </div>
              )
            })}
          </div>

          {/* Desktop Table (>= md) */}
          <div className="hidden overflow-x-auto border-y border-black/[0.07] md:block dark:border-white/[0.08]">
          <table className="w-full min-w-[680px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-black/[0.06] text-[11px] font-semibold uppercase tracking-wider text-neutral-500 dark:border-white/[0.08] dark:text-neutral-400">
                <th className="w-8 py-2.5 pl-1 pr-1.5">
                  <AppCheckbox checked={allPageSelected} onChange={toggleSelectAll} />
                </th>
                <th className="py-2.5 pr-3">Địa chỉ Mail</th>
                <th className="py-2.5 pr-3">Trạng thái & Gói</th>
                <th className="py-2.5 pr-3 text-right">Vốn</th>
                <th className="py-2.5 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/[0.06] dark:divide-white/[0.07]">
              {pagedMails.map(({ mail, info }) => {
                const isSelected = selectedIds.has(mail.id)

                return (
                  <tr
                    key={mail.id}
                    className={`transition-colors ${
                      isSelected
                        ? 'bg-[#e8f1ff] dark:bg-[#0e1b2e]'
                        : 'hover:bg-black/[0.025] dark:hover:bg-white/[0.03]'
                    }`}
                  >
                    <td className="py-3 pl-1 pr-1.5 align-middle">
                      <AppCheckbox
                        checked={isSelected}
                        onChange={(checked) => toggleRow(mail.id, checked)}
                      />
                    </td>

                    <td className="py-3 pr-3 align-middle">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`max-w-[165px] truncate font-mono text-[13px] font-medium text-neutral-900 sm:max-w-[220px] xl:max-w-[270px] dark:text-white ${blurClass}`}
                        >
                          {mail.email}
                        </span>
                        <button
                          type="button"
                          onClick={() => copyText(`${mail.id}-em`, mail.email, 'Email')}
                          title="Copy email"
                          className="cursor-pointer rounded p-1 text-neutral-400 transition hover:text-neutral-900 dark:hover:text-white"
                        >
                          {copiedKey === `${mail.id}-em` ? (
                            <Check className="size-3.5 text-emerald-500" />
                          ) : (
                            <Copy className="size-3.5" />
                          )}
                        </button>

                        <AppPopover>
                          <AppPopoverTrigger className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-full border border-black/[0.08] bg-white px-2.5 text-xs font-medium text-neutral-700 transition-colors hover:bg-neutral-100 outline-none focus-visible:ring-2 focus-visible:ring-[#007aff] dark:border-white/[0.12] dark:bg-zinc-900 dark:text-neutral-200 dark:hover:bg-zinc-800">
                            <Eye className="size-3.5" />
                            <span>Xem</span>
                          </AppPopoverTrigger>
                          <AppPopoverContent
                            side="bottom"
                            align="start"
                            sideOffset={6}
                            className="w-[min(25rem,calc(100vw-2rem))] space-y-2.5"
                          >
                            <AppPopoverTitle>Chi tiết Mail gốc</AppPopoverTitle>
                            <div className="space-y-2 text-xs">
                              <div className="flex items-center justify-between gap-3 rounded-xl bg-black/[0.04] px-3 py-2 dark:bg-white/[0.06]">
                                <span className="shrink-0 opacity-65">Email</span>
                                <button
                                  type="button"
                                  onClick={() => copyText(`${mail.id}-pe`, mail.email, 'Email')}
                                  className={`min-w-0 truncate cursor-pointer font-mono font-medium hover:text-[#007aff] ${blurClass}`}
                                >
                                  {mail.email}
                                </button>
                              </div>
                              <div className="flex items-center justify-between gap-3 rounded-xl bg-black/[0.04] px-3 py-2 dark:bg-white/[0.06]">
                                <span className="shrink-0 opacity-65">Mật khẩu</span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    mail.password && copyText(`${mail.id}-pp`, mail.password, 'Mật khẩu')
                                  }
                                  className={`min-w-0 truncate cursor-pointer font-mono font-medium hover:text-[#007aff] ${blurClass}`}
                                >
                                  {mail.password || '—'}
                                </button>
                              </div>
                              {mail.twoFactor && (
                                <>
                                  <div className="flex items-center justify-between gap-3 rounded-xl bg-black/[0.04] px-3 py-2 dark:bg-white/[0.06]">
                                    <span className="shrink-0 opacity-65">2FA</span>
                                    <button
                                      type="button"
                                      onClick={() => copyText(`${mail.id}-2fa`, mail.twoFactor!, '2FA')}
                                      className={`min-w-0 truncate cursor-pointer font-mono font-medium hover:text-[#007aff] ${blurClass}`}
                                    >
                                      {mail.twoFactor}
                                    </button>
                                  </div>
                                  <LiveTotpRow
                                    secret={mail.twoFactor}
                                    blurClass={blurClass}
                                  />
                                </>
                              )}
                              {mail.recoveryEmail && (
                                <div className="flex items-center justify-between gap-3 rounded-xl bg-black/[0.04] px-3 py-2 dark:bg-white/[0.06]">
                                  <span className="shrink-0 opacity-65">Khôi phục</span>
                                  <span className="min-w-0 truncate font-mono">{mail.recoveryEmail}</span>
                                </div>
                              )}
                              <div className="space-y-1 border-t border-black/[0.06] pt-2 text-[11px] opacity-75 dark:border-white/[0.08]">
                                <div>
                                  Loại: {MAIL_PROVIDER_LABELS[mail.provider]} · Nhập:{' '}
                                  {formatDateVN(getMailImportDate(mail))}
                                  {info.activeAssignment
                                    ? ` · Xuất: ${formatDateVN(getAssignmentSaleDate(info.activeAssignment))}`
                                    : info.isSold
                                      ? ` · Xuất: ${formatDateVN(getMailSaleDate(mail))}`
                                      : mail.upgradedAt
                                        ? ` · Lên gói ${formatDateVN(mail.upgradedAt)}`
                                        : ''}
                                </div>
                                {mail.upgradeCost !== undefined && mail.upgradeCost > 0 && (
                                  <div className={`font-mono ${blurClass}`}>
                                    Vốn mail {formatVND(mail.costPrice)} + Phí nâng {formatVND(mail.upgradeCost)}
                                  </div>
                                )}
                                {mail.note && (
                                  <div className="break-words [overflow-wrap:anywhere]">
                                    Ghi chú: {mail.note}
                                  </div>
                                )}
                              </div>
                            </div>
                          </AppPopoverContent>
                        </AppPopover>

                        {mail.twoFactor && (
                          <span className="inline-flex h-5 shrink-0 items-center rounded-full bg-[#007aff]/10 px-2 text-[10px] font-semibold text-[#007aff]">
                            2FA
                          </span>
                        )}
                      </div>

                      {(mail.source || mail.faultReason || info.linkedItem?.faultReason) && (
                        <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-xs text-neutral-500 dark:text-neutral-400">
                          {mail.source && <span>{mail.source}</span>}
                          {(mail.faultReason || info.linkedItem?.faultReason) && (
                            <span className="font-medium text-rose-500">
                              {mail.source ? '· ' : ''}
                              {mail.faultReason || info.linkedItem?.faultReason}
                            </span>
                          )}
                        </div>
                      )}
                    </td>

                    <td className="py-3 pr-3 align-middle whitespace-nowrap">
                      <span
                        className={`inline-flex shrink-0 items-center whitespace-nowrap rounded-full border px-2 py-0.5 text-[11px] font-semibold ${info.badgeClass}`}
                      >
                        {info.statusLabel}
                      </span>
                      {(info.linkedCategory || info.customerName || info.state === 'sold_direct' || info.state === 'unpaid_direct') && (
                        <div className="mt-1 flex flex-wrap items-center gap-x-1.5 text-xs text-neutral-600 dark:text-neutral-300">
                          <span className="font-medium text-neutral-800 dark:text-neutral-200">
                            {info.linkedCategory?.name ?? 'Mail lẻ'}
                          </span>
                          {info.customerName && (
                            <span className="text-neutral-500 dark:text-neutral-400">
                              · {info.customerName}
                            </span>
                          )}
                          {info.soldPrice !== undefined && (
                            <span className={`font-mono text-neutral-500 dark:text-neutral-400 ${blurClass}`}>
                              · {formatVND(info.soldPrice)}
                            </span>
                          )}
                        </div>
                      )}
                    </td>

                    <td
                      title={
                        mail.upgradeCost !== undefined && mail.upgradeCost > 0
                          ? `Vốn mail ${formatVND(mail.costPrice)} + Phí nâng ${formatVND(mail.upgradeCost)}`
                          : undefined
                      }
                      className={`py-3 pr-3 text-right align-middle font-mono text-xs whitespace-nowrap ${blurClass}`}
                    >
                      <div className="font-medium text-neutral-900 dark:text-white">
                        {formatVND(mail.costPrice + (mail.upgradeCost ?? 0))}
                      </div>
                    </td>

                    <td className="py-3 text-right align-middle whitespace-nowrap">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        <AppMenu>
                          <AppButtonGroup aria-label="Thao tác Mail">
                            {info.state === 'unused' && (
                              <AppButtonGroupItem
                                onClick={() => onOpenUpgrade([mail])}
                                className="gap-1.5 px-3 text-[#007aff]"
                              >
                                <Sparkles />
                                <span>Lên gói</span>
                              </AppButtonGroupItem>
                            )}
                            {info.state === 'upgraded_ready' && info.linkedItem && (
                              <AppButtonGroupItem
                                onClick={() => onSellLinkedItem(info.linkedItem!)}
                                className="gap-1.5 px-3 text-[#007aff]"
                              >
                                <Receipt />
                                <span>Bán tài khoản</span>
                              </AppButtonGroupItem>
                            )}
                            {info.state === 'unpaid_upgraded' && info.linkedItem && info.activeAssignment && (
                              <AppButtonGroupItem
                                onClick={() => requestConfirmLinkedPayment(info)}
                                className="gap-1.5 px-3 text-emerald-600 dark:text-emerald-400"
                              >
                                <Check />
                                <span>Đã thu tiền</span>
                              </AppButtonGroupItem>
                            )}
                            {info.state === 'unpaid_direct' && (
                              <AppButtonGroupItem
                                onClick={() => requestConfirmDirectPayment(mail)}
                                className="gap-1.5 px-3 text-emerald-600 dark:text-emerald-400"
                              >
                                <Check />
                                <span>Đã thu tiền</span>
                              </AppButtonGroupItem>
                            )}
                            {(info.state === 'sold_upgraded' || info.state === 'sold_direct') && (
                              <AppButtonGroupItem
                                onClick={() => copyText(`${mail.id}-row`, mail.email, 'Email')}
                                className="gap-1.5 px-3"
                              >
                                <Copy />
                                <span>Copy mail</span>
                              </AppButtonGroupItem>
                            )}
                            {info.state === 'faulty' && (
                              <AppButtonGroupItem
                                onClick={() => requestRestoreUnused(mail)}
                                className="gap-1.5 px-3"
                              >
                                <RotateCcw />
                                <span>Khôi phục</span>
                              </AppButtonGroupItem>
                            )}
                            <AppButtonGroupSeparator />
                            <AppMenuTrigger
                              render={
                                <AppButtonGroupItem aria-label="Thêm thao tác mail">
                                  <MoreHorizontal />
                                </AppButtonGroupItem>
                              }
                            />
                          </AppButtonGroup>

                          <AppMenuContent align="end">
                            {info.state === 'unused' && (
                              <>
                                <AppMenuItem onSelect={() => onOpenSellDirect(mail)}>
                                  <AppMenuItemIcon>
                                    <ArrowUpRight />
                                  </AppMenuItemIcon>
                                  <span>Bán mail lẻ (chưa lên gói)</span>
                                </AppMenuItem>
                                <AppMenuSeparator />
                              </>
                            )}
                            {info.state === 'unpaid_upgraded' && info.linkedItem && info.activeAssignment && (
                              <>
                                <AppMenuItem onSelect={() => requestCancelUnpaidLinked(info)}>
                                  <AppMenuItemIcon>
                                    <RotateCcw />
                                  </AppMenuItemIcon>
                                  <span>Thu hồi tài khoản về kho</span>
                                </AppMenuItem>
                                <AppMenuSeparator />
                              </>
                            )}
                            {info.state === 'unpaid_direct' && (
                              <>
                                <AppMenuItem onSelect={() => requestCancelUnpaidDirect(mail)}>
                                  <AppMenuItemIcon>
                                    <RotateCcw />
                                  </AppMenuItemIcon>
                                  <span>Thu hồi về Chưa sử dụng</span>
                                </AppMenuItem>
                                <AppMenuSeparator />
                              </>
                            )}
                            <AppMenuItem onSelect={() => onEditMail(mail)}>
                              <AppMenuItemIcon>
                                <Edit3 />
                              </AppMenuItemIcon>
                              <span>Chỉnh sửa thông tin</span>
                            </AppMenuItem>
                            {info.state !== 'faulty' && (
                              <AppMenuItem onSelect={() => requestMarkFaulty([mail])}>
                                <AppMenuItemIcon>
                                  <ShieldAlert />
                                </AppMenuItemIcon>
                                <span>Báo lỗi / Khóa</span>
                              </AppMenuItem>
                            )}
                            <AppMenuSeparator />
                            <AppMenuItem
                              destructive
                              onSelect={() => setDeleteTarget({ type: 'single', mail })}
                            >
                              <AppMenuItemIcon>
                                <Trash2 />
                              </AppMenuItemIcon>
                              <span>Xóa khỏi Kho Mail</span>
                            </AppMenuItem>
                          </AppMenuContent>
                        </AppMenu>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
          </div>

          <AppPagination
            page={pagination.page}
            pageSize={pagination.pageSize}
            totalItems={pagination.totalItems}
            totalPages={pagination.totalPages}
            startIndex={pagination.startIndex}
            endIndex={pagination.endIndex}
            onPageChange={pagination.setPage}
            onPageSizeChange={pagination.setPageSize}
          />
        </>
      )}

      <AppConfirmAlert
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null)
        }}
        title={
          deleteTarget?.type === 'bulk'
            ? `Xóa ${deleteTarget.mails.length} mail khỏi Kho Mail?`
            : 'Xóa mail khỏi Kho Mail?'
        }
        description={
          deleteTarget?.type === 'bulk' ? (
            <>
              Bạn sắp xóa vĩnh viễn <b>{deleteTarget.mails.length}</b> bản ghi mail đã chọn khỏi Kho Mail.
              Các tài khoản Pro đã tạo bên Kho hàng (nếu có) vẫn được giữ nguyên. Hành động này không thể hoàn tác.
            </>
          ) : deleteTarget?.type === 'single' ? (
            <>
              Bạn chắc chắn muốn xóa{' '}
              <span className="font-mono font-semibold text-neutral-900 dark:text-white">
                {deleteTarget.mail.email}
              </span>{' '}
              khỏi Kho Mail?
              {deleteTarget.mail.linkedItemId
                ? ' Tài khoản Pro tương ứng bên Kho hàng vẫn được giữ nguyên.'
                : ' Hành động này không thể hoàn tác.'}
            </>
          ) : null
        }
        confirmLabel={
          deleteTarget?.type === 'bulk'
            ? `Xóa ${deleteTarget.mails.length} mail`
            : 'Xóa khỏi Kho Mail'
        }
        onConfirm={async () => {
          if (!deleteTarget) return
          if (deleteTarget.type === 'bulk') {
            const count = deleteTarget.mails.length
            await onBulkDeleteMails(deleteTarget.mails.map((m) => m.id))
            setSelectedIds(new Set())
            toast.success(`Đã xóa ${count} mail khỏi Kho Mail.`)
          } else {
            await onDeleteMail(deleteTarget.mail.id)
            setSelectedIds((prev) => {
              const next = new Set(prev)
              next.delete(deleteTarget.mail.id)
              return next
            })
            toast.success('Đã xóa mail khỏi Kho Mail.')
          }
          setDeleteTarget(null)
        }}
      />
      <PendingConfirmAlert prompt={pendingConfirm} onClose={() => setPendingConfirm(null)} />
    </div>
  )
}
