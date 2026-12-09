import { AlertTriangle, ArrowRight, PackagePlus, Receipt, Wallet } from 'lucide-react';
import { AppData, NavTab } from '../types';
import { tr } from '../i18n';
import { formatCurrency, formatQty, getCurrentMonthRange, getTodayISO, offsetDaysISO } from '../utils/format';
import { Sales30DaysChart, TopProductsChart, TopShopsChart } from './Charts';

interface DashboardViewProps {
  data: AppData;
  getShopLedger: (shopId: string) => { balanceDue: number; totalBilled: number; totalPaid: number };
  onNavigate: (tab: NavTab) => void;
  onStartNewSale: () => void;
  onClearSampleData: () => void;
}

export function DashboardView({
  data,
  getShopLedger,
  onNavigate,
  onStartNewSale,
  onClearSampleData,
}: DashboardViewProps) {
  const today = getTodayISO();
  const monthRange = getCurrentMonthRange();

  const todaySales = data.sales
    .filter((s) => s.date === today)
    .reduce((sum, s) => sum + s.total, 0);

  const monthSales = data.sales
    .filter((s) => s.date >= monthRange.start && s.date <= monthRange.end)
    .reduce((sum, s) => sum + s.total, 0);

  const totalPending = data.shops.reduce((sum, shop) => {
    const { balanceDue } = getShopLedger(shop.id);
    return sum + Math.max(0, balanceDue);
  }, 0);

  const totalStockCostValue = data.products.reduce(
    (sum, p) => sum + p.currentStock * p.costPrice,
    0
  );

  const lowStockProducts = data.products.filter((p) => p.currentStock <= p.lowStockAlert);

  // Last 30 days sales series
  const dailySeries = Array.from({ length: 30 }, (_, i) => {
    const dateISO = offsetDaysISO(i - 29);
    const total = data.sales
      .filter((s) => s.date === dateISO)
      .reduce((sum, s) => sum + s.total, 0);
    return { date: dateISO, total };
  });

  // Top 5 shops
  const topShops = data.shops
    .map((shop) => ({
      shopId: shop.id,
      shopName: shop.shopName,
      totalSales: data.sales
        .filter((s) => s.shopId === shop.id)
        .reduce((sum, s) => sum + s.total, 0),
    }))
    .filter((s) => s.totalSales > 0)
    .sort((a, b) => b.totalSales - a.totalSales)
    .slice(0, 5);

  // Top selling products
  const productAgg = new Map<
    string,
    { productId: string; productName: string; unitType: 'KG' | 'PCS'; totalQty: number; totalAmount: number }
  >();
  for (const sale of data.sales) {
    for (const item of sale.items) {
      const existing = productAgg.get(item.productId);
      if (existing) {
        existing.totalQty += item.quantity;
        existing.totalAmount += item.lineTotal;
      } else {
        productAgg.set(item.productId, {
          productId: item.productId,
          productName: item.productName,
          unitType: item.unitType,
          totalQty: item.quantity,
          totalAmount: item.lineTotal,
        });
      }
    }
  }
  const topProducts = Array.from(productAgg.values())
    .sort((a, b) => b.totalAmount - a.totalAmount)
    .slice(0, 5);

  return (
    <div className="space-y-6">
      {data.isSampleData && (
        <div className="flex flex-col justify-between gap-3 rounded-2xl border border-amber-300/70 bg-amber-50/90 px-4 py-3.5 sm:flex-row sm:items-center">
          <div className="text-sm text-[#4A2810]">
            <span className="font-semibold">Sample test data loaded.</span>{' '}
            Explore sales, stock, and invoices freely, or clear it when ready to enter your real business records.
          </div>
          <button
            type="button"
            onClick={onClearSampleData}
            className="min-h-[40px] shrink-0 rounded-xl border border-amber-400 bg-white px-4 py-2 text-xs font-semibold text-[#4A2810] transition-colors hover:bg-amber-100 whitespace-nowrap"
          >
            {tr('clear_sample')}
          </button>
        </div>
      )}

      {/* Quick Actions Strip */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <button
          type="button"
          onClick={onStartNewSale}
          className="flex min-h-[52px] items-center justify-between rounded-2xl bg-[#7C471E] px-5 py-3.5 text-left text-white transition-colors hover:bg-[#633715]"
        >
          <div className="flex items-center gap-3">
            <Receipt className="h-5 w-5 shrink-0" />
            <span className="font-display text-base font-semibold">{tr('create_sale')}</span>
          </div>
          <ArrowRight className="h-4 w-4 shrink-0 opacity-80" />
        </button>

        <button
          type="button"
          onClick={() => onNavigate('products')}
          className="flex min-h-[52px] items-center justify-between rounded-2xl border border-[#E6DACA] bg-white px-5 py-3.5 text-left text-[#2C1A10] transition-colors hover:bg-[#FAF6F0]"
        >
          <div className="flex items-center gap-3">
            <PackagePlus className="h-5 w-5 shrink-0 text-[#7C471E]" />
            <span className="font-display text-base font-semibold">{tr('add_stock')}</span>
          </div>
          <ArrowRight className="h-4 w-4 shrink-0 text-[#6D5443]" />
        </button>

        <button
          type="button"
          onClick={() => onNavigate('payments')}
          className="flex min-h-[52px] items-center justify-between rounded-2xl border border-[#E6DACA] bg-white px-5 py-3.5 text-left text-[#2C1A10] transition-colors hover:bg-[#FAF6F0]"
        >
          <div className="flex items-center gap-3">
            <Wallet className="h-5 w-5 shrink-0 text-[#7C471E]" />
            <span className="font-display text-base font-semibold">{tr('record_payment')}</span>
          </div>
          <ArrowRight className="h-4 w-4 shrink-0 text-[#6D5443]" />
        </button>
      </div>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <div className="rounded-2xl border border-[#E6DACA] bg-white p-5">
          <p className="text-xs font-medium text-[#6D5443]">{tr('today_sales')}</p>
          <p className="mt-2 font-mono text-2xl font-bold text-[#2C1A10] tabular-nums">
            {formatCurrency(todaySales)}
          </p>
        </div>

        <div className="rounded-2xl border border-[#E6DACA] bg-white p-5">
          <p className="text-xs font-medium text-[#6D5443]">{tr('month_sales')}</p>
          <p className="mt-2 font-mono text-2xl font-bold text-[#2C1A10] tabular-nums">
            {formatCurrency(monthSales)}
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('payments')}
          className="rounded-2xl border border-[#E6DACA] bg-white p-5 text-left transition-colors hover:bg-[#FAF6F0]"
        >
          <p className="text-xs font-medium text-[#6D5443]">{tr('pending_payments')}</p>
          <p
            className={`mt-2 font-mono text-2xl font-bold tabular-nums ${
              totalPending > 0 ? 'text-amber-700' : 'text-emerald-700'
            }`}
          >
            {formatCurrency(totalPending)}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('products')}
          className="rounded-2xl border border-[#E6DACA] bg-white p-5 text-left transition-colors hover:bg-[#FAF6F0]"
        >
          <p className="text-xs font-medium text-[#6D5443]">{tr('stock_value')}</p>
          <p className="mt-2 font-mono text-2xl font-bold text-[#2C1A10] tabular-nums">
            {formatCurrency(totalStockCostValue)}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('products')}
          className="rounded-2xl border border-[#E6DACA] bg-white p-5 text-left transition-colors hover:bg-[#FAF6F0]"
        >
          <p className="text-xs font-medium text-[#6D5443]">{tr('low_stock_alerts')}</p>
          <div className="mt-2 flex items-center gap-2">
            <span
              className={`font-mono text-2xl font-bold tabular-nums ${
                lowStockProducts.length > 0 ? 'text-red-700' : 'text-emerald-700'
              }`}
            >
              {lowStockProducts.length}
            </span>
            {lowStockProducts.length > 0 && (
              <span className="inline-flex items-center gap-1 rounded-md bg-red-50 px-2 py-0.5 text-xs font-semibold text-red-700">
                <AlertTriangle className="h-3.5 w-3.5" />
                {tr('low_stock_badge')}
              </span>
            )}
          </div>
        </button>
      </div>

      {/* Low Stock Alert Strip */}
      <div className="rounded-2xl border border-[#E6DACA] bg-white p-5">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-display text-base font-bold text-[#2C1A10]">
            {tr('low_stock_alerts')}
          </h2>
          <button
            type="button"
            onClick={() => onNavigate('products')}
            className="min-h-[36px] text-xs font-semibold text-[#7C471E] hover:underline whitespace-nowrap"
          >
            {tr('nav_products')} →
          </button>
        </div>

        {lowStockProducts.length === 0 ? (
          <p className="mt-3 text-sm text-emerald-800">{tr('all_stock_healthy')}</p>
        ) : (
          <div className="mt-3 divide-y divide-[#F0E8DC]">
            {lowStockProducts.map((p) => (
              <div key={p.id} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-1 last:pb-0">
                <div>
                  <p className="text-sm font-semibold text-[#2C1A10]">{p.name}</p>
                  <p className="text-xs text-[#6D5443]">
                    {p.category} · Alert below {formatQty(p.lowStockAlert, p.unitType)}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-mono text-sm font-bold text-red-700 tabular-nums">
                    {formatQty(p.currentStock, p.unitType)}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-md bg-red-100 px-2.5 py-1 text-xs font-semibold text-red-800">
                    <AlertTriangle className="h-3.5 w-3.5" />
                    {tr('low_stock_badge')}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-2xl border border-[#E6DACA] bg-white p-5 lg:col-span-12">
          <h2 className="mb-4 font-display text-base font-bold text-[#2C1A10]">
            {tr('sales_30_days')}
          </h2>
          <Sales30DaysChart data={dailySeries} />
        </div>

        <div className="rounded-2xl border border-[#E6DACA] bg-white p-5 lg:col-span-6">
          <h2 className="mb-4 font-display text-base font-bold text-[#2C1A10]">
            {tr('top_shops')}
          </h2>
          <TopShopsChart data={topShops} />
        </div>

        <div className="rounded-2xl border border-[#E6DACA] bg-white p-5 lg:col-span-6">
          <h2 className="mb-4 font-display text-base font-bold text-[#2C1A10]">
            {tr('top_products')}
          </h2>
          <TopProductsChart data={topProducts} />
        </div>
      </div>
    </div>
  );
}
