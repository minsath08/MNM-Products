import { useState } from 'react';
import { Check, Copy, MessageCircle, Plus, Printer, X } from 'lucide-react';
import { BusinessSettings, Payment, Sale, Shop } from '../types';
import { tr } from '../i18n';
import { formatCurrency, formatDate, formatQty, formatWhatsAppPhone } from '../utils/format';

interface InvoiceModalProps {
  sale: Sale | null;
  shop: Shop | undefined;
  settings: BusinessSettings;
  shopBalanceDue?: number;
  paymentSummary?: {
    paidAtBilling: number;
    installments: Payment[];
    installmentsPaid: number;
    totalPaid: number;
    balanceDue: number;
  };
  onAddPaymentForSale?: (sale: Sale) => void;
  onClose: () => void;
}

export function InvoiceModal({
  sale,
  shop,
  settings,
  shopBalanceDue,
  paymentSummary,
  onAddPaymentForSale,
  onClose,
}: InvoiceModalProps) {
  const [copied, setCopied] = useState(false);

  if (!sale) return null;

  const totalPaid = paymentSummary ? paymentSummary.totalPaid : sale.paidNow;
  const installmentsPaid = paymentSummary ? paymentSummary.installmentsPaid : 0;
  const installments = paymentSummary ? paymentSummary.installments : [];
  const invoiceBalance = paymentSummary
    ? paymentSummary.balanceDue
    : Math.max(0, Math.round((sale.total - sale.paidNow) * 100) / 100);

  const buildWhatsAppText = () => {
    const lines: string[] = [
      `*${settings.businessName}*`,
      settings.phone ? `Tel: ${settings.phone}` : '',
      `--------------------------`,
      `Invoice: *${sale.invoiceNumber}*`,
      `Date: ${formatDate(sale.date)}`,
      `Shop: *${sale.shopName}*`,
      `--------------------------`,
      ...sale.items.map(
        (item) =>
          `${item.productName}: ${formatQty(item.quantity, item.unitType)} x ${formatCurrency(item.unitPrice)} = *${formatCurrency(item.lineTotal)}*`
      ),
      `--------------------------`,
      `Subtotal: ${formatCurrency(sale.subtotal)}`,
      sale.discount > 0 ? `Discount: -${formatCurrency(sale.discount)}` : '',
      `*Grand Total: ${formatCurrency(sale.total)}*`,
      `Paid at Billing: ${formatCurrency(sale.paidNow)}`,
      installmentsPaid > 0 ? `Installments Paid: ${formatCurrency(installmentsPaid)}` : '',
      `Total Paid: ${formatCurrency(totalPaid)}`,
      `Invoice Balance Due: *${formatCurrency(invoiceBalance)}*`,
      typeof shopBalanceDue === 'number' && shopBalanceDue > 0
        ? `Total Shop Due: *${formatCurrency(shopBalanceDue)}*`
        : '',
      `--------------------------`,
      settings.invoiceFooter,
    ].filter(Boolean);
    return lines.join('\n');
  };

  const handleCopyText = async () => {
    try {
      await navigator.clipboard.writeText(buildWhatsAppText());
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard blocked fallback ignored
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const waPhone = shop?.phone ? formatWhatsAppPhone(shop.phone) : '';
  const waHref = waPhone
    ? `https://wa.me/${waPhone}?text=${encodeURIComponent(buildWhatsAppText())}`
    : `https://wa.me/?text=${encodeURIComponent(buildWhatsAppText())}`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 sm:p-6 backdrop-blur-[2px] print:static print:bg-white print:p-0">
      <div className="print-container flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[#E6DACA] bg-white shadow-2xl print:max-h-none print:rounded-none print:border-none print:shadow-none">
        {/* Top Modal Controls (hidden on print) */}
        <div className="no-print flex items-center justify-between border-b border-[#E6DACA] bg-[#FAF6F0] px-5 py-3.5">
          <h3 className="font-display text-base font-bold text-[#2C1A10]">
            {tr('invoice')} · {sale.invoiceNumber}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg text-[#6D5443] hover:bg-[#EFE6D8]"
            aria-label={tr('close')}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Printable Invoice Body */}
        <div className="flex-1 overflow-y-auto p-6 sm:p-8 print:overflow-visible print:p-0">
          {/* Business Header */}
          <div className="flex flex-col justify-between gap-4 border-b border-[#E6DACA] pb-5 sm:flex-row sm:items-start">
            <div>
              <h2 className="font-display text-2xl font-extrabold tracking-tight text-[#4A2810]">
                {settings.businessName}
              </h2>
              {settings.address && <p className="mt-1 text-xs text-[#6D5443]">{settings.address}</p>}
              {settings.phone && (
                <p className="mt-0.5 font-mono text-xs text-[#6D5443]">Tel: {settings.phone}</p>
              )}
            </div>

            <div className="sm:text-right">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#6D5443]">
                {tr('invoice')}
              </p>
              <p className="mt-0.5 font-mono text-lg font-bold text-[#2C1A10]">{sale.invoiceNumber}</p>
              <p className="mt-0.5 font-mono text-xs text-[#6D5443]">
                {tr('date')}: {formatDate(sale.date)}
              </p>
            </div>
          </div>

          {/* Customer Shop Info */}
          <div className="mt-5 flex flex-wrap justify-between gap-4 rounded-xl bg-[#FAF6F0] p-4 print:border print:border-neutral-200 print:bg-neutral-50">
            <div>
              <p className="text-xs font-semibold text-[#6D5443]">Bill To</p>
              <p className="mt-0.5 font-display text-base font-bold text-[#2C1A10]">{sale.shopName}</p>
              {shop?.ownerName && <p className="text-xs text-[#6D5443]">{shop.ownerName}</p>}
              {shop?.address && <p className="text-xs text-[#6D5443]">{shop.address}</p>}
            </div>
            <div className="text-left sm:text-right">
              {shop?.phone && <p className="font-mono text-xs text-[#6D5443]">Tel: {shop.phone}</p>}
              {sale.note && <p className="mt-1 text-xs text-[#4A2810]">Note: {sale.note}</p>}
            </div>
          </div>

          {/* Items Table */}
          <div className="mt-5 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#E6DACA] text-xs font-semibold text-[#6D5443]">
                <tr>
                  <th className="py-2.5 pr-3">#</th>
                  <th className="py-2.5 pr-3">Item</th>
                  <th className="py-2.5 px-3 text-right">{tr('quantity')}</th>
                  <th className="py-2.5 px-3 text-right">{tr('unit_price')}</th>
                  <th className="py-2.5 pl-3 text-right">{tr('line_total')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0E8DC]">
                {sale.items.map((item, idx) => (
                  <tr key={`${item.productId}_${idx}`}>
                    <td className="py-3 pr-3 font-mono text-xs text-[#6D5443]">{idx + 1}</td>
                    <td className="py-3 pr-3 font-medium text-[#2C1A10]">{item.productName}</td>
                    <td className="py-3 px-3 text-right font-mono text-[#2C1A10] tabular-nums whitespace-nowrap">
                      {formatQty(item.quantity, item.unitType)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-[#6D5443] tabular-nums whitespace-nowrap">
                      {formatCurrency(item.unitPrice)}
                    </td>
                    <td className="py-3 pl-3 text-right font-mono font-semibold text-[#2C1A10] tabular-nums whitespace-nowrap">
                      {formatCurrency(item.lineTotal)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Totals */}
          <div className="mt-5 flex justify-end border-t border-[#E6DACA] pt-4">
            <div className="w-full max-w-xs space-y-2 text-sm">
              <div className="flex justify-between text-[#6D5443]">
                <span>{tr('subtotal')}</span>
                <span className="font-mono tabular-nums">{formatCurrency(sale.subtotal)}</span>
              </div>
              {sale.discount > 0 && (
                <div className="flex justify-between text-[#6D5443]">
                  <span>{tr('discount')}</span>
                  <span className="font-mono text-emerald-700 tabular-nums">
                    -{formatCurrency(sale.discount)}
                  </span>
                </div>
              )}
              <div className="flex justify-between border-t border-[#E6DACA] pt-2 text-base font-bold text-[#2C1A10]">
                <span>{tr('grand_total')}</span>
                <span className="font-mono tabular-nums">{formatCurrency(sale.total)}</span>
              </div>
              <div className="flex justify-between text-emerald-800">
                <span>
                  Paid at Billing ({sale.paymentMethod})
                </span>
                <span className="font-mono font-semibold tabular-nums">{formatCurrency(sale.paidNow)}</span>
              </div>
              {installments.length > 0 && (
                <div className="space-y-1 border-t border-[#F0E8DC] pt-1.5 text-xs text-emerald-800">
                  {installments.map((inst) => (
                    <div key={inst.id} className="flex justify-between">
                      <span>
                        Installment ({formatDate(inst.date)} · {inst.method})
                      </span>
                      <span className="font-mono tabular-nums">- {formatCurrency(inst.amount)}</span>
                    </div>
                  ))}
                  <div className="flex justify-between font-semibold">
                    <span>Total Paid</span>
                    <span className="font-mono tabular-nums">{formatCurrency(totalPaid)}</span>
                  </div>
                </div>
              )}
              <div className="flex justify-between border-t border-dashed border-[#E6DACA] pt-2 font-bold">
                <span className={invoiceBalance > 0 ? 'text-red-700' : 'text-emerald-700'}>
                  Invoice Balance Due
                </span>
                <span
                  className={`font-mono tabular-nums ${
                    invoiceBalance > 0 ? 'text-red-700' : 'text-emerald-700'
                  }`}
                >
                  {formatCurrency(invoiceBalance)}
                </span>
              </div>
              {typeof shopBalanceDue === 'number' && (
                <div className="flex justify-between text-xs text-[#6D5443]">
                  <span>Total Shop Account Due</span>
                  <span className="font-mono font-semibold tabular-nums">{formatCurrency(shopBalanceDue)}</span>
                </div>
              )}
            </div>
          </div>

          {settings.invoiceFooter && (
            <p className="mt-8 border-t border-[#F0E8DC] pt-4 text-center text-xs text-[#6D5443]">
              {settings.invoiceFooter}
            </p>
          )}
        </div>

        {/* Action Buttons (hidden on print) */}
        <div className="no-print flex flex-wrap items-center justify-end gap-2 border-t border-[#E6DACA] bg-[#FAF6F0] px-5 py-3.5">
          {invoiceBalance > 0 && onAddPaymentForSale && (
            <button
              type="button"
              onClick={() => onAddPaymentForSale(sale)}
              className="mr-auto flex min-h-[44px] items-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800"
            >
              <Plus className="h-4 w-4" />
              Add Payment
            </button>
          )}

          <button
            type="button"
            onClick={handleCopyText}
            className="flex min-h-[44px] items-center gap-2 rounded-xl border border-[#E6DACA] bg-white px-4 py-2 text-sm font-semibold text-[#2C1A10] hover:bg-[#FAF6F0]"
          >
            {copied ? <Check className="h-4 w-4 text-emerald-700" /> : <Copy className="h-4 w-4" />}
            {copied ? 'Copied Text' : 'Copy WhatsApp Text'}
          </button>

          <a
            href={waHref}
            target="_blank"
            rel="noopener noreferrer"
            className="flex min-h-[44px] items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2 text-sm font-semibold text-emerald-900 hover:bg-emerald-100"
          >
            <MessageCircle className="h-4 w-4 text-emerald-700" />
            WhatsApp
          </a>

          <button
            type="button"
            onClick={handlePrint}
            className="flex min-h-[44px] items-center gap-2 rounded-xl bg-[#7C471E] px-5 py-2 text-sm font-semibold text-white hover:bg-[#633715]"
          >
            <Printer className="h-4 w-4" />
            {tr('print_pdf')}
          </button>
        </div>
      </div>
    </div>
  );
}
