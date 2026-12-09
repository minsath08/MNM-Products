import { useState } from 'react';
import { Edit2, Plus, Trash2, X } from 'lucide-react';
import { AppData, Expense, ExpenseCategory, UnitType } from '../types';
import { tr, trExpenseCategory } from '../i18n';
import {
  formatCurrency,
  formatDate,
  formatQty,
  getCurrentMonthRange,
  getCurrentWeekRange,
  getTodayISO,
} from '../utils/format';
import { ActionResult } from '../hooks/useAppStore';
import { ConfirmDialog } from './ConfirmDialog';

type PeriodFilter = 'today' | 'week' | 'month' | 'all' | 'custom';

interface AccountsViewProps {
  data: AppData;
  getShopLedger: (shopId: string) => { balanceDue: number };
  onAddExpense: (input: Omit<Expense, 'id' | 'createdAt'>) => ActionResult;
  onUpdateExpense: (id: string, updates: Omit<Expense, 'id' | 'createdAt'>) => ActionResult;
  onDeleteExpense: (id: string) => ActionResult;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  'Raw material',
  'Transport',
  'Packing',
  'Labour',
  'Electricity',
  'Other',
];

export function AccountsView({
  data,
  getShopLedger,
  onAddExpense,
  onUpdateExpense,
  onDeleteExpense,
  onNotify,
}: AccountsViewProps) {
  const today = getTodayISO();
  const monthRange = getCurrentMonthRange();

  const [period, setPeriod] = useState<PeriodFilter>('month');
  const [customStart, setCustomStart] = useState(monthRange.start);
  const [customEnd, setCustomEnd] = useState(today);

  // Expense Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [category, setCategory] = useState<ExpenseCategory>('Raw material');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(today);
  const [note, setNote] = useState('');
  const [formError, setFormError] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<Expense | null>(null);

  const getDateBounds = (): { start: string; end: string } | null => {
    if (period === 'today') return { start: today, end: today };
    if (period === 'week') return getCurrentWeekRange();
    if (period === 'month') return monthRange;
    if (period === 'custom') return { start: customStart, end: customEnd };
    return null;
  };

  const bounds = getDateBounds();
  const inBounds = (d: string) => {
    if (!bounds) return true;
    return d >= bounds.start && d <= bounds.end;
  };

  const filteredSales = data.sales.filter((s) => inBounds(s.date));
  const filteredPayments = data.payments.filter((p) => inBounds(p.date));
  const filteredExpenses = data.expenses.filter((e) => inBounds(e.date));

  const totalSales = filteredSales.reduce((sum, s) => sum + s.total, 0);
  const paidOnSales = filteredSales.reduce((sum, s) => sum + s.paidNow, 0);
  const separatePaid = filteredPayments.reduce((sum, p) => sum + p.amount, 0);
  const totalReceived = paidOnSales + separatePaid;

  const totalPendingAllShops = data.shops.reduce((sum, shop) => {
    return sum + Math.max(0, getShopLedger(shop.id).balanceDue);
  }, 0);

  const costOfGoodsSold = filteredSales.reduce((sum, sale) => {
    return (
      sum +
      sale.items.reduce((iSum, item) => {
        const prod = data.products.find((p) => p.id === item.productId);
        const unitCost = Number.isFinite(item.costPrice) ? item.costPrice : prod?.costPrice || 0;
        return iSum + item.quantity * unitCost;
      }, 0)
    );
  }, 0);

  const totalExpenses = filteredExpenses.reduce((sum, e) => sum + e.amount, 0);
  const netProfit = totalSales - costOfGoodsSold - totalExpenses;

  // Profit per product in period
  const productProfitMap = new Map<
    string,
    {
      productId: string;
      productName: string;
      unitType: UnitType;
      qtySold: number;
      revenue: number;
      cogs: number;
      profit: number;
    }
  >();

  for (const sale of filteredSales) {
    // Apportion invoice discount proportionally to lines
    const discountRatio = sale.subtotal > 0 ? Math.max(0, (sale.subtotal - sale.discount) / sale.subtotal) : 1;
    for (const item of sale.items) {
      const prod = data.products.find((p) => p.id === item.productId);
      const unitCost = Number.isFinite(item.costPrice) ? item.costPrice : prod?.costPrice || 0;
      const lineRev = item.lineTotal * discountRatio;
      const lineCogs = item.quantity * unitCost;
      const lineProfit = lineRev - lineCogs;

      const existing = productProfitMap.get(item.productId);
      if (existing) {
        existing.qtySold += item.quantity;
        existing.revenue += lineRev;
        existing.cogs += lineCogs;
        existing.profit += lineProfit;
      } else {
        productProfitMap.set(item.productId, {
          productId: item.productId,
          productName: item.productName,
          unitType: item.unitType,
          qtySold: item.quantity,
          revenue: lineRev,
          cogs: lineCogs,
          profit: lineProfit,
        });
      }
    }
  }

  const productProfits = Array.from(productProfitMap.values()).sort((a, b) => b.profit - a.profit);

  const openAddExpense = () => {
    setEditingExpense(null);
    setCategory('Raw material');
    setAmount('');
    setDate(today);
    setNote('');
    setFormError('');
    setModalOpen(true);
  };

  const openEditExpense = (exp: Expense) => {
    setEditingExpense(exp);
    setCategory(exp.category);
    setAmount(String(exp.amount));
    setDate(exp.date);
    setNote(exp.note);
    setFormError('');
    setModalOpen(true);
  };

  const handleSaveExpense = (e: React.FormEvent) => {
    e.preventDefault();
    const numAmt = Number(amount);
    if (!Number.isFinite(numAmt) || numAmt <= 0) {
      setFormError('Enter an amount greater than 0.');
      return;
    }
    const payload = {
      category,
      amount: numAmt,
      date,
      note: note.trim(),
    };
    if (editingExpense) {
      onUpdateExpense(editingExpense.id, payload);
      onNotify('success', 'Expense updated');
    } else {
      onAddExpense(payload);
      onNotify('success', 'Expense added');
    }
    setModalOpen(false);
  };

  return (
    <div className="space-y-6">
      {/* Period Filter Toolbar */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div className="flex flex-wrap items-center gap-1 rounded-xl border border-[#E6DACA] bg-[#F4EDE3] p-1">
          {(
            [
              ['today', 'Today'],
              ['week', 'This Week'],
              ['month', 'This Month'],
              ['all', 'All Time'],
              ['custom', 'Custom'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setPeriod(id)}
              className={`min-h-[38px] rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                period === id ? 'bg-white text-[#2C1A10] shadow-xs' : 'text-[#6D5443] hover:text-[#2C1A10]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={openAddExpense}
          className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#7C471E] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#633715] whitespace-nowrap"
        >
          <Plus className="h-4 w-4" />
          {tr('add_expense')}
        </button>
      </div>

      {period === 'custom' && (
        <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-[#E6DACA] bg-white p-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#6D5443]">
              From ({formatDate(customStart)})
            </label>
            <input
              type="date"
              value={customStart}
              onChange={(e) => setCustomStart(e.target.value)}
              className="min-h-[40px] rounded-xl border border-[#E6DACA] px-3 text-sm text-[#2C1A10]"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#6D5443]">
              To ({formatDate(customEnd)})
            </label>
            <input
              type="date"
              value={customEnd}
              onChange={(e) => setCustomEnd(e.target.value)}
              className="min-h-[40px] rounded-xl border border-[#E6DACA] px-3 text-sm text-[#2C1A10]"
            />
          </div>
        </div>
      )}

      {/* Accounts Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <div className="rounded-2xl border border-[#E6DACA] bg-white p-4">
          <p className="text-xs font-medium text-[#6D5443]">{tr('total_billed')}</p>
          <p className="mt-1.5 font-mono text-lg font-bold text-[#2C1A10] tabular-nums">
            {formatCurrency(totalSales)}
          </p>
        </div>

        <div className="rounded-2xl border border-[#E6DACA] bg-white p-4">
          <p className="text-xs font-medium text-[#6D5443]">{tr('total_received')}</p>
          <p className="mt-1.5 font-mono text-lg font-bold text-emerald-700 tabular-nums">
            {formatCurrency(totalReceived)}
          </p>
        </div>

        <div className="rounded-2xl border border-[#E6DACA] bg-white p-4">
          <p className="text-xs font-medium text-[#6D5443]">{tr('pending_payments')}</p>
          <p className="mt-1.5 font-mono text-lg font-bold text-amber-700 tabular-nums">
            {formatCurrency(totalPendingAllShops)}
          </p>
        </div>

        <div className="rounded-2xl border border-[#E6DACA] bg-white p-4">
          <p className="text-xs font-medium text-[#6D5443]">{tr('cost_of_goods')}</p>
          <p className="mt-1.5 font-mono text-lg font-bold text-[#2C1A10] tabular-nums">
            {formatCurrency(costOfGoodsSold)}
          </p>
        </div>

        <div className="rounded-2xl border border-[#E6DACA] bg-white p-4">
          <p className="text-xs font-medium text-[#6D5443]">{tr('total_expenses')}</p>
          <p className="mt-1.5 font-mono text-lg font-bold text-red-700 tabular-nums">
            {formatCurrency(totalExpenses)}
          </p>
        </div>

        <div className="rounded-2xl border border-[#7C471E]/30 bg-[#FAF6F0] p-4">
          <p className="text-xs font-semibold text-[#4A2810]">{tr('net_profit')}</p>
          <p
            className={`mt-1.5 font-mono text-lg font-extrabold tabular-nums ${
              netProfit >= 0 ? 'text-emerald-800' : 'text-red-700'
            }`}
          >
            {formatCurrency(netProfit)}
          </p>
        </div>
      </div>

      {/* Profit Per Product Table */}
      <div className="rounded-2xl border border-[#E6DACA] bg-white p-5">
        <h2 className="mb-4 font-display text-base font-bold text-[#2C1A10]">
          {tr('profit_per_product')}
        </h2>

        {productProfits.length === 0 ? (
          <p className="py-6 text-center text-sm text-[#6D5443]">No product sales in the selected period.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#E6DACA] text-xs font-semibold text-[#6D5443]">
                <tr>
                  <th className="py-2.5 pr-3">Product</th>
                  <th className="py-2.5 px-3 text-right">Qty Sold</th>
                  <th className="py-2.5 px-3 text-right">Sales</th>
                  <th className="py-2.5 px-3 text-right">Cost</th>
                  <th className="py-2.5 px-3 text-right">Gross Profit</th>
                  <th className="py-2.5 pl-3 text-right">Margin</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0E8DC]">
                {productProfits.map((row) => {
                  const margin = row.revenue > 0 ? (row.profit / row.revenue) * 100 : 0;
                  return (
                    <tr key={row.productId}>
                      <td className="py-3 pr-3 font-semibold text-[#2C1A10]">{row.productName}</td>
                      <td className="py-3 px-3 text-right font-mono text-[#2C1A10] tabular-nums whitespace-nowrap">
                        {formatQty(row.qtySold, row.unitType)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                        {formatCurrency(row.revenue)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono text-[#6D5443] tabular-nums whitespace-nowrap">
                        {formatCurrency(row.cogs)}
                      </td>
                      <td
                        className={`py-3 px-3 text-right font-mono font-bold tabular-nums whitespace-nowrap ${
                          row.profit >= 0 ? 'text-emerald-700' : 'text-red-700'
                        }`}
                      >
                        {formatCurrency(row.profit)}
                      </td>
                      <td className="py-3 pl-3 text-right font-mono text-xs text-[#6D5443] tabular-nums">
                        {margin.toFixed(1)}%
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Expenses List */}
      <div className="rounded-2xl border border-[#E6DACA] bg-white p-5">
        <h2 className="mb-4 font-display text-base font-bold text-[#2C1A10]">
          Expenses ({filteredExpenses.length})
        </h2>

        {filteredExpenses.length === 0 ? (
          <p className="py-6 text-center text-sm text-[#6D5443]">No expenses recorded in this period.</p>
        ) : (
          <div className="divide-y divide-[#F0E8DC]">
            {filteredExpenses.map((exp) => (
              <div key={exp.id} className="flex items-center justify-between gap-3 py-3.5">
                <div>
                  <p className="font-semibold text-[#2C1A10]">{trExpenseCategory(exp.category)}</p>
                  <p className="text-xs text-[#6D5443]">
                    {formatDate(exp.date)}
                    {exp.note ? ` · ${exp.note}` : ''}
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="mr-2 font-mono text-sm font-bold text-red-700 tabular-nums">
                    {formatCurrency(exp.amount)}
                  </span>
                  <button
                    type="button"
                    onClick={() => openEditExpense(exp)}
                    className="flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg text-[#6D5443] hover:bg-[#FAF6F0]"
                    title={tr('edit')}
                  >
                    <Edit2 className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(exp)}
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

      {/* Add/Edit Expense Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[2px]">
          <div className="w-full max-w-md rounded-2xl border border-[#E6DACA] bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-[#2C1A10]">
                {editingExpense ? 'Edit Expense' : tr('add_expense')}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg text-[#6D5443] hover:bg-[#FAF6F0]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveExpense} className="mt-4 space-y-4">
              {formError && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm font-medium text-red-800">
                  {formError}
                </div>
              )}

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#6D5443]">
                  {tr('category')}
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
                  className="min-h-[44px] w-full rounded-xl border border-[#E6DACA] bg-white px-3.5 text-sm text-[#2C1A10] focus:border-[#7C471E] focus:outline-none"
                >
                  {EXPENSE_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {trExpenseCategory(cat)}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[#6D5443]">
                    {tr('amount')} (Rs.) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="min-h-[44px] w-full rounded-xl border border-[#E6DACA] px-3.5 font-mono text-sm text-[#2C1A10] focus:border-[#7C471E] focus:outline-none"
                    required
                  />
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

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#6D5443]">
                  {tr('notes')}
                </label>
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="e.g. Fuel, packing bags, labour wages"
                  className="min-h-[44px] w-full rounded-xl border border-[#E6DACA] px-3.5 text-sm text-[#2C1A10] focus:border-[#7C471E] focus:outline-none"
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
        title="Delete Expense"
        message={
          deleteTarget
            ? `Delete expense "${deleteTarget.category}" (${formatCurrency(deleteTarget.amount)})?`
            : ''
        }
        confirmLabel={tr('delete')}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) {
            onDeleteExpense(deleteTarget.id);
            onNotify('success', 'Expense deleted');
            setDeleteTarget(null);
          }
        }}
      />
    </div>
  );
}
