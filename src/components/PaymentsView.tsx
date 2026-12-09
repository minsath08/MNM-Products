import { useState } from 'react';
import { Check, Copy, MessageCircle, Phone, Plus, Trash2, Wallet } from 'lucide-react';
import { AppData, Payment } from '../types';
import { tr, trPaymentMethod } from '../i18n';
import { formatCurrency, formatDate, formatWhatsAppPhone } from '../utils/format';
import { ActionResult } from '../hooks/useAppStore';
import { ConfirmDialog } from './ConfirmDialog';

interface PaymentsViewProps {
  data: AppData;
  getShopLedger: (shopId: string) => {
    totalBilled: number;
    totalPaid: number;
    balanceDue: number;
  };
  onOpenPartialPayment: (shopId?: string | null) => void;
  onDeletePayment: (id: string) => ActionResult;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

export function PaymentsView({
  data,
  getShopLedger,
  onOpenPartialPayment,
  onDeletePayment,
  onNotify,
}: PaymentsViewProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Payment | null>(null);

  // Pending shops sorted highest due first
  const pendingShops = data.shops
    .map((shop) => {
      const ledger = getShopLedger(shop.id);
      return {
        shop,
        totalBilled: ledger.totalBilled,
        totalPaid: ledger.totalPaid,
        balanceDue: ledger.balanceDue,
      };
    })
    .filter((entry) => entry.balanceDue > 0)
    .sort((a, b) => b.balanceDue - a.balanceDue);

  const totalPending = pendingShops.reduce((sum, s) => sum + s.balanceDue, 0);

  const buildReminderMessage = (shopName: string, ownerName: string, due: number) => {
    return `Hello ${ownerName || shopName}, friendly reminder from ${data.settings.businessName}: Your current pending payment balance is ${formatCurrency(due)}. Thank you!`;
  };

  const copyReminder = async (id: string, msg: string) => {
    try {
      await navigator.clipboard.writeText(msg);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // Ignore
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Summary + CTA */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-[#E6DACA] bg-white p-5 sm:flex-row sm:items-center">
        <div>
          <p className="text-xs font-medium text-[#6D5443]">{tr('pending_payments')}</p>
          <p className="mt-1 font-mono text-2xl font-bold text-amber-700 tabular-nums">
            {formatCurrency(totalPending)}
          </p>
        </div>
        <button
          type="button"
          onClick={() => onOpenPartialPayment(null)}
          disabled={data.shops.length === 0}
          className="flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-[#7C471E] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#633715] disabled:opacity-50 whitespace-nowrap"
        >
          <Plus className="h-4 w-4" />
          {tr('record_payment')}
        </button>
      </div>

      {/* Pending Payments List (sorted by highest due) */}
      <div className="rounded-2xl border border-[#E6DACA] bg-white p-5">
        <h2 className="mb-4 font-display text-base font-bold text-[#2C1A10]">
          {tr('pending_list')} ({pendingShops.length})
        </h2>

        {pendingShops.length === 0 ? (
          <div className="py-8 text-center">
            <Wallet className="mx-auto h-9 w-9 text-emerald-700/70" />
            <p className="mt-2 text-sm font-medium text-emerald-800">All shops are settled. No pending balances.</p>
          </div>
        ) : (
          <div className="divide-y divide-[#F0E8DC]">
            {pendingShops.map(({ shop, totalBilled, totalPaid, balanceDue }) => {
              const waPhone = formatWhatsAppPhone(shop.phone);
              const msg = buildReminderMessage(shop.shopName, shop.ownerName, balanceDue);
              const waHref = waPhone
                ? `https://wa.me/${waPhone}?text=${encodeURIComponent(msg)}`
                : `https://wa.me/?text=${encodeURIComponent(msg)}`;

              return (
                <div
                  key={shop.id}
                  className="flex flex-col justify-between gap-4 py-4 first:pt-1 last:pb-0 md:flex-row md:items-center"
                >
                  <div>
                    <h3 className="font-display text-base font-bold text-[#2C1A10]">{shop.shopName}</h3>
                    <p className="mt-0.5 text-xs text-[#6D5443]">
                      {shop.ownerName || 'Owner N/A'}
                      {shop.address ? ` · ${shop.address}` : ''}
                      {shop.phone ? ` · ${shop.phone}` : ''}
                    </p>
                    <p className="mt-1 font-mono text-xs text-[#6D5443] tabular-nums">
                      Total {formatCurrency(totalBilled)} − Paid {formatCurrency(totalPaid)}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <div className="mr-2 text-left md:text-right">
                      <p className="text-[11px] font-medium text-[#6D5443]">{tr('balance_due')}</p>
                      <p className="font-mono text-lg font-bold text-red-700 tabular-nums">
                        {formatCurrency(balanceDue)}
                      </p>
                    </div>

                    {shop.phone && (
                      <a
                        href={`tel:${shop.phone}`}
                        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#E6DACA] bg-[#FAF6F0] px-3.5 py-2 text-xs font-semibold text-[#2C1A10] hover:bg-[#EFE6D8]"
                      >
                        <Phone className="h-4 w-4 text-[#7C471E]" />
                        {tr('call')}
                      </a>
                    )}

                    <a
                      href={waHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-900 hover:bg-emerald-100"
                    >
                      <MessageCircle className="h-4 w-4 text-emerald-700" />
                      {tr('whatsapp_reminder')}
                    </a>

                    <button
                      type="button"
                      onClick={() => copyReminder(shop.id, msg)}
                      title="Copy reminder message"
                      className="inline-flex min-h-[44px] items-center gap-1 rounded-xl border border-[#E6DACA] bg-white px-3 py-2 text-xs font-semibold text-[#6D5443] hover:bg-[#FAF6F0]"
                    >
                      {copiedId === shop.id ? (
                        <Check className="h-4 w-4 text-emerald-700" />
                      ) : (
                        <Copy className="h-4 w-4" />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => onOpenPartialPayment(shop.id)}
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#7C471E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#633715]"
                    >
                      + Add Payment
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Recorded Payments History */}
      <div className="rounded-2xl border border-[#E6DACA] bg-white p-5">
        <h2 className="mb-4 font-display text-base font-bold text-[#2C1A10]">
          Installments / {tr('payments_history')} ({data.payments.length})
        </h2>

        {data.payments.length === 0 ? (
          <p className="py-6 text-center text-sm text-[#6D5443]">No installment payments recorded yet.</p>
        ) : (
          <div className="divide-y divide-[#F0E8DC]">
            {data.payments.map((pay) => (
              <div key={pay.id} className="flex items-center justify-between gap-3 py-3.5">
                <div>
                  <p className="font-semibold text-[#2C1A10]">
                    {pay.shopName}
                    {pay.invoiceNumber && (
                      <span className="ml-2 font-mono text-xs font-semibold text-[#7C471E]">
                        ({pay.invoiceNumber})
                      </span>
                    )}
                  </p>
                  <p className="text-xs text-[#6D5443]">
                    {formatDate(pay.date)} · {trPaymentMethod(pay.method)}
                    {pay.note ? ` · ${pay.note}` : ''}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-sm font-bold text-emerald-700 tabular-nums">
                    - {formatCurrency(pay.amount)}
                  </span>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(pay)}
                    className="flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg text-red-700 hover:bg-red-50"
                    title={tr('delete')}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Payment"
        message={
          deleteTarget
            ? `Delete payment of ${formatCurrency(deleteTarget.amount)} from ${deleteTarget.shopName}? The shop's balance due will increase accordingly.`
            : ''
        }
        confirmLabel={tr('delete')}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) {
            onDeletePayment(deleteTarget.id);
            onNotify('success', 'Payment deleted');
            setDeleteTarget(null);
          }
        }}
      />
    </div>
  );
}
