import { useState } from 'react';
import {
  ArrowLeft,
  Edit2,
  MapPin,
  MessageCircle,
  Phone,
  Plus,
  Receipt,
  Search,
  Store,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import { AppData, Payment, Sale, Shop } from '../types';
import { tr, trPaymentMethod } from '../i18n';
import { formatCurrency, formatDate, formatWhatsAppPhone } from '../utils/format';
import { ActionResult } from '../hooks/useAppStore';
import { ConfirmDialog } from './ConfirmDialog';

interface ShopsViewProps {
  data: AppData;
  getShopLedger: (shopId: string) => {
    totalBilled: number;
    totalPaid: number;
    balanceDue: number;
    sales: Sale[];
    payments: Payment[];
  };
  getSalePaymentSummary: (sale: Sale) => {
    totalPaid: number;
    balanceDue: number;
  };
  onAddShop: (input: Omit<Shop, 'id' | 'createdAt'>) => ActionResult;
  onUpdateShop: (id: string, updates: Omit<Shop, 'id' | 'createdAt'>) => ActionResult;
  onDeleteShop: (id: string) => ActionResult;
  onViewInvoice: (sale: Sale) => void;
  onNewSaleForShop: (shopId: string) => void;
  onRecordPaymentForShop: (shopId: string, saleId?: string) => void;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

export function ShopsView({
  data,
  getShopLedger,
  getSalePaymentSummary,
  onAddShop,
  onUpdateShop,
  onDeleteShop,
  onViewInvoice,
  onNewSaleForShop,
  onRecordPaymentForShop,
  onNotify,
}: ShopsViewProps) {
  const [search, setSearch] = useState('');
  const [selectedShopId, setSelectedShopId] = useState<string | null>(null);

  // Add/Edit Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingShop, setEditingShop] = useState<Shop | null>(null);
  const [shopName, setShopName] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState('');

  // Delete confirmation
  const [deleteTarget, setDeleteTarget] = useState<Shop | null>(null);

  const selectedShop = selectedShopId ? data.shops.find((s) => s.id === selectedShopId) || null : null;

  const filteredShops = data.shops.filter((s) => {
    const q = search.toLowerCase().trim();
    if (!q) return true;
    return (
      s.shopName.toLowerCase().includes(q) ||
      s.ownerName.toLowerCase().includes(q) ||
      s.address.toLowerCase().includes(q) ||
      s.phone.includes(q)
    );
  });

  const openAddModal = () => {
    setEditingShop(null);
    setShopName('');
    setOwnerName('');
    setPhone('');
    setAddress('');
    setNotes('');
    setFormError('');
    setModalOpen(true);
  };

  const openEditModal = (shop: Shop) => {
    setEditingShop(shop);
    setShopName(shop.shopName);
    setOwnerName(shop.ownerName);
    setPhone(shop.phone);
    setAddress(shop.address);
    setNotes(shop.notes);
    setFormError('');
    setModalOpen(true);
  };

  const handleSaveShop = (e: React.FormEvent) => {
    e.preventDefault();
    if (!shopName.trim()) {
      setFormError('Shop name is required.');
      return;
    }
    const payload = {
      shopName: shopName.trim(),
      ownerName: ownerName.trim(),
      phone: phone.trim(),
      address: address.trim(),
      notes: notes.trim(),
    };
    if (editingShop) {
      onUpdateShop(editingShop.id, payload);
      onNotify('success', `Updated ${payload.shopName}`);
    } else {
      onAddShop(payload);
      onNotify('success', `Added ${payload.shopName}`);
    }
    setModalOpen(false);
  };

  // Shop Detail View
  if (selectedShop) {
    const ledger = getShopLedger(selectedShop.id);
    const waPhone = formatWhatsAppPhone(selectedShop.phone);
    const waReminderText = encodeURIComponent(
      `Hello ${selectedShop.ownerName || selectedShop.shopName}, friendly reminder from ${data.settings.businessName}: Your current pending balance is ${formatCurrency(ledger.balanceDue)}. Thank you!`
    );

    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setSelectedShopId(null)}
            className="flex min-h-[44px] items-center gap-2 rounded-xl border border-[#E6DACA] bg-white px-4 py-2 text-sm font-semibold text-[#2C1A10] hover:bg-[#FAF6F0]"
          >
            <ArrowLeft className="h-4 w-4" />
            {tr('back')}
          </button>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => openEditModal(selectedShop)}
              className="flex min-h-[44px] items-center gap-2 rounded-xl border border-[#E6DACA] bg-white px-4 py-2 text-sm font-semibold text-[#2C1A10] hover:bg-[#FAF6F0]"
            >
              <Edit2 className="h-4 w-4" />
              {tr('edit')}
            </button>
            <button
              type="button"
              onClick={() => onRecordPaymentForShop(selectedShop.id)}
              className="flex min-h-[44px] items-center gap-2 rounded-xl border border-[#E6DACA] bg-white px-4 py-2 text-sm font-semibold text-[#2C1A10] hover:bg-[#FAF6F0]"
            >
              <Wallet className="h-4 w-4 text-emerald-700" />
              {tr('record_payment')}
            </button>
            <button
              type="button"
              onClick={() => onNewSaleForShop(selectedShop.id)}
              className="flex min-h-[44px] items-center gap-2 rounded-xl bg-[#7C471E] px-4 py-2 text-sm font-semibold text-white hover:bg-[#633715]"
            >
              <Receipt className="h-4 w-4" />
              {tr('new_sale')}
            </button>
          </div>
        </div>

        {/* Shop Header Card */}
        <div className="rounded-2xl border border-[#E6DACA] bg-white p-5">
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-start">
            <div>
              <h2 className="font-display text-xl font-bold text-[#2C1A10]">{selectedShop.shopName}</h2>
              <p className="mt-1 text-sm text-[#6D5443]">
                {selectedShop.ownerName ? `${selectedShop.ownerName} · ` : ''}
                {selectedShop.address || 'No address added'}
              </p>
              {selectedShop.notes && (
                <p className="mt-2 text-sm text-[#4A2810]">{selectedShop.notes}</p>
              )}

              {selectedShop.phone && (
                <div className="mt-4 flex flex-wrap gap-2">
                  <a
                    href={`tel:${selectedShop.phone}`}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#E6DACA] bg-[#FAF6F0] px-4 py-2 text-sm font-semibold text-[#2C1A10] hover:bg-[#F0E6D8]"
                  >
                    <Phone className="h-4 w-4 text-[#7C471E]" />
                    {tr('call')} ({selectedShop.phone})
                  </a>
                  {waPhone && (
                    <a
                      href={`https://wa.me/${waPhone}?text=${waReminderText}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2 text-sm font-semibold text-emerald-900 hover:bg-emerald-100"
                    >
                      <MessageCircle className="h-4 w-4 text-emerald-700" />
                      {tr('whatsapp')}
                    </a>
                  )}
                </div>
              )}
            </div>

            <div className="grid grid-cols-3 gap-3 rounded-xl border border-[#E6DACA] bg-[#FAF6F0] p-4 sm:min-w-[320px]">
              <div>
                <p className="text-xs text-[#6D5443]">{tr('total_billed')}</p>
                <p className="mt-1 font-mono text-sm font-bold text-[#2C1A10] tabular-nums">
                  {formatCurrency(ledger.totalBilled)}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#6D5443]">{tr('total_paid')}</p>
                <p className="mt-1 font-mono text-sm font-bold text-emerald-700 tabular-nums">
                  {formatCurrency(ledger.totalPaid)}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#6D5443]">{tr('balance_due')}</p>
                <p
                  className={`mt-1 font-mono text-sm font-bold tabular-nums ${
                    ledger.balanceDue > 0 ? 'text-red-700' : 'text-emerald-700'
                  }`}
                >
                  {formatCurrency(ledger.balanceDue)}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Sales & Payments History */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <div className="rounded-2xl border border-[#E6DACA] bg-white p-5">
            <h3 className="mb-3 font-display text-base font-bold text-[#2C1A10]">
              {tr('sales_history')} ({ledger.sales.length})
            </h3>
            {ledger.sales.length === 0 ? (
              <p className="py-6 text-center text-sm text-[#6D5443]">No sales recorded for this shop yet.</p>
            ) : (
              <div className="divide-y divide-[#F0E8DC]">
                {ledger.sales.map((sale) => {
                  const summary = getSalePaymentSummary(sale);
                  return (
                    <div key={sale.id} className="flex items-center justify-between gap-3 py-3">
                      <button
                        type="button"
                        onClick={() => onViewInvoice(sale)}
                        className="min-w-0 flex-1 text-left transition-colors hover:opacity-80"
                      >
                        <p className="font-mono text-sm font-bold text-[#7C471E]">{sale.invoiceNumber}</p>
                        <p className="text-xs text-[#6D5443]">
                          {formatDate(sale.date)} · {sale.items.length} item(s)
                        </p>
                      </button>
                      <div className="flex items-center gap-2.5">
                        <div className="text-right">
                          <p className="font-mono text-sm font-bold text-[#2C1A10] tabular-nums">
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
                        {summary.balanceDue > 0 && (
                          <button
                            type="button"
                            onClick={() => onRecordPaymentForShop(selectedShop.id, sale.id)}
                            className="min-h-[38px] shrink-0 rounded-xl bg-emerald-700 px-3 text-xs font-semibold text-white hover:bg-emerald-800"
                          >
                            + Pay
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-[#E6DACA] bg-white p-5">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h3 className="font-display text-base font-bold text-[#2C1A10]">
                Installments / {tr('payments_history')} ({ledger.payments.length})
              </h3>
              <button
                type="button"
                onClick={() => onRecordPaymentForShop(selectedShop.id)}
                className="min-h-[36px] rounded-xl bg-emerald-700 px-3 text-xs font-semibold text-white hover:bg-emerald-800"
              >
                + Add Payment
              </button>
            </div>
            {ledger.payments.length === 0 ? (
              <p className="py-6 text-center text-sm text-[#6D5443]">No installment payments recorded yet.</p>
            ) : (
              <div className="divide-y divide-[#F0E8DC]">
                {ledger.payments.map((pay) => (
                  <div key={pay.id} className="flex items-center justify-between gap-3 py-3">
                    <div>
                      <p className="text-sm font-semibold text-[#2C1A10]">
                        {trPaymentMethod(pay.method)}
                        {pay.invoiceNumber ? ` · For ${pay.invoiceNumber}` : ' · On Account'}
                      </p>
                      <p className="text-xs text-[#6D5443]">
                        {formatDate(pay.date)}
                        {pay.note ? ` · ${pay.note}` : ''}
                      </p>
                    </div>
                    <span className="font-mono text-sm font-bold text-emerald-700 tabular-nums">
                      - {formatCurrency(pay.amount)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#6D5443]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={tr('search')}
            className="min-h-[44px] w-full rounded-xl border border-[#E6DACA] bg-white pr-4 pl-10 text-sm text-[#2C1A10] placeholder:text-[#9A8170] focus:border-[#7C471E] focus:outline-none"
          />
        </div>

        <button
          type="button"
          onClick={openAddModal}
          className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#7C471E] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#633715] whitespace-nowrap"
        >
          <Plus className="h-4 w-4" />
          {tr('add_shop')}
        </button>
      </div>

      {filteredShops.length === 0 ? (
        <div className="rounded-2xl border border-[#E6DACA] bg-white p-10 text-center">
          <Store className="mx-auto h-10 w-10 text-[#9A8170]" />
          <p className="mt-3 font-display text-base font-semibold text-[#2C1A10]">No shops found</p>
          <p className="mt-1 text-sm text-[#6D5443]">Add customer shops to start billing and tracking credit dues.</p>
          <button
            type="button"
            onClick={openAddModal}
            className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#7C471E] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#633715]"
          >
            <Plus className="h-4 w-4" />
            {tr('add_shop')}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filteredShops.map((shop) => {
            const ledger = getShopLedger(shop.id);
            return (
              <div
                key={shop.id}
                className="flex flex-col justify-between rounded-2xl border border-[#E6DACA] bg-white p-5"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedShopId(shop.id)}
                      className="text-left font-display text-lg font-bold text-[#2C1A10] hover:text-[#7C471E]"
                    >
                      {shop.shopName}
                    </button>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEditModal(shop)}
                        className="flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg text-[#6D5443] hover:bg-[#FAF6F0]"
                        title={tr('edit')}
                      >
                        <Edit2 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(shop)}
                        className="flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg text-red-700 hover:bg-red-50"
                        title={tr('delete')}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  <p className="mt-1 text-xs text-[#6D5443]">
                    {shop.ownerName || 'Owner N/A'} {shop.phone ? `· ${shop.phone}` : ''}
                  </p>
                  {shop.address && (
                    <p className="mt-1 flex items-center gap-1.5 text-xs text-[#6D5443]">
                      <MapPin className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">{shop.address}</span>
                    </p>
                  )}
                </div>

                <div className="mt-4 border-t border-[#F0E8DC] pt-3.5 space-y-2">
                  <div className="flex items-baseline justify-between text-xs text-[#6D5443]">
                    <span>Sales {formatCurrency(ledger.totalBilled)}</span>
                    <span className="text-emerald-700">Paid {formatCurrency(ledger.totalPaid)}</span>
                  </div>
                  <div className="flex items-baseline justify-between">
                    <span className="text-xs font-medium text-[#6D5443]">{tr('balance_due')}</span>
                    <span
                      className={`font-mono text-base font-bold tabular-nums ${
                        ledger.balanceDue > 0 ? 'text-red-700' : 'text-emerald-700'
                      }`}
                    >
                      {formatCurrency(ledger.balanceDue)}
                    </span>
                  </div>

                  <div className="pt-1 flex gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedShopId(shop.id)}
                      className="min-h-[42px] flex-1 rounded-xl border border-[#E6DACA] bg-[#FAF6F0] px-3 py-2 text-xs font-semibold text-[#2C1A10] hover:bg-[#EFE6D8]"
                    >
                      History
                    </button>
                    {ledger.balanceDue > 0 && (
                      <button
                        type="button"
                        onClick={() => onRecordPaymentForShop(shop.id)}
                        className="min-h-[42px] rounded-xl bg-emerald-700 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
                      >
                        + Pay
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onNewSaleForShop(shop.id)}
                      className="min-h-[42px] flex-1 rounded-xl bg-[#7C471E] px-3 py-2 text-xs font-semibold text-white hover:bg-[#633715]"
                    >
                      + {tr('new_sale')}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add/Edit Shop Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[2px]">
          <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl border border-[#E6DACA] bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-[#2C1A10]">
                {editingShop ? 'Edit Shop' : tr('add_shop')}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg text-[#6D5443] hover:bg-[#FAF6F0]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveShop} className="mt-4 space-y-4">
              {formError && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm font-medium text-red-800">
                  {formError}
                </div>
              )}

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#6D5443]">
                  {tr('shop_name')} *
                </label>
                <input
                  type="text"
                  value={shopName}
                  onChange={(e) => setShopName(e.target.value)}
                  placeholder="e.g. Kandy Fresh Mart"
                  className="min-h-[44px] w-full rounded-xl border border-[#E6DACA] px-3.5 text-sm text-[#2C1A10] focus:border-[#7C471E] focus:outline-none"
                  required
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[#6D5443]">
                    {tr('owner_name')}
                  </label>
                  <input
                    type="text"
                    value={ownerName}
                    onChange={(e) => setOwnerName(e.target.value)}
                    placeholder="e.g. R. Senthil"
                    className="min-h-[44px] w-full rounded-xl border border-[#E6DACA] px-3.5 text-sm text-[#2C1A10] focus:border-[#7C471E] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[#6D5443]">
                    {tr('phone')}
                  </label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="e.g. 0774123456"
                    className="min-h-[44px] w-full rounded-xl border border-[#E6DACA] px-3.5 font-mono text-sm text-[#2C1A10] focus:border-[#7C471E] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#6D5443]">
                  {tr('address_area')}
                </label>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="e.g. Peradeniya Rd, Kandy"
                  className="min-h-[44px] w-full rounded-xl border border-[#E6DACA] px-3.5 text-sm text-[#2C1A10] focus:border-[#7C471E] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#6D5443]">
                  {tr('notes')}
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Delivery days or preferences..."
                  className="w-full rounded-xl border border-[#E6DACA] p-3 text-sm text-[#2C1A10] focus:border-[#7C471E] focus:outline-none"
                />
              </div>

              <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="min-h-[44px] rounded-xl border border-[#E6DACA] bg-white px-5 py-2.5 text-sm font-semibold text-[#2C1A10] hover:bg-[#FAF6F0]"
                >
                  {tr('cancel')}
                </button>
                <button
                  type="submit"
                  className="min-h-[44px] rounded-xl bg-[#7C471E] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#633715]"
                >
                  {tr('save')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Shop"
        message={
          deleteTarget
            ? `Delete "${deleteTarget.shopName}"? Existing sales and payment records will be kept for accounting accuracy.`
            : ''
        }
        confirmLabel={tr('delete')}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) {
            onDeleteShop(deleteTarget.id);
            onNotify('success', `Deleted ${deleteTarget.shopName}`);
            setDeleteTarget(null);
            if (selectedShopId === deleteTarget.id) {
              setSelectedShopId(null);
            }
          }
        }}
      />
    </div>
  );
}
