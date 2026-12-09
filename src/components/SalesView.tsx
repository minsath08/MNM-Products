import { useEffect, useState } from 'react';
import {
  AlertCircle,
  Edit2,
  Eye,
  Plus,
  Receipt,
  Search,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import { AppData, PaymentMethod, Sale, SaleItem } from '../types';
import { tr, trPaymentMethod } from '../i18n';
import {
  formatCurrency,
  formatDate,
  formatQty,
  getTodayISO,
  isValidQuantityForUnit,
} from '../utils/format';
import { ActionResult } from '../hooks/useAppStore';
import { ConfirmDialog } from './ConfirmDialog';

interface DraftLine {
  key: string;
  productId: string;
  quantity: string;
  unitPrice: string;
}

interface SalesViewProps {
  data: AppData;
  initialPreselectedShopId?: string | null;
  openCreateTrigger?: number;
  getSalePaymentSummary: (sale: Sale) => {
    totalPaid: number;
    balanceDue: number;
  };
  onCreateSale: (payload: {
    shopId: string;
    date: string;
    items: SaleItem[];
    discount: number;
    paidNow: number;
    paymentMethod: PaymentMethod;
    note: string;
  }) => ActionResult;
  onUpdateSale: (
    saleId: string,
    payload: {
      shopId: string;
      date: string;
      items: SaleItem[];
      discount: number;
      paidNow: number;
      paymentMethod: PaymentMethod;
      note: string;
    }
  ) => ActionResult;
  onDeleteSale: (saleId: string) => ActionResult;
  onViewInvoice: (sale: Sale) => void;
  onAddPaymentForSale: (sale: Sale) => void;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

export function SalesView({
  data,
  initialPreselectedShopId,
  openCreateTrigger,
  getSalePaymentSummary,
  onCreateSale,
  onUpdateSale,
  onDeleteSale,
  onViewInvoice,
  onAddPaymentForSale,
  onNotify,
}: SalesViewProps) {
  const [search, setSearch] = useState('');
  const [builderOpen, setBuilderOpen] = useState(false);
  const [editingSale, setEditingSale] = useState<Sale | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Sale | null>(null);

  // Builder state
  const [shopId, setShopId] = useState('');
  const [date, setDate] = useState(getTodayISO());
  const [lines, setLines] = useState<DraftLine[]>([]);
  const [discount, setDiscount] = useState('0');
  const [paidNow, setPaidNow] = useState('0');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Cash');
  const [note, setNote] = useState('');
  const [builderError, setBuilderError] = useState('');

  const startNewSale = (preShopId?: string | null) => {
    setEditingSale(null);
    setShopId(preShopId || data.shops[0]?.id || '');
    setDate(getTodayISO());
    const firstProd = data.products[0];
    setLines(
      firstProd
        ? [
            {
              key: `line_${Date.now()}`,
              productId: firstProd.id,
              quantity: '1',
              unitPrice: String(firstProd.sellingPrice),
            },
          ]
        : []
    );
    setDiscount('0');
    setPaidNow('0');
    setPaymentMethod('Cash');
    setNote('');
    setBuilderError('');
    setBuilderOpen(true);
  };

  useEffect(() => {
    if (openCreateTrigger && openCreateTrigger > 0) {
      startNewSale(initialPreselectedShopId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openCreateTrigger]);

  const startEditSale = (sale: Sale) => {
    setEditingSale(sale);
    setShopId(sale.shopId);
    setDate(sale.date);
    setLines(
      sale.items.map((item, idx) => ({
        key: `line_${sale.id}_${idx}`,
        productId: item.productId,
        quantity: String(item.quantity),
        unitPrice: String(item.unitPrice),
      }))
    );
    setDiscount(String(sale.discount));
    setPaidNow(String(sale.paidNow));
    setPaymentMethod(sale.paymentMethod);
    setNote(sale.note);
    setBuilderError('');
    setBuilderOpen(true);
  };

  const addLine = () => {
    const firstProd = data.products[0];
    if (!firstProd) return;
    setLines((prev) => [
      ...prev,
      {
        key: `line_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        productId: firstProd.id,
        quantity: '1',
        unitPrice: String(firstProd.sellingPrice),
      },
    ]);
  };

  const removeLine = (key: string) => {
    setLines((prev) => prev.filter((l) => l.key !== key));
  };

  const updateLineProduct = (key: string, nextProductId: string) => {
    const prod = data.products.find((p) => p.id === nextProductId);
    setLines((prev) =>
      prev.map((l) =>
        l.key === key
          ? {
              ...l,
              productId: nextProductId,
              unitPrice: prod ? String(prod.sellingPrice) : l.unitPrice,
            }
          : l
      )
    );
  };

  const updateLineField = (key: string, field: 'quantity' | 'unitPrice', value: string) => {
    setLines((prev) => prev.map((l) => (l.key === key ? { ...l, [field]: value } : l)));
  };

  // Available stock accounting for editing sale's previously deducted stock
  const getAvailableStockForBuilder = (productId: string): number => {
    const prod = data.products.find((p) => p.id === productId);
    if (!prod) return 0;
    if (!editingSale) return prod.currentStock;
    const oldQty = editingSale.items
      .filter((i) => i.productId === productId)
      .reduce((sum, i) => sum + i.quantity, 0);
    return prod.currentStock + oldQty;
  };

  // Compute live totals & stock warnings
  const requestedTotalsByProduct: Record<string, number> = {};
  const computedLines = lines.map((line) => {
    const prod = data.products.find((p) => p.id === line.productId);
    const qty = Number(line.quantity);
    const price = Number(line.unitPrice);
    const validQty = prod ? isValidQuantityForUnit(qty, prod.unitType) : false;
    const validPrice = Number.isFinite(price) && price >= 0;
    const lineTotal = validQty && validPrice ? Math.round(qty * price * 100) / 100 : 0;

    if (prod && Number.isFinite(qty) && qty > 0) {
      requestedTotalsByProduct[prod.id] = (requestedTotalsByProduct[prod.id] || 0) + qty;
    }

    return {
      ...line,
      product: prod,
      qty,
      price,
      validQty,
      validPrice,
      lineTotal,
    };
  });

  const subtotal = Math.round(computedLines.reduce((sum, l) => sum + l.lineTotal, 0) * 100) / 100;
  const discountNum = Math.max(0, Number(discount) || 0);
  const grandTotal = Math.max(0, Math.round((subtotal - discountNum) * 100) / 100);
  const paidNowNum = Math.max(0, Number(paidNow) || 0);
  const balanceDue = Math.round((grandTotal - paidNowNum) * 100) / 100;

  const handleSubmitSale = (e: React.FormEvent) => {
    e.preventDefault();
    if (!shopId) {
      setBuilderError('Please select a shop.');
      return;
    }
    if (lines.length === 0) {
      setBuilderError('Add at least one product line.');
      return;
    }

    for (const l of computedLines) {
      if (!l.product) {
        setBuilderError('Select a valid product for all rows.');
        return;
      }
      if (!l.validQty) {
        setBuilderError(
          l.product.unitType === 'PCS'
            ? `"${l.product.name}" is counted in pcs — enter a whole number (no decimals).`
            : `Enter a valid KG quantity (> 0) for "${l.product.name}".`
        );
        return;
      }
      if (!l.validPrice) {
        setBuilderError(`Enter a valid price for "${l.product.name}".`);
        return;
      }
    }

    // Check aggregated stock across lines
    for (const [prodId, reqQty] of Object.entries(requestedTotalsByProduct)) {
      const prod = data.products.find((p) => p.id === prodId);
      if (!prod) continue;
      const avail = getAvailableStockForBuilder(prodId);
      if (reqQty > avail + 1e-9) {
        setBuilderError(
          `Insufficient stock for "${prod.name}". Requested ${formatQty(reqQty, prod.unitType)}, available ${formatQty(avail, prod.unitType)}.`
        );
        return;
      }
    }

    if (discountNum > subtotal) {
      setBuilderError('Discount cannot exceed subtotal.');
      return;
    }

    const items: SaleItem[] = computedLines.map((l) => ({
      productId: l.product!.id,
      productName: l.product!.name,
      unitType: l.product!.unitType,
      quantity: l.qty,
      unitPrice: l.price,
      costPrice: l.product!.costPrice,
      lineTotal: l.lineTotal,
    }));

    const payload = {
      shopId,
      date,
      items,
      discount: discountNum,
      paidNow: paidNowNum,
      paymentMethod,
      note,
    };

    const res = editingSale ? onUpdateSale(editingSale.id, payload) : onCreateSale(payload);
    if (!res.ok) {
      setBuilderError(res.error || 'Could not save sale.');
      return;
    }

    onNotify('success', editingSale ? `Updated ${editingSale.invoiceNumber}` : 'Sale saved & stock updated');
    setBuilderOpen(false);
  };

  const filteredSales = data.sales.filter((s) => {
    const q = search.toLowerCase().trim();
    if (!q) return true;
    return (
      s.invoiceNumber.toLowerCase().includes(q) ||
      s.shopName.toLowerCase().includes(q) ||
      formatDate(s.date).includes(q)
    );
  });

  return (
    <div className="space-y-5">
      {/* Header Bar */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#6D5443]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search invoice, shop, date..."
            className="min-h-[44px] w-full rounded-xl border border-[#E6DACA] bg-white pr-4 pl-10 text-sm text-[#2C1A10] placeholder:text-[#9A8170] focus:border-[#7C471E] focus:outline-none"
          />
        </div>

        <button
          type="button"
          onClick={() => startNewSale(null)}
          disabled={data.shops.length === 0 || data.products.length === 0}
          className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#7C471E] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#633715] disabled:opacity-50 whitespace-nowrap"
        >
          <Plus className="h-4 w-4" />
          {tr('create_sale')}
        </button>
      </div>

      {(data.shops.length === 0 || data.products.length === 0) && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-[#4A2810]">
          Add at least one product and one shop before creating a sale bill.
        </div>
      )}

      {/* Sales List */}
      {filteredSales.length === 0 ? (
        <div className="rounded-2xl border border-[#E6DACA] bg-white p-10 text-center">
          <Receipt className="mx-auto h-10 w-10 text-[#9A8170]" />
          <p className="mt-3 font-display text-base font-semibold text-[#2C1A10]">No sales recorded</p>
          <p className="mt-1 text-sm text-[#6D5443]">Create a shop sale to deduct stock and generate an invoice.</p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-[#E6DACA] bg-white">
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#E6DACA] bg-[#FAF6F0] text-xs font-semibold text-[#6D5443]">
                <tr>
                  <th className="px-4 py-3">Invoice</th>
                  <th className="px-4 py-3">{tr('date')}</th>
                  <th className="px-4 py-3">{tr('shop_name')}</th>
                  <th className="px-4 py-3">Items</th>
                  <th className="px-4 py-3 text-right">{tr('grand_total')}</th>
                  <th className="px-4 py-3 text-right">Paid</th>
                  <th className="px-4 py-3 text-right">Balance</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0E8DC]">
                {filteredSales.map((sale) => {
                  const summary = getSalePaymentSummary(sale);
                  return (
                    <tr key={sale.id} className="hover:bg-[#FAF6F0]/60">
                      <td className="px-4 py-3.5 font-mono font-bold text-[#7C471E]">{sale.invoiceNumber}</td>
                      <td className="px-4 py-3.5 font-mono text-xs text-[#6D5443]">{formatDate(sale.date)}</td>
                      <td className="px-4 py-3.5 font-semibold text-[#2C1A10]">{sale.shopName}</td>
                      <td className="px-4 py-3.5 text-xs text-[#6D5443]">
                        {sale.items.map((i) => `${i.productName} (${formatQty(i.quantity, i.unitType)})`).join(', ')}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono font-bold text-[#2C1A10] tabular-nums whitespace-nowrap">
                        {formatCurrency(sale.total)}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono text-emerald-700 tabular-nums whitespace-nowrap">
                        {formatCurrency(summary.totalPaid)}
                      </td>
                      <td className="px-4 py-3.5 text-right whitespace-nowrap">
                        <span
                          className={`font-mono font-bold tabular-nums ${
                            summary.balanceDue > 0 ? 'text-red-700' : 'text-emerald-700'
                          }`}
                        >
                          {formatCurrency(summary.balanceDue)}
                        </span>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex items-center justify-end gap-1">
                          {summary.balanceDue > 0 && (
                            <button
                              type="button"
                              onClick={() => onAddPaymentForSale(sale)}
                              title="Add partial or full payment"
                              className="flex min-h-[38px] items-center gap-1 rounded-lg bg-emerald-50 px-2.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 whitespace-nowrap"
                            >
                              <Wallet className="h-3.5 w-3.5" />
                              + Pay
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onViewInvoice(sale)}
                            title={tr('invoice')}
                            className="flex min-h-[38px] items-center gap-1 rounded-lg px-2.5 text-xs font-semibold text-[#7C471E] hover:bg-[#FAF6F0]"
                          >
                            <Eye className="h-4 w-4" />
                            {tr('invoice')}
                          </button>
                          <button
                            type="button"
                            onClick={() => startEditSale(sale)}
                            title={tr('edit')}
                            className="flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg text-[#6D5443] hover:bg-[#FAF6F0]"
                          >
                            <Edit2 className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(sale)}
                            title={tr('delete')}
                            className="flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg text-red-700 hover:bg-red-50"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Sales Cards */}
          <div className="divide-y divide-[#F0E8DC] md:hidden">
            {filteredSales.map((sale) => {
              const summary = getSalePaymentSummary(sale);
              return (
                <div key={sale.id} className="p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="font-mono text-xs font-bold text-[#7C471E]">{sale.invoiceNumber}</span>
                      <span className="mx-1.5 text-xs text-[#9A8170]">·</span>
                      <span className="font-mono text-xs text-[#6D5443]">{formatDate(sale.date)}</span>
                      <h3 className="mt-0.5 font-display text-base font-bold text-[#2C1A10]">{sale.shopName}</h3>
                    </div>
                    <div className="text-right">
                      <p className="font-mono text-base font-bold text-[#2C1A10] tabular-nums">
                        {formatCurrency(sale.total)}
                      </p>
                      <p className="font-mono text-xs text-emerald-700 tabular-nums">
                        Paid {formatCurrency(summary.totalPaid)}
                      </p>
                      <p
                        className={`font-mono text-xs font-bold tabular-nums ${
                          summary.balanceDue > 0 ? 'text-red-700' : 'text-emerald-700'
                        }`}
                      >
                        Bal {formatCurrency(summary.balanceDue)}
                      </p>
                    </div>
                  </div>
                  <p className="mt-2 text-xs text-[#6D5443]">
                    {sale.items.map((i) => `${i.productName} (${formatQty(i.quantity, i.unitType)})`).join(' · ')}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {summary.balanceDue > 0 && (
                      <button
                        type="button"
                        onClick={() => onAddPaymentForSale(sale)}
                        className="flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-700 px-3 text-xs font-semibold text-white"
                      >
                        <Wallet className="h-4 w-4" />
                        + Pay
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onViewInvoice(sale)}
                      className="flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#FAF6F0] px-3 text-xs font-semibold text-[#7C471E]"
                    >
                      <Eye className="h-4 w-4" />
                      {tr('invoice')}
                    </button>
                    <button
                      type="button"
                      onClick={() => startEditSale(sale)}
                      className="flex min-h-[44px] items-center justify-center gap-1 rounded-xl border border-[#E6DACA] px-4 text-xs font-semibold text-[#2C1A10]"
                    >
                      <Edit2 className="h-4 w-4" />
                      {tr('edit')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(sale)}
                      className="flex min-h-[44px] items-center justify-center rounded-xl border border-red-200 bg-red-50 px-3.5 text-red-700"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Create / Edit Sale Builder Modal */}
      {builderOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-2 sm:p-4 backdrop-blur-[2px]">
          <div className="flex max-h-[94vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-[#E6DACA] bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#E6DACA] bg-[#FAF6F0] px-5 py-4">
              <h3 className="font-display text-lg font-bold text-[#2C1A10]">
                {editingSale ? `${tr('edit_sale')} (${editingSale.invoiceNumber})` : tr('create_sale')}
              </h3>
              <button
                type="button"
                onClick={() => setBuilderOpen(false)}
                className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg text-[#6D5443] hover:bg-[#EFE6D8]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitSale} className="flex-1 overflow-y-auto p-5 space-y-5">
              {builderError && (
                <div className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{builderError}</span>
                </div>
              )}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[#6D5443]">
                    {tr('select_shop')} *
                  </label>
                  <select
                    value={shopId}
                    onChange={(e) => setShopId(e.target.value)}
                    className="min-h-[44px] w-full rounded-xl border border-[#E6DACA] bg-white px-3.5 text-sm text-[#2C1A10] focus:border-[#7C471E] focus:outline-none"
                    required
                  >
                    {data.shops.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.shopName} {s.address ? `(${s.address})` : ''}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[#6D5443]">
                    {tr('date')} ({formatDate(date)})
                  </label>
                  <input
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="min-h-[44px] w-full rounded-xl border border-[#E6DACA] px-3.5 text-sm text-[#2C1A10] focus:border-[#7C471E] focus:outline-none"
                    required
                  />
                </div>
              </div>

              {/* Items Section */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="font-display text-sm font-bold text-[#2C1A10]">Items</h4>
                  <button
                    type="button"
                    onClick={addLine}
                    className="flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#7C471E] px-3 py-1.5 text-xs font-semibold text-[#7C471E] hover:bg-[#FAF6F0]"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    {tr('add_item')}
                  </button>
                </div>

                <div className="space-y-3">
                  {computedLines.map((line) => {
                    const avail = line.product ? getAvailableStockForBuilder(line.product.id) : 0;
                    const reqForProd = line.product ? requestedTotalsByProduct[line.product.id] || 0 : 0;
                    const overStock = line.product ? reqForProd > avail + 1e-9 : false;
                    const isDecimalOnPcs =
                      line.product?.unitType === 'PCS' &&
                      line.quantity !== '' &&
                      !Number.isInteger(Number(line.quantity));

                    return (
                      <div
                        key={line.key}
                        className={`rounded-xl border p-3.5 ${
                          overStock || isDecimalOnPcs
                            ? 'border-red-300 bg-red-50/40'
                            : 'border-[#E6DACA] bg-[#FAF6F0]/60'
                        }`}
                      >
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-12 sm:items-end">
                          <div className="sm:col-span-5">
                            <label className="mb-1 block text-[11px] font-semibold text-[#6D5443]">
                              Product
                            </label>
                            <select
                              value={line.productId}
                              onChange={(e) => updateLineProduct(line.key, e.target.value)}
                              className="min-h-[44px] w-full rounded-xl border border-[#E6DACA] bg-white px-3 text-sm text-[#2C1A10] focus:border-[#7C471E] focus:outline-none"
                            >
                              {data.products.map((p) => {
                                const pAvail = getAvailableStockForBuilder(p.id);
                                return (
                                  <option key={p.id} value={p.id}>
                                    {p.name} ({formatQty(pAvail, p.unitType)} avail)
                                  </option>
                                );
                              })}
                            </select>
                          </div>

                          <div className="sm:col-span-3">
                            <label className="mb-1 block text-[11px] font-semibold text-[#6D5443]">
                              {tr('quantity')} ({line.product?.unitType === 'PCS' ? 'pcs' : 'KG'})
                            </label>
                            <input
                              type="number"
                              step={line.product?.unitType === 'PCS' ? '1' : '0.01'}
                              min={line.product?.unitType === 'PCS' ? '1' : '0.01'}
                              value={line.quantity}
                              onChange={(e) => updateLineField(line.key, 'quantity', e.target.value)}
                              className="min-h-[44px] w-full rounded-xl border border-[#E6DACA] bg-white px-3 font-mono text-sm text-[#2C1A10] focus:border-[#7C471E] focus:outline-none"
                              required
                            />
                          </div>

                          <div className="sm:col-span-3">
                            <label className="mb-1 block text-[11px] font-semibold text-[#6D5443]">
                              {tr('unit_price')} (Rs.)
                            </label>
                            <input
                              type="number"
                              step="0.01"
                              min="0"
                              value={line.unitPrice}
                              onChange={(e) => updateLineField(line.key, 'unitPrice', e.target.value)}
                              className="min-h-[44px] w-full rounded-xl border border-[#E6DACA] bg-white px-3 font-mono text-sm text-[#2C1A10] focus:border-[#7C471E] focus:outline-none"
                              required
                            />
                          </div>

                          <div className="flex items-center justify-between sm:col-span-1 sm:justify-end">
                            <span className="font-mono text-xs font-bold text-[#2C1A10] sm:hidden">
                              {formatCurrency(line.lineTotal)}
                            </span>
                            {lines.length > 1 && (
                              <button
                                type="button"
                                onClick={() => removeLine(line.key)}
                                className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg text-red-700 hover:bg-red-100"
                                title="Remove item"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            )}
                          </div>
                        </div>

                        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                          <div>
                            {overStock && line.product && (
                              <span className="font-semibold text-red-700">
                                Exceeds stock! Only {formatQty(avail, line.product.unitType)} available.
                              </span>
                            )}
                            {!overStock && isDecimalOnPcs && (
                              <span className="font-semibold text-red-700">
                                Whole numbers only for pcs items.
                              </span>
                            )}
                          </div>
                          <span className="hidden font-mono font-semibold text-[#2C1A10] tabular-nums sm:inline">
                            {tr('line_total')}: {formatCurrency(line.lineTotal)}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Totals & Payment */}
              <div className="grid grid-cols-1 gap-4 rounded-xl border border-[#E6DACA] bg-[#FAF6F0] p-4 sm:grid-cols-2">
                <div className="space-y-3">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#6D5443]">
                      {tr('discount')} (Rs.)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={discount}
                      onChange={(e) => setDiscount(e.target.value)}
                      className="min-h-[44px] w-full rounded-xl border border-[#E6DACA] bg-white px-3.5 font-mono text-sm text-[#2C1A10] focus:border-[#7C471E] focus:outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-[#6D5443]">
                        {tr('paid_now')} (Rs.)
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        value={paidNow}
                        onChange={(e) => setPaidNow(e.target.value)}
                        className="min-h-[44px] w-full rounded-xl border border-[#E6DACA] bg-white px-3.5 font-mono text-sm text-[#2C1A10] focus:border-[#7C471E] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-[#6D5443]">
                        {tr('payment_method')}
                      </label>
                      <select
                        value={paymentMethod}
                        onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                        className="min-h-[44px] w-full rounded-xl border border-[#E6DACA] bg-white px-3 text-sm text-[#2C1A10] focus:border-[#7C471E] focus:outline-none"
                      >
                        <option value="Cash">{trPaymentMethod('Cash')}</option>
                        <option value="Bank">{trPaymentMethod('Bank')}</option>
                        <option value="Cheque">{trPaymentMethod('Cheque')}</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#6D5443]">
                      {tr('notes')}
                    </label>
                    <input
                      type="text"
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      placeholder="Optional delivery or bill note"
                      className="min-h-[44px] w-full rounded-xl border border-[#E6DACA] bg-white px-3.5 text-sm text-[#2C1A10] focus:border-[#7C471E] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="flex flex-col justify-between rounded-xl border border-[#E6DACA] bg-white p-4">
                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between text-[#6D5443]">
                      <span>{tr('subtotal')}</span>
                      <span className="font-mono tabular-nums">{formatCurrency(subtotal)}</span>
                    </div>
                    <div className="flex justify-between text-[#6D5443]">
                      <span>{tr('discount')}</span>
                      <span className="font-mono tabular-nums">-{formatCurrency(discountNum)}</span>
                    </div>
                    <div className="flex justify-between border-t border-[#E6DACA] pt-2 text-lg font-bold text-[#2C1A10]">
                      <span>{tr('grand_total')}</span>
                      <span className="font-mono tabular-nums">{formatCurrency(grandTotal)}</span>
                    </div>
                    <div className="flex justify-between text-emerald-700">
                      <span>{tr('paid_now')}</span>
                      <span className="font-mono font-semibold tabular-nums">{formatCurrency(paidNowNum)}</span>
                    </div>
                    <div className="flex justify-between border-t border-dashed border-[#E6DACA] pt-2 font-bold">
                      <span className={balanceDue > 0 ? 'text-red-700' : 'text-emerald-700'}>
                        {tr('balance_due')}
                      </span>
                      <span
                        className={`font-mono tabular-nums ${
                          balanceDue > 0 ? 'text-red-700' : 'text-emerald-700'
                        }`}
                      >
                        {formatCurrency(balanceDue)}
                      </span>
                    </div>
                  </div>

                  <div className="mt-4 flex flex-col-reverse gap-2 sm:flex-row">
                    <button
                      type="button"
                      onClick={() => setBuilderOpen(false)}
                      className="min-h-[46px] flex-1 rounded-xl border border-[#E6DACA] bg-white px-4 text-sm font-semibold text-[#2C1A10] hover:bg-[#FAF6F0]"
                    >
                      {tr('cancel')}
                    </button>
                    <button
                      type="submit"
                      className="min-h-[46px] flex-1 rounded-xl bg-[#7C471E] px-4 text-sm font-semibold text-white hover:bg-[#633715]"
                    >
                      {tr('save')}
                    </button>
                  </div>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Sale"
        message={
          deleteTarget
            ? `Delete invoice ${deleteTarget.invoiceNumber} for ${deleteTarget.shopName}? Sold item quantities will be restored back to stock.`
            : ''
        }
        confirmLabel={tr('delete')}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) {
            onDeleteSale(deleteTarget.id);
            onNotify('success', `Deleted ${deleteTarget.invoiceNumber} & restored stock`);
            setDeleteTarget(null);
          }
        }}
      />
    </div>
  );
}
