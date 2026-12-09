import { useState } from 'react';
import {
  BarChart3,
  BookOpen,
  LayoutDashboard,
  MoreHorizontal,
  Package,
  Plus,
  Receipt,
  Settings as SettingsIcon,
  Store,
  Wallet,
  X,
} from 'lucide-react';
import { NavTab, Sale } from './types';
import { tr } from './i18n';
import { useAppStore } from './hooks/useAppStore';
import { Toast, ToastMessage } from './components/Toast';
import { DashboardView } from './components/DashboardView';
import { ProductsView } from './components/ProductsView';
import { ShopsView } from './components/ShopsView';
import { SalesView } from './components/SalesView';
import { InvoiceModal } from './components/InvoiceModal';
import { PaymentsView } from './components/PaymentsView';
import { AccountsView } from './components/AccountsView';
import { ReportsView } from './components/ReportsView';
import { SettingsView } from './components/SettingsView';
import { PartialPaymentModal } from './components/PartialPaymentModal';

export default function App() {
  const store = useAppStore();
  const { data } = store;

  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [invoiceSaleId, setInvoiceSaleId] = useState<string | null>(null);

  // Global partial payment modal state
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [paymentShopId, setPaymentShopId] = useState<string | null>(null);
  const [paymentSaleId, setPaymentSaleId] = useState<string | null>(null);

  // Quick triggers from other views
  const [salePreselectedShopId, setSalePreselectedShopId] = useState<string | null>(null);
  const [saleCreateTrigger, setSaleCreateTrigger] = useState(0);

  const notify = (type: 'success' | 'error', text: string) => {
    const id = String(Date.now());
    setToast({ id, type, text });
    setTimeout(() => {
      setToast((curr) => (curr?.id === id ? null : curr));
    }, 3500);
  };

  const handleStartNewSale = (shopId: string | null = null) => {
    setSalePreselectedShopId(shopId);
    setActiveTab('sales');
    setMoreMenuOpen(false);
    setSaleCreateTrigger((c) => c + 1);
  };

  const openPartialPayment = (shopId?: string | null, saleId?: string | null) => {
    setPaymentShopId(shopId || null);
    setPaymentSaleId(saleId || null);
    setPaymentModalOpen(true);
  };

  const navItems: { id: NavTab; labelKey: Parameters<typeof tr>[0]; icon: typeof LayoutDashboard }[] = [
    { id: 'dashboard', labelKey: 'nav_dashboard', icon: LayoutDashboard },
    { id: 'sales', labelKey: 'nav_sales', icon: Receipt },
    { id: 'products', labelKey: 'nav_products', icon: Package },
    { id: 'shops', labelKey: 'nav_shops', icon: Store },
    { id: 'payments', labelKey: 'nav_payments', icon: Wallet },
    { id: 'accounts', labelKey: 'nav_accounts', icon: BookOpen },
    { id: 'reports', labelKey: 'nav_reports', icon: BarChart3 },
    { id: 'settings', labelKey: 'nav_settings', icon: SettingsIcon },
  ];

  const mobilePrimaryTabs: { id: NavTab; label: string; icon: typeof LayoutDashboard }[] = [
    { id: 'dashboard', label: 'Home', icon: LayoutDashboard },
    { id: 'sales', label: 'Billing', icon: Receipt },
    { id: 'products', label: 'Stock', icon: Package },
    { id: 'shops', label: 'Shops', icon: Store },
  ];

  const activeNavMeta = navItems.find((item) => item.id === activeTab);
  const invoiceSale: Sale | null = invoiceSaleId
    ? data.sales.find((s) => s.id === invoiceSaleId) || null
    : null;
  const invoiceShop = invoiceSale ? data.shops.find((s) => s.id === invoiceSale.shopId) : undefined;
  const invoiceShopBalance = invoiceSale ? store.getShopLedger(invoiceSale.shopId).balanceDue : undefined;
  const invoicePaymentSummary = invoiceSale ? store.getSalePaymentSummary(invoiceSale) : undefined;

  const isSecondaryActive =
    activeTab === 'payments' ||
    activeTab === 'accounts' ||
    activeTab === 'reports' ||
    activeTab === 'settings';

  return (
    <div className="min-h-screen bg-[#FAF6F0] text-[#2C1A10] pb-20 lg:pb-0">
      <div className="flex min-h-screen">
        {/* Desktop Left Sidebar */}
        <aside className="no-print hidden w-64 shrink-0 flex-col border-r border-[#E6DACA] bg-white lg:flex">
          <div className="flex h-16 items-center border-b border-[#E6DACA] px-6">
            <button
              type="button"
              onClick={() => setActiveTab('dashboard')}
              className="font-display text-xl font-extrabold tracking-tight text-[#4A2810] whitespace-nowrap"
            >
              {data.settings.businessName || 'MNM Beanuts'}
            </button>
          </div>

          <nav className="flex-1 space-y-1 p-3" aria-label="Primary Navigation">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`flex min-h-[44px] w-full items-center gap-3 rounded-xl px-3.5 text-left text-sm font-semibold transition-colors ${
                    isActive
                      ? 'bg-[#7C471E] text-white'
                      : 'text-[#6D5443] hover:bg-[#FAF6F0] hover:text-[#2C1A10]'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="truncate">{tr(item.labelKey)}</span>
                </button>
              );
            })}
          </nav>
        </aside>

        {/* Main Content Area */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Top Header Bar */}
          <header className="no-print sticky top-0 z-30 flex h-14 items-center justify-between gap-4 border-b border-[#E6DACA] bg-white/95 px-4 backdrop-blur-sm sm:px-6 lg:h-16">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setActiveTab('dashboard')}
                className="font-display text-lg font-extrabold tracking-tight text-[#4A2810] whitespace-nowrap lg:hidden"
              >
                {data.settings.businessName || 'MNM Beanuts'}
              </button>
              <span className="text-[#D4C3AF] lg:hidden" aria-hidden="true">
                /
              </span>
              <h1 className="truncate font-display text-sm font-bold text-[#2C1A10] sm:text-lg">
                {activeNavMeta ? tr(activeNavMeta.labelKey) : 'MNM Beanuts'}
              </h1>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={() => openPartialPayment(null, null)}
                className="hidden min-h-[40px] items-center gap-1.5 rounded-xl border border-[#E6DACA] bg-[#FAF6F0] px-3.5 py-2 text-xs font-semibold text-[#2C1A10] transition-colors hover:bg-[#EFE6D8] sm:flex sm:text-sm whitespace-nowrap"
              >
                <Wallet className="h-4 w-4 shrink-0 text-emerald-700" />
                <span>Add Payment</span>
              </button>

              <button
                type="button"
                onClick={() => handleStartNewSale(null)}
                className="flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#7C471E] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#633715] sm:px-4 sm:text-sm whitespace-nowrap"
              >
                <Plus className="h-4 w-4 shrink-0" />
                <span>{tr('new_sale')}</span>
              </button>
            </div>
          </header>

          {/* Page Viewport */}
          <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6">
            {activeTab === 'dashboard' && (
              <DashboardView
                data={data}
                getShopLedger={store.getShopLedger}
                onNavigate={(tab) => setActiveTab(tab)}
                onStartNewSale={() => handleStartNewSale(null)}
                onClearSampleData={() => {
                  store.clearSampleData();
                  notify('success', 'Sample data cleared');
                }}
              />
            )}

            {activeTab === 'products' && (
              <ProductsView
                data={data}
                onAddProduct={store.addProduct}
                onUpdateProduct={store.updateProduct}
                onDeleteProduct={store.deleteProduct}
                onAddStock={store.addStock}
                onAdjustStock={store.adjustStock}
                onNotify={notify}
              />
            )}

            {activeTab === 'shops' && (
              <ShopsView
                data={data}
                getShopLedger={store.getShopLedger}
                getSalePaymentSummary={store.getSalePaymentSummary}
                onAddShop={store.addShop}
                onUpdateShop={store.updateShop}
                onDeleteShop={store.deleteShop}
                onViewInvoice={(sale) => setInvoiceSaleId(sale.id)}
                onNewSaleForShop={(shopId) => handleStartNewSale(shopId)}
                onRecordPaymentForShop={(shopId, saleId) => openPartialPayment(shopId, saleId)}
                onNotify={notify}
              />
            )}

            {activeTab === 'sales' && (
              <SalesView
                data={data}
                initialPreselectedShopId={salePreselectedShopId}
                openCreateTrigger={saleCreateTrigger}
                getSalePaymentSummary={store.getSalePaymentSummary}
                onCreateSale={store.createSale}
                onUpdateSale={store.updateSale}
                onDeleteSale={store.deleteSale}
                onViewInvoice={(sale) => setInvoiceSaleId(sale.id)}
                onAddPaymentForSale={(sale) => openPartialPayment(sale.shopId, sale.id)}
                onNotify={notify}
              />
            )}

            {activeTab === 'payments' && (
              <PaymentsView
                data={data}
                getShopLedger={store.getShopLedger}
                onOpenPartialPayment={(shopId) => openPartialPayment(shopId, null)}
                onDeletePayment={store.deletePayment}
                onNotify={notify}
              />
            )}

            {activeTab === 'accounts' && (
              <AccountsView
                data={data}
                getShopLedger={store.getShopLedger}
                onAddExpense={store.addExpense}
                onUpdateExpense={store.updateExpense}
                onDeleteExpense={store.deleteExpense}
                onNotify={notify}
              />
            )}

            {activeTab === 'reports' && (
              <ReportsView data={data} getShopLedger={store.getShopLedger} />
            )}

            {activeTab === 'settings' && (
              <SettingsView
                data={data}
                onUpdateSettings={store.updateSettings}
                onImportBackup={store.importBackupData}
                onClearSampleData={store.clearSampleData}
                onResetAllData={store.resetAllData}
                onNotify={notify}
              />
            )}
          </main>
        </div>
      </div>

      {/* Mobile Bottom Tab Bar */}
      <nav
        className="no-print fixed right-0 bottom-0 left-0 z-40 grid h-16 grid-cols-5 border-t border-[#E6DACA] bg-white/95 backdrop-blur-md lg:hidden"
        aria-label="Mobile Bottom Navigation"
      >
        {mobilePrimaryTabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setActiveTab(tab.id);
                setMoreMenuOpen(false);
              }}
              className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 ${
                isActive ? 'text-[#7C471E]' : 'text-[#6D5443]'
              }`}
            >
              <Icon className="h-5 w-5" />
              <span className="text-[11px] font-semibold tracking-tight">{tab.label}</span>
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => setMoreMenuOpen((prev) => !prev)}
          className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 ${
            moreMenuOpen || isSecondaryActive ? 'text-[#7C471E]' : 'text-[#6D5443]'
          }`}
        >
          <MoreHorizontal className="h-5 w-5" />
          <span className="text-[11px] font-semibold tracking-tight">{tr('nav_more')}</span>
        </button>
      </nav>

      {/* Mobile "More" Bottom Sheet */}
      {moreMenuOpen && (
        <div
          className="no-print fixed inset-0 z-50 flex items-end bg-black/45 backdrop-blur-[2px] lg:hidden"
          onClick={() => setMoreMenuOpen(false)}
        >
          <div
            className="w-full rounded-t-3xl border-t border-[#E6DACA] bg-white p-5 pb-8 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-[#E6DACA]" />
            <div className="mb-3 flex items-center justify-between">
              <span className="font-display text-base font-bold text-[#2C1A10]">{tr('nav_more')}</span>
              <button
                type="button"
                onClick={() => setMoreMenuOpen(false)}
                className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg text-[#6D5443]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              {navItems
                .filter((i) => ['payments', 'accounts', 'reports', 'settings'].includes(i.id))
                .map((item) => {
                  const Icon = item.icon;
                  const isActive = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setActiveTab(item.id);
                        setMoreMenuOpen(false);
                      }}
                      className={`flex min-h-[54px] items-center gap-3 rounded-2xl border px-4 text-left text-sm font-semibold ${
                        isActive
                          ? 'border-[#7C471E] bg-[#FAF6F0] text-[#7C471E]'
                          : 'border-[#E6DACA] bg-white text-[#2C1A10]'
                      }`}
                    >
                      <Icon className="h-5 w-5 shrink-0" />
                      <span className="truncate">{tr(item.labelKey)}</span>
                    </button>
                  );
                })}
            </div>
          </div>
        </div>
      )}

      {/* Global Invoice Modal */}
      <InvoiceModal
        sale={invoiceSale}
        shop={invoiceShop}
        settings={data.settings}
        shopBalanceDue={invoiceShopBalance}
        paymentSummary={invoicePaymentSummary}
        onAddPaymentForSale={(sale) => openPartialPayment(sale.shopId, sale.id)}
        onClose={() => setInvoiceSaleId(null)}
      />

      {/* Global Partial Payment Modal */}
      <PartialPaymentModal
        open={paymentModalOpen}
        data={data}
        initialShopId={paymentShopId}
        initialSaleId={paymentSaleId}
        getShopLedger={store.getShopLedger}
        getSalePaymentSummary={store.getSalePaymentSummary}
        onAddPayment={store.addPayment}
        onClose={() => setPaymentModalOpen(false)}
        onSuccess={(msg) => notify('success', msg)}
      />

      {/* Feedback Toast */}
      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
