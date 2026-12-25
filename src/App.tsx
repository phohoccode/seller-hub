import { useEffect, useRef, useState } from 'react'
import { DashboardView } from '@/components/DashboardView'
import { FinanceView } from '@/components/FinanceView'
import { AppToaster } from '@/components/ui'
import { InventoryView } from '@/components/InventoryView'
import { MailView } from '@/components/MailView'
import { AddEditItemModal } from '@/components/modals/AddEditItemModal'
import { AddEditMailModal } from '@/components/modals/AddEditMailModal'
import { BulkImportModal } from '@/components/modals/BulkImportModal'
import { BulkMailModal } from '@/components/modals/BulkMailModal'
import { DeliveryCopyModal } from '@/components/modals/DeliveryCopyModal'
import { Get2FAModal } from '@/components/modals/Get2FAModal'
import { MailCheckModal } from '@/components/modals/MailCheckModal'
import { ManualTxModal } from '@/components/modals/ManualTxModal'
import { QuickSellModal } from '@/components/modals/QuickSellModal'
import { SellMailModal } from '@/components/modals/SellMailModal'
import { UpgradeMailModal } from '@/components/modals/UpgradeMailModal'
import { WarrantyModal } from '@/components/modals/WarrantyModal'
import { SalesView } from '@/components/SalesView'
import { SettingsView } from '@/components/SettingsView'
import { SidebarNav, TopBar } from '@/components/TopBar'
import { useCloudSync } from '@/hooks/useCloudSync'
import { usePwaInstall } from '@/hooks/usePwaInstall'
import { useSellerStore } from '@/hooks/useSellerStore'
import type {
  ActiveTab,
  InventoryItem,
  MailEntry,
  SlotAssignment,
  TransactionType,
} from '@/types/seller'
import { todayDateStr } from '@/utils/format'

export function App() {
  const store = useSellerStore()
  const pwa = usePwaInstall()
  const cloudSync = useCloudSync({
    loading: store.loading,
    localMutationSeq: store.localMutationSeq,
    exportSnapshot: store.exportSnapshot,
    applyCloudSnapshot: store.applyCloudSnapshot,
  })
  const [activeTab, setActiveTab] = useState<ActiveTab>('dashboard')
  const mainRef = useRef<HTMLElement>(null)

  useEffect(() => {
    mainRef.current?.scrollTo({ top: 0 })
  }, [activeTab])

  // Modal states
  const [addModalOpen, setAddModalOpen] = useState(false)
  const [addInitialCat, setAddInitialCat] = useState<string | undefined>(undefined)
  const [editingItem, setEditingItem] = useState<InventoryItem | null>(null)

  const [bulkModalOpen, setBulkModalOpen] = useState(false)
  const [bulkInitialCat, setBulkInitialCat] = useState<string | undefined>(undefined)

  const [sellModalOpen, setSellModalOpen] = useState(false)
  const [sellTargetItem, setSellTargetItem] = useState<InventoryItem | null>(null)
  const [sellInitialMode, setSellInitialMode] = useState<'stock' | 'service'>('stock')

  const [warrantyOpen, setWarrantyOpen] = useState(false)
  const [warrantyItem, setWarrantyItem] = useState<InventoryItem | null>(null)
  const [warrantyAssignment, setWarrantyAssignment] = useState<SlotAssignment | null>(null)

  const [manualTxOpen, setManualTxOpen] = useState(false)
  const [manualTxType, setManualTxType] = useState<TransactionType>('expense')
  const [manualTxDate, setManualTxDate] = useState(todayDateStr())

  const [mailModalOpen, setMailModalOpen] = useState(false)
  const [editingMail, setEditingMail] = useState<MailEntry | null>(null)
  const [bulkMailOpen, setBulkMailOpen] = useState(false)
  const [checkMailOpen, setCheckMailOpen] = useState(false)
  const [upgradeMailOpen, setUpgradeMailOpen] = useState(false)
  const [upgradeTargets, setUpgradeTargets] = useState<MailEntry[]>([])
  const [sellMailOpen, setSellMailOpen] = useState(false)
  const [sellMailTarget, setSellMailTarget] = useState<MailEntry | null>(null)
  const [totpModal, setTotpModal] = useState<{
    open: boolean
    secret?: string
    label?: string
  }>({ open: false })

  const [deliveryModal, setDeliveryModal] = useState<{
    open: boolean
    title: string
    subtitle?: string
    message: string
  }>({ open: false, title: 'Tin nhắn giao khách', message: '' })

  const openAddItem = (catId?: string) => {
    setEditingItem(null)
    setAddInitialCat(catId)
    setAddModalOpen(true)
  }

  const openEditItem = (item: InventoryItem) => {
    setEditingItem(item)
    setAddInitialCat(item.categoryId)
    setAddModalOpen(true)
  }

  const openBulkImport = (catId?: string) => {
    setBulkInitialCat(catId)
    setBulkModalOpen(true)
  }

  const openQuickSell = (item?: InventoryItem, mode: 'stock' | 'service' = 'stock') => {
    setSellTargetItem(item ?? null)
    setSellInitialMode(item ? 'stock' : mode)
    setSellModalOpen(true)
  }

  const openWarranty = (item: InventoryItem, assignment?: SlotAssignment) => {
    setWarrantyItem(item)
    setWarrantyAssignment(assignment ?? null)
    setWarrantyOpen(true)
  }

  const openManualTx = (type: TransactionType, date: string) => {
    setManualTxType(type)
    setManualTxDate(date)
    setManualTxOpen(true)
  }

  const openDelivery = (message: string, title = 'Tin nhắn giao khách', subtitle?: string) => {
    setDeliveryModal({ open: true, title, subtitle, message })
  }

  const openAddMail = () => {
    setEditingMail(null)
    setMailModalOpen(true)
  }

  const openEditMail = (mail: MailEntry) => {
    setEditingMail(mail)
    setMailModalOpen(true)
  }

  const openUpgradeMails = (targets: MailEntry[]) => {
    setUpgradeTargets(targets)
    setUpgradeMailOpen(true)
  }

  const openSellMailDirect = (mail: MailEntry) => {
    setSellMailTarget(mail)
    setSellMailOpen(true)
  }

  const openGet2FA = (secret?: string, label?: string) => {
    setTotpModal({ open: true, secret, label })
  }

  if (store.loading) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-[#f5f5f7] text-neutral-900 dark:bg-[#09090b] dark:text-white">
        <span className="text-sm font-medium opacity-70">Đang mở SellerHub...</span>
      </div>
    )
  }

  return (
    <div className="flex h-dvh w-full overflow-hidden bg-[#f5f5f7] text-[#1d1d1f] dark:bg-[#09090b] dark:text-[#f5f5f7]">
      <SidebarNav
        activeTab={activeTab}
        onTabChange={setActiveTab}
        settings={store.settings}
        onOpenBackup={() => setActiveTab('settings')}
        cloudSync={cloudSync}
        canInstallPwa={pwa.canInstall}
        onInstallPwa={() => {
          void pwa.promptInstall()
        }}
      />

      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <TopBar
          activeTab={activeTab}
          onTabChange={setActiveTab}
          settings={store.settings}
          onToggleTheme={() =>
            store.updateSettings({
              theme: store.settings.theme === 'dark' ? 'light' : 'dark',
            })
          }
          onTogglePrivacy={() =>
            store.updateSettings({
              privacyMode: !store.settings.privacyMode,
            })
          }
          onQuickSell={() => openQuickSell()}
          canInstallPwa={pwa.canInstall}
          onInstallPwa={() => {
            void pwa.promptInstall()
          }}
        />

        <main ref={mainRef} className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto px-4 pt-6 pb-[calc(6rem+env(safe-area-inset-bottom))] sm:px-6 sm:pt-7 lg:px-8 lg:pb-12">
        {activeTab === 'dashboard' && (
          <DashboardView
            categories={store.categories}
            items={store.items}
            transactions={store.transactions}
            mails={store.mails}
            serviceOrders={store.serviceOrders}
            settings={store.settings}
            onNavigate={setActiveTab}
            onQuickSellItem={openQuickSell}
            onOpenAddItem={openAddItem}
            onOpenBulkImport={openBulkImport}
            onOpenManualTx={openManualTx}
            onConfirmPayment={store.confirmAssignmentPayment}
            onCancelUnpaid={store.cancelUnpaidAssignment}
            onConfirmDirectMailPayment={store.confirmDirectMailPayment}
            onCancelUnpaidDirectMail={store.cancelUnpaidDirectMail}
            onConfirmServicePayment={store.confirmServiceOrderPayment}
            onCancelServiceOrder={store.cancelServiceOrder}
          />
        )}

        {activeTab === 'inventory' && (
          <InventoryView
            categories={store.categories}
            items={store.items}
            settings={store.settings}
            onOpenAdd={openAddItem}
            onOpenBulk={openBulkImport}
            onEditItem={openEditItem}
            onSellItem={(it) => openQuickSell(it)}
            onWarrantyItem={(it) => openWarranty(it)}
            onRestoreFaulty={store.restoreItemFromFaulty}
            onDeleteItem={(it) => store.deleteItem(it.id)}
            onBulkDelete={store.bulkDeleteItems}
            onBulkMarkFaulty={store.bulkMarkFaulty}
            onConfirmPayment={store.confirmAssignmentPayment}
            onCancelUnpaid={store.cancelUnpaidAssignment}
            onShowDelivery={openDelivery}
            onOpenGet2FA={openGet2FA}
          />
        )}

        {activeTab === 'mails' && (
          <MailView
            mails={store.mails}
            items={store.items}
            categories={store.categories}
            settings={store.settings}
            onOpenAdd={openAddMail}
            onOpenBulk={() => setBulkMailOpen(true)}
            onOpenCheck={() => setCheckMailOpen(true)}
            onOpenGet2FA={openGet2FA}
            onEditMail={openEditMail}
            onOpenUpgrade={openUpgradeMails}
            onOpenSellDirect={openSellMailDirect}
            onSellLinkedItem={(it) => openQuickSell(it)}
            onConfirmLinkedPayment={store.confirmAssignmentPayment}
            onCancelUnpaidLinked={store.cancelUnpaidAssignment}
            onConfirmDirectPayment={store.confirmDirectMailPayment}
            onCancelUnpaidDirect={store.cancelUnpaidDirectMail}
            onMarkFaultyBulk={store.markMailsFaulty}
            onRestoreUnused={store.restoreMailUnused}
            onDeleteMail={store.deleteMail}
            onBulkDeleteMails={store.bulkDeleteMails}
            onSyncFromInventory={store.syncEmailsFromInventory}
          />
        )}

        {activeTab === 'sales' && (
          <SalesView
            categories={store.categories}
            items={store.items}
            serviceOrders={store.serviceOrders}
            settings={store.settings}
            onOpenNewServiceOrder={() => openQuickSell(undefined, 'service')}
            onUpdateAssignment={store.updateAssignment}
            onConfirmPayment={store.confirmAssignmentPayment}
            onCancelUnpaid={store.cancelUnpaidAssignment}
            onCompleteServiceOrder={store.completeServiceOrder}
            onConfirmServicePayment={store.confirmServiceOrderPayment}
            onCancelServiceOrder={store.cancelServiceOrder}
            onRefundServiceOrder={store.refundServiceOrder}
            onUpdateServiceOrder={store.updateServiceOrder}
            onAddManualTx={store.addManualTransaction}
            onOpenWarranty={openWarranty}
            onShowDelivery={openDelivery}
          />
        )}

        {activeTab === 'finance' && (
          <FinanceView
            transactions={store.transactions}
            settings={store.settings}
            onOpenManualTx={openManualTx}
            onDeleteTx={store.deleteTransaction}
          />
        )}

        {activeTab === 'settings' && (
          <SettingsView
            categories={store.categories}
            items={store.items}
            transactions={store.transactions}
            mails={store.mails}
            settings={store.settings}
            onUpdateSettings={store.updateSettings}
            onSaveCategory={store.saveCategory}
            onDeleteCategory={store.deleteCategory}
            onRunBackup={store.runBackup}
            onImportBackup={store.importBackup}
            onResetClean={store.resetClean}
            onResetDemo={store.resetDemo}
            pwa={pwa}
            cloudSync={cloudSync}
          />
        )}
        </main>
      </div>

      {/* Modals */}
      <AddEditItemModal
        open={addModalOpen}
        onOpenChange={setAddModalOpen}
        categories={store.categories}
        initialCategoryId={addInitialCat}
        editingItem={editingItem}
        onCreate={store.addSingleItem}
        onUpdate={store.updateItem}
      />

      <BulkImportModal
        open={bulkModalOpen}
        onOpenChange={setBulkModalOpen}
        categories={store.categories}
        existingItems={store.items}
        initialCategoryId={bulkInitialCat}
        onImport={store.bulkImportItems}
      />

      <QuickSellModal
        open={sellModalOpen}
        onOpenChange={setSellModalOpen}
        preselectedItem={sellTargetItem}
        initialMode={sellInitialMode}
        items={store.items}
        categories={store.categories}
        onSell={store.sellItemSlot}
        onCreateServiceOrder={store.createServiceOrder}
      />

      <WarrantyModal
        open={warrantyOpen}
        onOpenChange={setWarrantyOpen}
        item={warrantyItem}
        assignment={warrantyAssignment}
        allItems={store.items}
        categories={store.categories}
        onMarkFaulty={store.markItemFaulty}
        onRestoreFaulty={store.restoreItemFromFaulty}
        onReplace={store.warrantyReplace}
        onRefund={store.warrantyRefund}
        onShowDeliveryMessage={(msg, title) => openDelivery(msg, title)}
      />

      <ManualTxModal
        open={manualTxOpen}
        onOpenChange={setManualTxOpen}
        defaultType={manualTxType}
        defaultDate={manualTxDate}
        onSubmit={store.addManualTransaction}
      />

      <DeliveryCopyModal
        open={deliveryModal.open}
        onOpenChange={(open) => setDeliveryModal((p) => ({ ...p, open }))}
        title={deliveryModal.title}
        subtitle={deliveryModal.subtitle}
        message={deliveryModal.message}
      />

      <AddEditMailModal
        open={mailModalOpen}
        onOpenChange={setMailModalOpen}
        editingMail={editingMail}
        onCreate={store.addSingleMail}
        onUpdate={store.updateMail}
      />

      <BulkMailModal
        open={bulkMailOpen}
        onOpenChange={setBulkMailOpen}
        existingMails={store.mails}
        onImport={store.bulkImportMails}
      />

      <UpgradeMailModal
        open={upgradeMailOpen}
        onOpenChange={setUpgradeMailOpen}
        targetMails={upgradeTargets}
        categories={store.categories}
        onUpgrade={store.upgradeMailsToPro}
      />

      <SellMailModal
        open={sellMailOpen}
        onOpenChange={setSellMailOpen}
        mail={sellMailTarget}
        onSell={store.sellDirectMail}
      />

      <MailCheckModal
        open={checkMailOpen}
        onOpenChange={setCheckMailOpen}
        mails={store.mails}
        items={store.items}
        categories={store.categories}
      />

      <Get2FAModal
        open={totpModal.open}
        onOpenChange={(open) => setTotpModal((p) => ({ ...p, open }))}
        initialSecret={totpModal.secret}
        initialLabel={totpModal.label}
        mails={store.mails}
      />

      <AppToaster />
    </div>
  )
}

export default App
