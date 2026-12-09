import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { AppData, Payment, PaymentMethod, Sale } from '../types';
import { tr, trPaymentMethod } from '../i18n';
import { formatCurrency, formatDate, getTodayISO } from '../utils/format';
import { ActionResult } from '../hooks/useAppStore';

interface PartialPaymentModalProps {
  open: boolean;
  data: AppData;
  initialShopId?: string | null;
  initialSaleId?: string | null;
  getShopLedger: (shopId: string) => {
    totalBilled: number;
    totalPaid: number;
    balanceDue: number;
    sales: Sale[];
  };
  getSalePaymentSummary: (sale: Sale) => {
    totalPaid: number;
    balanceDue: number;
  };
  onAddPayment: (input: Omit<Payment, 'id' | 'createdAt' | 'shopName'>) => ActionResult;
  onClose: () => void;
  onSuccess: (message: string) => void;
}

export function PartialPaymentModal({
  open,
  data,
  initialShopId,
  initialSaleId,
  getShopLedger,
  getSalePaymentSummary,
  onAddPayment,
  onClose,
  onSuccess,
}: PartialPaymentModalProps) {
  const [shopId, setShopId] = useState('');
  const [saleId, setSaleId] = useState('');
  const [date, setDate] = useState(getTodayISO());
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState<PaymentMethod>('Cash');
  const [note, setNote] = useState('');
  const [formError, setFormError] = useState('');

  useEffect(() => {
    if (!open) return;
    const targetSale = initialSaleId ? data.sales.find((s) => s.id === initialSaleId) : undefined;
    const resolvedShopId = targetSale?.shopId || initialShopId || data.shops[0]?.id || '';
    setShopId(resolvedShopId);
    setSaleId(targetSale?.id || '');
    setDate(getTodayISO());

    if (targetSale) {
      const due = getSalePaymentSummary(targetSale).balanceDue;
      setAmount(due > 0 ? String(due) : '');
    } else if (resolvedShopId) {
      const due = getShopLedger(resolvedShopId).balanceDue;
      setAmount(due > 0 ? String(due) : '');
    } else {
      setAmount('');
    }
    setMethod('Cash');
    setNote('');
    setFormError('');
  }, [open, initialShopId, initialSaleId, data.sales, data.shops, getShopLedger, getSalePaymentSummary]);

  if (!open) return null;

  const shopLedger = shopId
    ? getShopLedger(shopId)
    : { totalBilled: 0, totalPaid: 0, balanceDue: 0, sales: [] as Sale[] };

  const unpaidSalesForShop = shopLedger.sales
    .map((s) => ({ sale: s, summary: getSalePaymentSummary(s) }))
    .filter((entry) => entry.summary.balanceDue > 0 || entry.sale.id === saleId);

  const selectedSale = saleId ? shopLedger.sales.find((s) => s.id === saleId) : undefined;
  const selectedSaleSummary = selectedSale ? getSalePaymentSummary(selectedSale) : null;

  const baseTotal = selectedSale ? selectedSale.total : shopLedger.totalBilled;
  const basePaid = selectedSaleSummary ? selectedSaleSummary.totalPaid : shopLedger.totalPaid;
  const currentDue = selectedSaleSummary ? selectedSaleSummary.balanceDue : shopLedger.balanceDue;

  const parsedPaying = Number(amount);
  const payingNow = Number.isFinite(parsedPaying) && parsedPaying > 0 ? parsedPaying : 0;
  const remainingAfter = Math.round((currentDue - payingNow) * 100) / 100;
  const shopRemainingAfter = Math.round((shopLedger.balanceDue - payingNow) * 100) / 100;

  const handleShopChange = (nextShopId: string) => {
    setShopId(nextShopId);
    setSaleId('');
    const due = getShopLedger(nextShopId).balanceDue;
    setAmount(due > 0 ? String(due) : '');
  };

  const handleSaleChange = (nextSaleId: string) => {
    setSaleId(nextSaleId);
    if (nextSaleId) {
      const s = shopLedger.sales.find((item) => item.id === nextSaleId);
      if (s) {
        const due = getSalePaymentSummary(s).balanceDue;
        setAmount(due > 0 ? String(due) : '');
      }
    } else {
      setAmount(shopLedger.balanceDue > 0 ? String(shopLedger.balanceDue) : '');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!shopId) {
      setFormError('Please select a shop.');
      return;
    }
    if (!Number.isFinite(parsedPaying) || parsedPaying <= 0) {
      setFormError('Enter a payment amount greater than zero.');
      return;
    }

    const res = onAddPayment({
      shopId,
      saleId: saleId || undefined,
      date,
      amount: parsedPaying,
      method,
      note: note.trim() || (selectedSale ? `Installment for ${selectedSale.invoiceNumber}` : ''),
    });

    if (!res.ok) {
      setFormError(res.error || 'Could not record payment.');
      return;
    }

    const shopName = data.shops.find((s) => s.id === shopId)?.shopName || 'shop';
    onSuccess(
      `Deducted ${formatCurrency(parsedPaying)} for ${shopName}. New balance: ${formatCurrency(Math.max(0, shopRemainingAfter))}`
    );
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[2px]">
      <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-[#E6DACA] bg-white p-6 shadow-xl">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-lg font-bold text-[#2C1A10]">
            Add Partial / Full Payment
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg text-[#6D5443] hover:bg-[#FAF6F0]"
            aria-label={tr('close')}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {formError && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm font-medium text-red-800">
              {formError}
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#6D5443]">
              {tr('select_shop')} *
            </label>
            <select
              value={shopId}
              onChange={(e) => handleShopChange(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-[#E6DACA] bg-white px-3.5 text-sm text-[#2C1A10] focus:border-[#7C471E] focus:outline-none"
            >
              {data.shops.map((s) => {
                const due = getShopLedger(s.id).balanceDue;
                return (
                  <option key={s.id} value={s.id}>
                    {s.shopName} (Balance: {formatCurrency(due)})
                  </option>
                );
              })}
            </select>
          </div>

          {unpaidSalesForShop.length > 0 && (
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#6D5443]">
                Apply to Specific Bill (Optional)
              </label>
              <select
                value={saleId}
                onChange={(e) => handleSaleChange(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-[#E6DACA] bg-white px-3.5 text-sm text-[#2C1A10] focus:border-[#7C471E] focus:outline-none"
              >
                <option value="">
                  All Shop Bills (Overall Balance: {formatCurrency(shopLedger.balanceDue)})
                </option>
                {unpaidSalesForShop.map(({ sale, summary }) => (
                  <option key={sale.id} value={sale.id}>
                    {sale.invoiceNumber} · {formatDate(sale.date)} · Total {formatCurrency(sale.total)} · Bal{' '}
                    {formatCurrency(summary.balanceDue)}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Live Deduction Summary Box */}
          <div className="rounded-xl border border-[#E6DACA] bg-[#FAF6F0] p-4 space-y-2 text-sm">
            <div className="flex justify-between text-[#6D5443]">
              <span>{selectedSale ? `Bill Total (${selectedSale.invoiceNumber})` : 'Total Sales to Shop'}</span>
              <span className="font-mono font-semibold text-[#2C1A10] tabular-nums">
                {formatCurrency(baseTotal)}
              </span>
            </div>
            <div className="flex justify-between text-[#6D5443]">
              <span>Already Paid</span>
              <span className="font-mono text-emerald-700 tabular-nums">
                - {formatCurrency(basePaid)}
              </span>
            </div>
            <div className="flex justify-between border-t border-[#E6DACA] pt-2 font-semibold text-[#2C1A10]">
              <span>Current Balance Due</span>
              <span className="font-mono tabular-nums">{formatCurrency(currentDue)}</span>
            </div>
            <div className="flex justify-between text-[#7C471E]">
              <span>Paying Now (Deducting)</span>
              <span className="font-mono font-bold tabular-nums">- {formatCurrency(payingNow)}</span>
            </div>
            <div className="flex justify-between border-t border-dashed border-[#D6C5B0] pt-2 text-base font-bold">
              <span className={remainingAfter > 0 ? 'text-red-700' : 'text-emerald-700'}>
                Remaining Balance
              </span>
              <span
                className={`font-mono tabular-nums ${
                  remainingAfter > 0 ? 'text-red-700' : 'text-emerald-700'
                }`}
              >
                {formatCurrency(remainingAfter)}
              </span>
            </div>
            {selectedSale && shopLedger.balanceDue !== currentDue && (
              <div className="flex justify-between pt-1 text-xs text-[#6D5443]">
                <span>Overall Shop Balance After Payment</span>
                <span className="font-mono font-semibold tabular-nums">
                  {formatCurrency(shopRemainingAfter)}
                </span>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#6D5443]">
                Amount Received Now (Rs.) *
              </label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="e.g. 2000"
                className="min-h-[44px] w-full rounded-xl border border-[#E6DACA] px-3.5 font-mono text-base font-semibold text-[#2C1A10] focus:border-[#7C471E] focus:outline-none"
                required
              />
              {currentDue > 0 && (
                <div className="mt-2 flex gap-2">
                  <button
                    type="button"
                    onClick={() => setAmount(String(currentDue))}
                    className="rounded-lg border border-[#E6DACA] bg-[#FAF6F0] px-2.5 py-1 text-[11px] font-semibold text-[#4A2810] hover:bg-[#EFE6D8]"
                  >
                    Full ({formatCurrency(currentDue)})
                  </button>
                  <button
                    type="button"
                    onClick={() => setAmount(String(Math.round((currentDue / 2) * 100) / 100))}
                    className="rounded-lg border border-[#E6DACA] bg-[#FAF6F0] px-2.5 py-1 text-[11px] font-semibold text-[#4A2810] hover:bg-[#EFE6D8]"
                  >
                    Half
                  </button>
                </div>
              )}
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#6D5443]">
                {tr('payment_method')}
              </label>
              <select
                value={method}
                onChange={(e) => setMethod(e.target.value as PaymentMethod)}
                className="min-h-[44px] w-full rounded-xl border border-[#E6DACA] bg-white px-3.5 text-sm text-[#2C1A10] focus:border-[#7C471E] focus:outline-none"
              >
                <option value="Cash">{trPaymentMethod('Cash')}</option>
                <option value="Bank">{trPaymentMethod('Bank')}</option>
                <option value="Cheque">{trPaymentMethod('Cheque')}</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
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

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#6D5443]">
                {tr('notes')}
              </label>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="e.g. Part payment #1"
                className="min-h-[44px] w-full rounded-xl border border-[#E6DACA] px-3.5 text-sm text-[#2C1A10] focus:border-[#7C471E] focus:outline-none"
              />
            </div>
          </div>

          <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] rounded-xl border border-[#E6DACA] bg-white px-5 py-2.5 text-sm font-semibold text-[#2C1A10] hover:bg-[#FAF6F0]"
            >
              {tr('cancel')}
            </button>
            <button
              type="submit"
              className="min-h-[44px] rounded-xl bg-[#7C471E] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#633715]"
            >
              Save Payment & Update Balance
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
