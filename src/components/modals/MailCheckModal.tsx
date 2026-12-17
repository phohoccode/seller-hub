import { Copy } from 'lucide-react'
import { useMemo, useState } from 'react'
import {
  AppButton,
  AppDialog,
  AppDialogBody,
  AppDialogClose,
  AppDialogContent,
  AppDialogDescription,
  AppDialogFooter,
  AppDialogHeader,
  AppDialogTitle,
  AppTabs,
  toast,
} from '@/components/ui'
import type { InventoryItem, MailEntry, ProductCategory } from '@/types/seller'
import { extractEmailsFromText } from '@/utils/bulkParser'
import {
  getActiveAssignments,
  isAssignmentUnpaid,
  resolveMailViewState,
} from '@/utils/format'

type CheckFilter = 'all' | 'unused' | 'upgraded' | 'sold' | 'missing'

interface CheckResultRow {
  email: string
  category: CheckFilter
  badgeLabel: string
  badgeClass: string
  detail: string
}

export function MailCheckModal({
  open,
  onOpenChange,
  mails,
  items,
  categories,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  mails: MailEntry[]
  items: InventoryItem[]
  categories: ProductCategory[]
}) {
  const [rawInput, setRawInput] = useState('')
  const [filter, setFilter] = useState<CheckFilter>('all')

  const mailsByEmail = useMemo(
    () => new Map(mails.map((m) => [m.email.trim().toLowerCase(), m])),
    [mails],
  )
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

  const results = useMemo<CheckResultRow[]>(() => {
    const emails = extractEmailsFromText(rawInput)
    return emails.map((email) => {
      const norm = email.toLowerCase()
      const mail = mailsByEmail.get(norm)
      if (mail) {
        const info = resolveMailViewState(mail, itemsById, itemsByEmail, catMap)
        if (info.state === 'unused') {
          return {
            email: mail.email,
            category: 'unused',
            badgeLabel: 'Chưa sử dụng',
            badgeClass: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
            detail: mail.source ? `Sẵn sàng trong Kho Mail · ${mail.source}` : 'Sẵn sàng trong Kho Mail',
          }
        }
        if (info.state === 'upgraded_ready') {
          return {
            email: mail.email,
            category: 'upgraded',
            badgeLabel: `Đã lên ${info.linkedCategory?.name ?? 'gói'}`,
            badgeClass: 'bg-sky-500/15 text-sky-700 dark:text-sky-300',
            detail: 'Tài khoản đang sẵn sàng trong Kho hàng (chưa bán)',
          }
        }
        if (info.isSold) {
          return {
            email: mail.email,
            category: 'sold',
            badgeLabel: info.statusLabel,
            badgeClass: info.isUnpaid
              ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
              : 'bg-neutral-500/15 text-neutral-700 dark:text-neutral-300',
            detail: `${info.linkedCategory ? `${info.linkedCategory.name} · ` : ''}${info.customerName ? `Khách: ${info.customerName}` : 'Đã xuất bán'}`,
          }
        }
        return {
          email: mail.email,
          category: 'upgraded',
          badgeLabel: info.statusLabel,
          badgeClass: 'bg-rose-500/15 text-rose-700 dark:text-rose-300',
          detail: mail.faultReason || 'Đang báo lỗi / khóa',
        }
      }

      const accItem = itemsByEmail.get(norm)
      if (accItem) {
        const catName = catMap.get(accItem.categoryId)?.name ?? 'Tài khoản'
        const activeAsg = getActiveAssignments(accItem)[0]
        if (activeAsg) {
          const unpaid = isAssignmentUnpaid(activeAsg)
          return {
            email: accItem.email ?? email,
            category: 'sold',
            badgeLabel: unpaid ? 'Có ở Kho Tài khoản (Chờ thanh toán)' : 'Có ở Kho Tài khoản (Đã bán)',
            badgeClass: unpaid
              ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
              : 'bg-neutral-500/15 text-neutral-700 dark:text-neutral-300',
            detail: `${catName} · Khách: ${activeAsg.customerName}`,
          }
        }
        return {
          email: accItem.email ?? email,
          category: 'upgraded',
          badgeLabel: `Có ở Kho Tài khoản (${catName})`,
          badgeClass: 'bg-sky-500/15 text-sky-700 dark:text-sky-300',
          detail:
            accItem.status === 'faulty'
              ? `Đang báo lỗi: ${accItem.faultReason ?? 'Lỗi'}`
              : 'Đã có tài khoản trong Kho hàng (Sẵn sàng bán)',
        }
      }

      return {
        email,
        category: 'missing',
        badgeLabel: 'Chưa có trong kho',
        badgeClass: 'bg-black/[0.06] text-neutral-600 dark:bg-white/[0.1] dark:text-neutral-300',
        detail: 'Chưa được nhập vào Kho Mail hay Kho hàng',
      }
    })
  }, [rawInput, mailsByEmail, itemsById, itemsByEmail, catMap])

  const counts = useMemo(() => {
    let unused = 0
    let upgraded = 0
    let sold = 0
    let missing = 0
    for (const r of results) {
      if (r.category === 'unused') unused++
      else if (r.category === 'upgraded') upgraded++
      else if (r.category === 'sold') sold++
      else missing++
    }
    return { all: results.length, unused, upgraded, sold, missing }
  }, [results])

  const visibleRows = useMemo(
    () => (filter === 'all' ? results : results.filter((r) => r.category === filter)),
    [results, filter],
  )

  const copyGroup = async (target: CheckFilter, label: string) => {
    const lines = results.filter((r) => r.category === target).map((r) => r.email)
    if (lines.length === 0) {
      toast.error(`Không có mail nào thuộc nhóm ${label}.`)
      return
    }
    try {
      await navigator.clipboard.writeText(lines.join('\n'))
      toast.success(`Đã copy ${lines.length} mail (${label}).`)
    } catch {
      toast.error('Không thể tự động copy.')
    }
  }

  return (
    <AppDialog
      open={open}
      onOpenChange={onOpenChange}
      snapPoints={[0.72, 0.94]}
      defaultSnapPoint={0.72}
    >
      <AppDialogContent className="md:max-w-2xl">
        <AppDialogHeader>
          <AppDialogTitle>Kiểm tra nhanh danh sách Mail</AppDialogTitle>
          <AppDialogDescription>
            Dán 1 hoặc nhiều địa chỉ email để đối chiếu tức thì trạng thái trên cả Kho Mail & Kho hàng.
          </AppDialogDescription>
        </AppDialogHeader>

        <AppDialogBody className="space-y-3.5">
          <textarea
            rows={4}
            value={rawInput}
            onChange={(e) => setRawInput(e.target.value)}
            placeholder={'Dán mỗi dòng 1 email (hoặc email|pass)...\nVD:\nfresh.gem01@gmail.com\ngemini.pro02@workspace.ai\nunknown.new@gmail.com'}
            className="w-full resize-y rounded-2xl border border-black/10 bg-black/[0.03] p-3 font-mono text-base leading-relaxed outline-none focus:border-[#007aff] md:text-xs dark:border-white/12 dark:bg-white/[0.04]"
          />

          {results.length > 0 && (
            <>
              <AppTabs
                aria-label="Lọc kết quả check mail"
                size="sm"
                value={filter}
                onValueChange={setFilter}
                options={[
                  { value: 'all', label: `Tất cả (${counts.all})` },
                  { value: 'unused', label: `Chưa sử dụng (${counts.unused})` },
                  { value: 'upgraded', label: `Đã lên gói (${counts.upgraded})` },
                  { value: 'sold', label: `Đã bán (${counts.sold})` },
                  { value: 'missing', label: `Chưa có (${counts.missing})` },
                ]}
              />

              <div className="max-h-60 divide-y divide-black/6 overflow-y-auto rounded-2xl border border-black/8 px-3 dark:divide-white/8 dark:border-white/10">
                {visibleRows.length === 0 ? (
                  <div className="py-6 text-center text-xs opacity-60">
                    Không có email nào trong nhóm lọc này.
                  </div>
                ) : (
                  visibleRows.map((row) => (
                    <div
                      key={row.email}
                      className="flex flex-col gap-1 py-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-3"
                    >
                      <div className="min-w-0">
                        <div className="truncate font-mono text-xs font-semibold text-neutral-900 dark:text-white">
                          {row.email}
                        </div>
                        <div className="mt-0.5 text-[11px] text-neutral-500 dark:text-neutral-400">
                          {row.detail}
                        </div>
                      </div>
                      <span
                        className={`inline-flex shrink-0 self-start rounded-full px-2.5 py-0.5 text-[11px] font-semibold sm:self-auto ${row.badgeClass}`}
                      >
                        {row.badgeLabel}
                      </span>
                    </div>
                  ))
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 pb-1">
                {counts.unused > 0 && (
                  <AppButton
                    size="sm"
                    onClick={() => copyGroup('unused', 'Chưa sử dụng')}
                    icon={<Copy />}
                    iconPosition="start"
                  >
                    Sao chép Chưa sử dụng ({counts.unused})
                  </AppButton>
                )}
                {counts.missing > 0 && (
                  <AppButton
                    size="sm"
                    onClick={() => copyGroup('missing', 'Chưa có trong kho')}
                    icon={<Copy />}
                    iconPosition="start"
                  >
                    Sao chép Chưa có ({counts.missing})
                  </AppButton>
                )}
              </div>
            </>
          )}
        </AppDialogBody>

        <AppDialogFooter>
          <AppDialogClose variant="quiet">Đóng</AppDialogClose>
        </AppDialogFooter>
      </AppDialogContent>
    </AppDialog>
  )
}
