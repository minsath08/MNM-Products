import { useState } from 'react';
import { Download, Printer } from 'lucide-react';
import { AppData, UnitType } from '../types';
import { tr } from '../i18n';
import { downloadCSV, formatCurrency, formatDate, formatQty, getTodayISO } from '../utils/format';

type ReportType = 'daily' | 'monthly' | 'shop' | 'product' | 'stock';

interface ReportsViewProps {
  data: AppData;
  getShopLedger: (shopId: string) => {
    totalBilled: number;
    totalPaid: number;
    balanceDue: number;
    sales: AppData['sales'];
  };
}

export function ReportsView({ data, getShopLedger }: ReportsViewProps) {
  const today = getTodayISO();
  const [reportType, setReportType] = useState<ReportType>('daily');
  const [selectedDate, setSelectedDate] = useState(today);
  const [selectedMonth, setSelectedMonth] = useState(today.slice(0, 7)); // YYYY-MM

  // 1. Daily Sales Data
  const dailySales = data.sales.filter((s) => s.date === selectedDate);
  const dailyTotal = dailySales.reduce((sum, s) => sum + s.total, 0);
  const dailyPaid = dailySales.reduce((sum, s) => sum + s.paidNow, 0);

  // 2. Monthly Data (day by day summary)
  const monthlySales = data.sales.filter((s) => s.date.startsWith(selectedMonth));
  const monthlyExpenses = data.expenses.filter((e) => e.date.startsWith(selectedMonth));
  const monthlyByDayMap = new Map<string, { date: string; count: number; total: number; paidNow: number }>();
  for (const s of monthlySales) {
    const cur = monthlyByDayMap.get(s.date) || { date: s.date, count: 0, total: 0, paidNow: 0 };
    cur.count += 1;
    cur.total += s.total;
    cur.paidNow += s.paidNow;
    monthlyByDayMap.set(s.date, cur);
  }
  const monthlyDays = Array.from(monthlyByDayMap.values()).sort((a, b) => a.date.localeCompare(b.date));
  const monthlyTotalSales = monthlySales.reduce((sum, s) => sum + s.total, 0);
  const monthlyTotalExpenses = monthlyExpenses.reduce((sum, e) => sum + e.amount, 0);

  // 3. Shop-wise Data
  const shopRows = data.shops
    .map((shop) => {
      const l = getShopLedger(shop.id);
      return {
        shopId: shop.id,
        shopName: shop.shopName,
        phone: shop.phone,
        invoicesCount: l.sales.length,
        totalSales: l.totalBilled,
        totalPaid: l.totalPaid,
        balanceDue: l.balanceDue,
      };
    })
    .sort((a, b) => b.totalSales - a.totalSales);

  // 4. Product-wise Data
  const productAgg = new Map<
    string,
    { productId: string; productName: string; unitType: UnitType; qtySold: number; amount: number }
  >();
  for (const sale of data.sales) {
    const ratio = sale.subtotal > 0 ? Math.max(0, (sale.subtotal - sale.discount) / sale.subtotal) : 1;
    for (const item of sale.items) {
      const cur = productAgg.get(item.productId) || {
        productId: item.productId,
        productName: item.productName,
        unitType: item.unitType,
        qtySold: 0,
        amount: 0,
      };
      cur.qtySold += item.quantity;
      cur.amount += item.lineTotal * ratio;
      productAgg.set(item.productId, cur);
    }
  }
  const productRows = Array.from(productAgg.values()).sort((a, b) => b.amount - a.amount);

  // 5. Stock Report Data
  const stockRows = data.products.map((p) => ({
    ...p,
    costValue: p.currentStock * p.costPrice,
    retailValue: p.currentStock * p.sellingPrice,
  }));
  const totalStockCostValue = stockRows.reduce((sum, r) => sum + r.costValue, 0);
  const totalStockRetailValue = stockRows.reduce((sum, r) => sum + r.retailValue, 0);

  const handleExportCSV = () => {
    if (reportType === 'daily') {
      downloadCSV(
        `mnm-daily-sales-${selectedDate}.csv`,
        ['Invoice', 'Date', 'Shop', 'Subtotal (Rs.)', 'Discount (Rs.)', 'Total (Rs.)', 'Paid Now (Rs.)'],
        dailySales.map((s) => [
          s.invoiceNumber,
          formatDate(s.date),
          s.shopName,
          s.subtotal.toFixed(2),
          s.discount.toFixed(2),
          s.total.toFixed(2),
          s.paidNow.toFixed(2),
        ])
      );
    } else if (reportType === 'monthly') {
      downloadCSV(
        `mnm-monthly-report-${selectedMonth}.csv`,
        ['Date', 'Invoices', 'Total Sales (Rs.)', 'Paid at Billing (Rs.)'],
        monthlyDays.map((d) => [formatDate(d.date), d.count, d.total.toFixed(2), d.paidNow.toFixed(2)])
      );
    } else if (reportType === 'shop') {
      downloadCSV(
        `mnm-shop-report-${today}.csv`,
        ['Shop Name', 'Phone', 'Invoices', 'Total Sales (Rs.)', 'Total Paid (Rs.)', 'Balance Due (Rs.)'],
        shopRows.map((r) => [
          r.shopName,
          r.phone,
          r.invoicesCount,
          r.totalSales.toFixed(2),
          r.totalPaid.toFixed(2),
          r.balanceDue.toFixed(2),
        ])
      );
    } else if (reportType === 'product') {
      downloadCSV(
        `mnm-product-sales-${today}.csv`,
        ['Product Name', 'Unit', 'Quantity Sold', 'Sales Amount (Rs.)'],
        productRows.map((r) => [
          r.productName,
          r.unitType === 'PCS' ? 'pcs' : 'KG',
          r.unitType === 'PCS' ? Math.round(r.qtySold) : r.qtySold.toFixed(2),
          r.amount.toFixed(2),
        ])
      );
    } else {
      downloadCSV(
        `mnm-stock-report-${today}.csv`,
        [
          'Product Name',
          'Category',
          'Unit',
          'Current Stock',
          'Cost Price (Rs.)',
          'Selling Price (Rs.)',
          'Stock Cost Value (Rs.)',
          'Stock Retail Value (Rs.)',
        ],
        stockRows.map((r) => [
          r.name,
          r.category,
          r.unitType === 'PCS' ? 'pcs' : 'KG',
          r.unitType === 'PCS' ? Math.round(r.currentStock) : r.currentStock.toFixed(2),
          r.costPrice.toFixed(2),
          r.sellingPrice.toFixed(2),
          r.costValue.toFixed(2),
          r.retailValue.toFixed(2),
        ])
      );
    }
  };

  const reportTitles: Record<ReportType, string> = {
    daily: `Daily Sales Report (${formatDate(selectedDate)})`,
    monthly: `Monthly Report (${selectedMonth})`,
    shop: 'Shop-wise Sales & Balance Report',
    product: 'Product-wise Sales Report',
    stock: 'Current Stock Valuation Report',
  };

  return (
    <div className="space-y-5">
      {/* Report Type Selector + Export Controls */}
      <div className="no-print flex flex-col justify-between gap-3 lg:flex-row lg:items-center">
        <div className="flex flex-wrap items-center gap-1 rounded-xl border border-[#E6DACA] bg-[#F4EDE3] p-1">
          {(
            [
              ['daily', 'Daily Sales'],
              ['monthly', 'Monthly'],
              ['shop', 'Shop-wise'],
              ['product', 'Product-wise'],
              ['stock', 'Stock Report'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setReportType(id)}
              className={`min-h-[38px] rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                reportType === id ? 'bg-white text-[#2C1A10] shadow-xs' : 'text-[#6D5443] hover:text-[#2C1A10]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {reportType === 'daily' && (
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="min-h-[44px] rounded-xl border border-[#E6DACA] bg-white px-3.5 text-sm text-[#2C1A10]"
            />
          )}
          {reportType === 'monthly' && (
            <input
              type="month"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="min-h-[44px] rounded-xl border border-[#E6DACA] bg-white px-3.5 text-sm text-[#2C1A10]"
            />
          )}

          <button
            type="button"
            onClick={handleExportCSV}
            className="flex min-h-[44px] items-center gap-2 rounded-xl border border-[#E6DACA] bg-white px-4 py-2 text-sm font-semibold text-[#2C1A10] hover:bg-[#FAF6F0] whitespace-nowrap"
          >
            <Download className="h-4 w-4 text-[#7C471E]" />
            {tr('export_csv')}
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="flex min-h-[44px] items-center gap-2 rounded-xl bg-[#7C471E] px-4 py-2 text-sm font-semibold text-white hover:bg-[#633715] whitespace-nowrap"
          >
            <Printer className="h-4 w-4" />
            {tr('print_pdf')}
          </button>
        </div>
      </div>

      {/* Printable Report Surface */}
      <div className="print-container rounded-2xl border border-[#E6DACA] bg-white p-5 sm:p-6">
        <div className="mb-5 flex flex-col justify-between gap-2 border-b border-[#E6DACA] pb-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-semibold text-[#7C471E]">{data.settings.businessName}</p>
            <h2 className="mt-0.5 font-display text-lg font-bold text-[#2C1A10]">
              {reportTitles[reportType]}
            </h2>
          </div>
          <p className="font-mono text-xs text-[#6D5443]">Generated: {formatDate(today)}</p>
        </div>

        {/* 1. Daily Sales */}
        {reportType === 'daily' && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <div className="rounded-xl bg-[#FAF6F0] p-3.5">
                <p className="text-xs text-[#6D5443]">Invoices</p>
                <p className="mt-1 font-mono text-lg font-bold text-[#2C1A10]">{dailySales.length}</p>
              </div>
              <div className="rounded-xl bg-[#FAF6F0] p-3.5">
                <p className="text-xs text-[#6D5443]">Total Sales</p>
                <p className="mt-1 font-mono text-lg font-bold text-[#2C1A10] tabular-nums">
                  {formatCurrency(dailyTotal)}
                </p>
              </div>
              <div className="rounded-xl bg-[#FAF6F0] p-3.5">
                <p className="text-xs text-[#6D5443]">Paid at Billing</p>
                <p className="mt-1 font-mono text-lg font-bold text-emerald-700 tabular-nums">
                  {formatCurrency(dailyPaid)}
                </p>
              </div>
            </div>

            {dailySales.length === 0 ? (
              <p className="py-6 text-center text-sm text-[#6D5443]">No sales recorded on {formatDate(selectedDate)}.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-[#E6DACA] text-xs font-semibold text-[#6D5443]">
                    <tr>
                      <th className="py-2.5 pr-3">Invoice</th>
                      <th className="py-2.5 px-3">Shop</th>
                      <th className="py-2.5 px-3">Items</th>
                      <th className="py-2.5 px-3 text-right">Total</th>
                      <th className="py-2.5 pl-3 text-right">Paid</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F0E8DC]">
                    {dailySales.map((s) => (
                      <tr key={s.id}>
                        <td className="py-3 pr-3 font-mono font-semibold text-[#7C471E]">{s.invoiceNumber}</td>
                        <td className="py-3 px-3 font-medium text-[#2C1A10]">{s.shopName}</td>
                        <td className="py-3 px-3 text-xs text-[#6D5443]">
                          {s.items.map((i) => `${i.productName} (${formatQty(i.quantity, i.unitType)})`).join(', ')}
                        </td>
                        <td className="py-3 px-3 text-right font-mono font-semibold tabular-nums">
                          {formatCurrency(s.total)}
                        </td>
                        <td className="py-3 pl-3 text-right font-mono text-emerald-700 tabular-nums">
                          {formatCurrency(s.paidNow)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* 2. Monthly Report */}
        {reportType === 'monthly' && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <div className="rounded-xl bg-[#FAF6F0] p-3.5">
                <p className="text-xs text-[#6D5443]">Monthly Invoices</p>
                <p className="mt-1 font-mono text-lg font-bold text-[#2C1A10]">{monthlySales.length}</p>
              </div>
              <div className="rounded-xl bg-[#FAF6F0] p-3.5">
                <p className="text-xs text-[#6D5443]">Monthly Sales</p>
                <p className="mt-1 font-mono text-lg font-bold text-[#2C1A10] tabular-nums">
                  {formatCurrency(monthlyTotalSales)}
                </p>
              </div>
              <div className="rounded-xl bg-[#FAF6F0] p-3.5">
                <p className="text-xs text-[#6D5443]">Monthly Expenses</p>
                <p className="mt-1 font-mono text-lg font-bold text-red-700 tabular-nums">
                  {formatCurrency(monthlyTotalExpenses)}
                </p>
              </div>
            </div>

            {monthlyDays.length === 0 ? (
              <p className="py-6 text-center text-sm text-[#6D5443]">No sales recorded in {selectedMonth}.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-[#E6DACA] text-xs font-semibold text-[#6D5443]">
                    <tr>
                      <th className="py-2.5 pr-3">Date</th>
                      <th className="py-2.5 px-3 text-right">Invoices</th>
                      <th className="py-2.5 px-3 text-right">Sales Total</th>
                      <th className="py-2.5 pl-3 text-right">Paid at Billing</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F0E8DC]">
                    {monthlyDays.map((d) => (
                      <tr key={d.date}>
                        <td className="py-3 pr-3 font-mono text-[#2C1A10]">{formatDate(d.date)}</td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums">{d.count}</td>
                        <td className="py-3 px-3 text-right font-mono font-semibold tabular-nums">
                          {formatCurrency(d.total)}
                        </td>
                        <td className="py-3 pl-3 text-right font-mono text-emerald-700 tabular-nums">
                          {formatCurrency(d.paidNow)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* 3. Shop-wise Report */}
        {reportType === 'shop' && (
          <div className="overflow-x-auto">
            {shopRows.length === 0 ? (
              <p className="py-6 text-center text-sm text-[#6D5443]">No shops registered.</p>
            ) : (
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[#E6DACA] text-xs font-semibold text-[#6D5443]">
                  <tr>
                    <th className="py-2.5 pr-3">Shop</th>
                    <th className="py-2.5 px-3 text-right">Invoices</th>
                    <th className="py-2.5 px-3 text-right">Total Sales</th>
                    <th className="py-2.5 px-3 text-right">Total Paid</th>
                    <th className="py-2.5 pl-3 text-right">Balance Due</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0E8DC]">
                  {shopRows.map((r) => (
                    <tr key={r.shopId}>
                      <td className="py-3 pr-3">
                        <p className="font-semibold text-[#2C1A10]">{r.shopName}</p>
                        {r.phone && <p className="font-mono text-xs text-[#6D5443]">{r.phone}</p>}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums">{r.invoicesCount}</td>
                      <td className="py-3 px-3 text-right font-mono font-semibold tabular-nums">
                        {formatCurrency(r.totalSales)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono text-emerald-700 tabular-nums">
                        {formatCurrency(r.totalPaid)}
                      </td>
                      <td
                        className={`py-3 pl-3 text-right font-mono font-bold tabular-nums ${
                          r.balanceDue > 0 ? 'text-red-700' : 'text-emerald-700'
                        }`}
                      >
                        {formatCurrency(r.balanceDue)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}

        {/* 4. Product-wise Report */}
        {reportType === 'product' && (
          <div className="overflow-x-auto">
            {productRows.length === 0 ? (
              <p className="py-6 text-center text-sm text-[#6D5443]">No product sales recorded yet.</p>
            ) : (
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[#E6DACA] text-xs font-semibold text-[#6D5443]">
                  <tr>
                    <th className="py-2.5 pr-3">Product</th>
                    <th className="py-2.5 px-3 text-right">Quantity Sold</th>
                    <th className="py-2.5 pl-3 text-right">Total Sales Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0E8DC]">
                  {productRows.map((r) => (
                    <tr key={r.productId}>
                      <td className="py-3 pr-3 font-semibold text-[#2C1A10]">{r.productName}</td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                        {formatQty(r.qtySold, r.unitType)}
                      </td>
                      <td className="py-3 pl-3 text-right font-mono font-bold tabular-nums whitespace-nowrap">
                        {formatCurrency(r.amount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}

        {/* 5. Stock Report */}
        {reportType === 'stock' && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-xl bg-[#FAF6F0] p-3.5">
                <p className="text-xs text-[#6D5443]">Total Stock Cost Value</p>
                <p className="mt-1 font-mono text-lg font-bold text-[#2C1A10] tabular-nums">
                  {formatCurrency(totalStockCostValue)}
                </p>
              </div>
              <div className="rounded-xl bg-[#FAF6F0] p-3.5">
                <p className="text-xs text-[#6D5443]">Total Stock Selling Value</p>
                <p className="mt-1 font-mono text-lg font-bold text-emerald-800 tabular-nums">
                  {formatCurrency(totalStockRetailValue)}
                </p>
              </div>
            </div>

            {stockRows.length === 0 ? (
              <p className="py-6 text-center text-sm text-[#6D5443]">No products in inventory.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-[#E6DACA] text-xs font-semibold text-[#6D5443]">
                    <tr>
                      <th className="py-2.5 pr-3">Product</th>
                      <th className="py-2.5 px-3 text-right">Current Stock</th>
                      <th className="py-2.5 px-3 text-right">Cost / Unit</th>
                      <th className="py-2.5 px-3 text-right">Cost Value</th>
                      <th className="py-2.5 pl-3 text-right">Retail Value</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F0E8DC]">
                    {stockRows.map((r) => (
                      <tr key={r.id}>
                        <td className="py-3 pr-3">
                          <span className="font-semibold text-[#2C1A10]">{r.name}</span>
                          <span className="ml-2 text-xs text-[#6D5443]">{r.category}</span>
                        </td>
                        <td className="py-3 px-3 text-right font-mono font-semibold tabular-nums whitespace-nowrap">
                          {formatQty(r.currentStock, r.unitType)}
                        </td>
                        <td className="py-3 px-3 text-right font-mono text-[#6D5443] tabular-nums whitespace-nowrap">
                          {formatCurrency(r.costPrice)}
                        </td>
                        <td className="py-3 px-3 text-right font-mono font-semibold tabular-nums whitespace-nowrap">
                          {formatCurrency(r.costValue)}
                        </td>
                        <td className="py-3 pl-3 text-right font-mono text-emerald-800 tabular-nums whitespace-nowrap">
                          {formatCurrency(r.retailValue)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
