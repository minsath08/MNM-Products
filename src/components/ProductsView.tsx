import { useState } from 'react';
import {
  AlertTriangle,
  ArrowDownCircle,
  ArrowUpCircle,
  Edit2,
  Package,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { AppData, Product, ProductCategory, UnitType } from '../types';
import { tr, trCategory, trUnit } from '../i18n';
import {
  formatCurrency,
  formatDate,
  formatQty,
  getTodayISO,
  isValidQuantityForUnit,
} from '../utils/format';
import { ActionResult } from '../hooks/useAppStore';
import { ConfirmDialog } from './ConfirmDialog';

interface ProductsViewProps {
  data: AppData;
  onAddProduct: (input: Omit<Product, 'id' | 'createdAt'>) => ActionResult;
  onUpdateProduct: (id: string, updates: Omit<Product, 'id' | 'createdAt'>) => ActionResult;
  onDeleteProduct: (id: string) => ActionResult;
  onAddStock: (productId: string, quantity: number, date: string, reason: string) => ActionResult;
  onAdjustStock: (productId: string, quantity: number, date: string, reason: string) => ActionResult;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

export function ProductsView({
  data,
  onAddProduct,
  onUpdateProduct,
  onDeleteProduct,
  onAddStock,
  onAdjustStock,
  onNotify,
}: ProductsViewProps) {
  const [activeSubTab, setActiveSubTab] = useState<'list' | 'history'>('list');
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'All' | ProductCategory>('All');

  // Product Form Modal
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [name, setName] = useState('');
  const [category, setCategory] = useState<ProductCategory>('Peanut Nuts');
  const [unitType, setUnitType] = useState<UnitType>('KG');
  const [costPrice, setCostPrice] = useState('');
  const [sellingPrice, setSellingPrice] = useState('');
  const [currentStock, setCurrentStock] = useState('');
  const [lowStockAlert, setLowStockAlert] = useState(String(data.settings.defaultLowStock || 20));
  const [formError, setFormError] = useState('');

  // Stock Add / Adjust Modal
  const [stockModalMode, setStockModalMode] = useState<'add' | 'adjust' | null>(null);
  const [stockProductId, setStockProductId] = useState('');
  const [stockQty, setStockQty] = useState('');
  const [stockDate, setStockDate] = useState(getTodayISO());
  const [stockReason, setStockReason] = useState('');
  const [stockError, setStockError] = useState('');

  // Delete confirmation
  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);

  const filteredProducts = data.products.filter((p) => {
    const matchesCat = categoryFilter === 'All' || p.category === categoryFilter;
    const matchesSearch = p.name.toLowerCase().includes(search.toLowerCase().trim());
    return matchesCat && matchesSearch;
  });

  const openAddProduct = () => {
    setEditingProduct(null);
    setName('');
    setCategory('Peanut Nuts');
    setUnitType('KG');
    setCostPrice('');
    setSellingPrice('');
    setCurrentStock('0');
    setLowStockAlert(String(data.settings.defaultLowStock || 20));
    setFormError('');
    setProductModalOpen(true);
  };

  const openEditProduct = (p: Product) => {
    setEditingProduct(p);
    setName(p.name);
    setCategory(p.category);
    setUnitType(p.unitType);
    setCostPrice(String(p.costPrice));
    setSellingPrice(String(p.sellingPrice));
    setCurrentStock(String(p.currentStock));
    setLowStockAlert(String(p.lowStockAlert));
    setFormError('');
    setProductModalOpen(true);
  };

  const handleSaveProduct = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) {
      setFormError('Product name is required.');
      return;
    }
    const cost = Number(costPrice);
    const sell = Number(sellingPrice);
    const stock = Number(currentStock);
    const alertLvl = Number(lowStockAlert);

    if (!Number.isFinite(cost) || cost < 0) {
      setFormError('Enter a valid cost price (Rs.).');
      return;
    }
    if (!Number.isFinite(sell) || sell <= 0) {
      setFormError('Enter a valid selling price greater than 0.');
      return;
    }
    if (!Number.isFinite(stock) || stock < 0) {
      setFormError('Stock quantity cannot be negative.');
      return;
    }
    if (unitType === 'PCS' && !Number.isInteger(stock)) {
      setFormError('Products measured in pcs must use whole numbers (no decimals).');
      return;
    }
    if (!Number.isFinite(alertLvl) || alertLvl < 0) {
      setFormError('Enter a valid low-stock alert level.');
      return;
    }
    if (unitType === 'PCS' && !Number.isInteger(alertLvl)) {
      setFormError('Alert level for pcs must be a whole number.');
      return;
    }

    const payload = {
      name: trimmedName,
      category,
      unitType,
      costPrice: cost,
      sellingPrice: sell,
      currentStock: stock,
      lowStockAlert: alertLvl,
    };

    if (editingProduct) {
      onUpdateProduct(editingProduct.id, payload);
      onNotify('success', `Updated ${trimmedName}`);
    } else {
      onAddProduct(payload);
      onNotify('success', `Added ${trimmedName}`);
    }
    setProductModalOpen(false);
  };

  const openStockAction = (mode: 'add' | 'adjust', productId?: string) => {
    const defaultId = productId || data.products[0]?.id || '';
    setStockModalMode(mode);
    setStockProductId(defaultId);
    setStockQty('');
    setStockDate(getTodayISO());
    setStockReason('');
    setStockError('');
  };

  const handleSaveStockAction = (e: React.FormEvent) => {
    e.preventDefault();
    const prod = data.products.find((p) => p.id === stockProductId);
    if (!prod) {
      setStockError('Please select a product.');
      return;
    }
    const qtyNum = Number(stockQty);
    if (!isValidQuantityForUnit(qtyNum, prod.unitType)) {
      setStockError(
        prod.unitType === 'PCS'
          ? 'Enter a valid whole number (e.g. 50) for pcs.'
          : 'Enter a valid quantity greater than 0 (e.g. 2.5 KG).'
      );
      return;
    }

    if (stockModalMode === 'add') {
      const res = onAddStock(prod.id, qtyNum, stockDate, stockReason);
      if (!res.ok) {
        setStockError(res.error || 'Could not add stock.');
        return;
      }
      onNotify('success', `Added ${formatQty(qtyNum, prod.unitType)} to ${prod.name}`);
    } else if (stockModalMode === 'adjust') {
      if (!stockReason.trim()) {
        setStockError('Please enter a reason for damage or wastage.');
        return;
      }
      const res = onAdjustStock(prod.id, qtyNum, stockDate, stockReason);
      if (!res.ok) {
        setStockError(res.error || 'Could not adjust stock.');
        return;
      }
      onNotify('success', `Adjusted ${formatQty(qtyNum, prod.unitType)} from ${prod.name}`);
    }
    setStockModalMode(null);
  };

  const selectedStockProduct = data.products.find((p) => p.id === stockProductId);

  return (
    <div className="space-y-5">
      {/* Action Header */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div className="flex items-center gap-1 self-start rounded-xl border border-[#E6DACA] bg-[#F4EDE3] p-1">
          <button
            type="button"
            onClick={() => setActiveSubTab('list')}
            className={`min-h-[38px] rounded-lg px-4 py-1.5 text-sm font-semibold transition-colors whitespace-nowrap ${
              activeSubTab === 'list' ? 'bg-white text-[#2C1A10] shadow-xs' : 'text-[#6D5443] hover:text-[#2C1A10]'
            }`}
          >
            {tr('stock_list')} ({data.products.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveSubTab('history')}
            className={`min-h-[38px] rounded-lg px-4 py-1.5 text-sm font-semibold transition-colors whitespace-nowrap ${
              activeSubTab === 'history' ? 'bg-white text-[#2C1A10] shadow-xs' : 'text-[#6D5443] hover:text-[#2C1A10]'
            }`}
          >
            {tr('stock_history')}
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => openStockAction('add')}
            disabled={data.products.length === 0}
            className="flex min-h-[44px] items-center gap-2 rounded-xl border border-[#E6DACA] bg-white px-4 py-2 text-sm font-semibold text-[#2C1A10] transition-colors hover:bg-[#FAF6F0] disabled:opacity-50 whitespace-nowrap"
          >
            <ArrowUpCircle className="h-4 w-4 text-emerald-700" />
            {tr('add_stock')}
          </button>
          <button
            type="button"
            onClick={() => openStockAction('adjust')}
            disabled={data.products.length === 0}
            className="flex min-h-[44px] items-center gap-2 rounded-xl border border-[#E6DACA] bg-white px-4 py-2 text-sm font-semibold text-[#2C1A10] transition-colors hover:bg-[#FAF6F0] disabled:opacity-50 whitespace-nowrap"
          >
            <ArrowDownCircle className="h-4 w-4 text-amber-700" />
            {tr('adjust_stock')}
          </button>
          <button
            type="button"
            onClick={openAddProduct}
            className="flex min-h-[44px] items-center gap-2 rounded-xl bg-[#7C471E] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#633715] whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            {tr('add_product')}
          </button>
        </div>
      </div>

      {activeSubTab === 'list' ? (
        <>
          {/* Search & Category Filter */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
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

            <div className="flex flex-wrap items-center gap-1 rounded-xl border border-[#E6DACA] bg-[#F4EDE3] p-1">
              {(['All', 'Peanut Nuts', 'Beanuts', 'Other'] as const).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  className={`min-h-[36px] rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                    categoryFilter === cat
                      ? 'bg-white text-[#2C1A10] shadow-xs'
                      : 'text-[#6D5443] hover:text-[#2C1A10]'
                  }`}
                >
                  {cat === 'All' ? 'All' : trCategory(cat)}
                </button>
              ))}
            </div>
          </div>

          {filteredProducts.length === 0 ? (
            <div className="rounded-2xl border border-[#E6DACA] bg-white p-10 text-center">
              <Package className="mx-auto h-10 w-10 text-[#9A8170]" />
              <p className="mt-3 font-display text-base font-semibold text-[#2C1A10]">No products found</p>
              <p className="mt-1 text-sm text-[#6D5443]">Add peanut or beanuts products to track stock and sales.</p>
              <button
                type="button"
                onClick={openAddProduct}
                className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#7C471E] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#633715]"
              >
                <Plus className="h-4 w-4" />
                {tr('add_product')}
              </button>
            </div>
          ) : (
            <div className="overflow-hidden rounded-2xl border border-[#E6DACA] bg-white">
              {/* Desktop Table */}
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-[#E6DACA] bg-[#FAF6F0] text-xs font-semibold text-[#6D5443]">
                    <tr>
                      <th className="px-4 py-3">{tr('product_name')}</th>
                      <th className="px-4 py-3">{tr('category')}</th>
                      <th className="px-4 py-3 text-right">{tr('cost_price')}</th>
                      <th className="px-4 py-3 text-right">{tr('selling_price')}</th>
                      <th className="px-4 py-3 text-right">{tr('current_stock')}</th>
                      <th className="px-4 py-3 text-right">Stock Value</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F0E8DC]">
                    {filteredProducts.map((p) => {
                      const isLow = p.currentStock <= p.lowStockAlert;
                      const stockVal = p.currentStock * p.costPrice;
                      return (
                        <tr key={p.id} className="hover:bg-[#FAF6F0]/60">
                          <td className="px-4 py-3.5">
                            <div className="font-semibold text-[#2C1A10]">{p.name}</div>
                            <div className="text-xs text-[#6D5443]">
                              Alert at {formatQty(p.lowStockAlert, p.unitType)}
                            </div>
                          </td>
                          <td className="px-4 py-3.5 text-[#6D5443]">{trCategory(p.category)}</td>
                          <td className="px-4 py-3.5 text-right font-mono text-[#2C1A10] tabular-nums">
                            {formatCurrency(p.costPrice)} / {p.unitType === 'PCS' ? 'pc' : 'KG'}
                          </td>
                          <td className="px-4 py-3.5 text-right font-mono font-semibold text-[#2C1A10] tabular-nums">
                            {formatCurrency(p.sellingPrice)} / {p.unitType === 'PCS' ? 'pc' : 'KG'}
                          </td>
                          <td className="px-4 py-3.5 text-right">
                            <div className="flex items-center justify-end gap-2">
                              <span
                                className={`font-mono font-bold tabular-nums ${
                                  isLow ? 'text-red-700' : 'text-[#2C1A10]'
                                }`}
                              >
                                {formatQty(p.currentStock, p.unitType)}
                              </span>
                              {isLow && (
                                <span className="inline-flex items-center gap-1 rounded-md bg-red-100 px-2 py-0.5 text-xs font-semibold text-red-800">
                                  <AlertTriangle className="h-3 w-3" />
                                  {tr('low_stock_badge')}
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="px-4 py-3.5 text-right font-mono text-[#2C1A10] tabular-nums">
                            {formatCurrency(stockVal)}
                          </td>
                          <td className="px-4 py-3.5">
                            <div className="flex items-center justify-end gap-1">
                              <button
                                type="button"
                                onClick={() => openStockAction('add', p.id)}
                                title={tr('add_stock')}
                                className="flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg text-emerald-700 hover:bg-emerald-50"
                              >
                                <ArrowUpCircle className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => openStockAction('adjust', p.id)}
                                title={tr('adjust_stock')}
                                className="flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg text-amber-700 hover:bg-amber-50"
                              >
                                <ArrowDownCircle className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => openEditProduct(p)}
                                title={tr('edit')}
                                className="flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg text-[#6D5443] hover:bg-[#FAF6F0]"
                              >
                                <Edit2 className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleteTarget(p)}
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

              {/* Mobile Card Rows */}
              <div className="divide-y divide-[#F0E8DC] md:hidden">
                {filteredProducts.map((p) => {
                  const isLow = p.currentStock <= p.lowStockAlert;
                  return (
                    <div key={p.id} className="p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <h3 className="font-display text-base font-bold text-[#2C1A10]">{p.name}</h3>
                          <p className="mt-0.5 text-xs text-[#6D5443]">
                            {trCategory(p.category)} · {trUnit(p.unitType)}
                          </p>
                        </div>
                        <div className="text-right">
                          <p
                            className={`font-mono text-base font-bold tabular-nums ${
                              isLow ? 'text-red-700' : 'text-[#2C1A10]'
                            }`}
                          >
                            {formatQty(p.currentStock, p.unitType)}
                          </p>
                          {isLow && (
                            <span className="mt-1 inline-flex items-center gap-1 rounded-md bg-red-100 px-2 py-0.5 text-[11px] font-semibold text-red-800">
                              <AlertTriangle className="h-3 w-3" />
                              {tr('low_stock_badge')}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[#6D5443]">
                        <span className="font-mono tabular-nums">
                          Cost {formatCurrency(p.costPrice)} · Sell {formatCurrency(p.sellingPrice)}
                        </span>
                        <span className="font-mono tabular-nums">
                          Val {formatCurrency(p.currentStock * p.costPrice)}
                        </span>
                      </div>

                      <div className="mt-3 grid grid-cols-4 gap-2">
                        <button
                          type="button"
                          onClick={() => openStockAction('add', p.id)}
                          className="flex min-h-[44px] items-center justify-center gap-1 rounded-xl border border-[#E6DACA] bg-[#FAF6F0] text-xs font-semibold text-emerald-800"
                        >
                          <ArrowUpCircle className="h-4 w-4" />
                          +Stock
                        </button>
                        <button
                          type="button"
                          onClick={() => openStockAction('adjust', p.id)}
                          className="flex min-h-[44px] items-center justify-center gap-1 rounded-xl border border-[#E6DACA] bg-[#FAF6F0] text-xs font-semibold text-amber-800"
                        >
                          <ArrowDownCircle className="h-4 w-4" />
                          Adjust
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditProduct(p)}
                          className="flex min-h-[44px] items-center justify-center gap-1 rounded-xl border border-[#E6DACA] bg-white text-xs font-semibold text-[#2C1A10]"
                        >
                          <Edit2 className="h-4 w-4" />
                          {tr('edit')}
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(p)}
                          className="flex min-h-[44px] items-center justify-center gap-1 rounded-xl border border-red-200 bg-red-50 text-xs font-semibold text-red-700"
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
        </>
      ) : (
        /* Stock History Ledger */
        <div className="overflow-hidden rounded-2xl border border-[#E6DACA] bg-white">
          {data.stockMovements.length === 0 ? (
            <p className="p-8 text-center text-sm text-[#6D5443]">No stock movements recorded yet.</p>
          ) : (
            <div className="divide-y divide-[#F0E8DC]">
              {data.stockMovements.slice(0, 100).map((mov) => {
                const isPositive = mov.quantity > 0;
                return (
                  <div key={mov.id} className="flex items-center justify-between gap-3 px-4 py-3.5">
                    <div>
                      <p className="text-sm font-semibold text-[#2C1A10]">{mov.productName}</p>
                      <p className="text-xs text-[#6D5443]">
                        {formatDate(mov.date)} · {mov.reason}
                      </p>
                    </div>
                    <span
                      className={`font-mono text-sm font-bold tabular-nums ${
                        isPositive ? 'text-emerald-700' : 'text-red-700'
                      }`}
                    >
                      {isPositive ? '+' : '-'}
                      {formatQty(Math.abs(mov.quantity), mov.unitType)}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Add / Edit Product Modal */}
      {productModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[2px]">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-[#E6DACA] bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-[#2C1A10]">
                {editingProduct ? 'Edit Product' : tr('add_product')}
              </h3>
              <button
                type="button"
                onClick={() => setProductModalOpen(false)}
                className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg text-[#6D5443] hover:bg-[#FAF6F0]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveProduct} className="mt-4 space-y-4">
              {formError && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm font-medium text-red-800">
                  {formError}
                </div>
              )}

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#6D5443]">
                  {tr('product_name')} *
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Roasted Peanut Nuts"
                  className="min-h-[44px] w-full rounded-xl border border-[#E6DACA] px-3.5 text-sm text-[#2C1A10] focus:border-[#7C471E] focus:outline-none"
                  required
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[#6D5443]">
                    {tr('category')}
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as ProductCategory)}
                    className="min-h-[44px] w-full rounded-xl border border-[#E6DACA] bg-white px-3.5 text-sm text-[#2C1A10] focus:border-[#7C471E] focus:outline-none"
                  >
                    <option value="Peanut Nuts">{trCategory('Peanut Nuts')}</option>
                    <option value="Beanuts">{trCategory('Beanuts')}</option>
                    <option value="Other">{trCategory('Other')}</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[#6D5443]">
                    {tr('unit_type')}
                  </label>
                  <select
                    value={unitType}
                    onChange={(e) => setUnitType(e.target.value as UnitType)}
                    className="min-h-[44px] w-full rounded-xl border border-[#E6DACA] bg-white px-3.5 text-sm text-[#2C1A10] focus:border-[#7C471E] focus:outline-none"
                  >
                    <option value="KG">KG (Weight - decimals allowed)</option>
                    <option value="PCS">pcs (Pieces - whole numbers only)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[#6D5443]">
                    {tr('cost_price')} (Rs. / {unitType === 'PCS' ? 'pc' : 'KG'}) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={costPrice}
                    onChange={(e) => setCostPrice(e.target.value)}
                    className="min-h-[44px] w-full rounded-xl border border-[#E6DACA] px-3.5 font-mono text-sm text-[#2C1A10] focus:border-[#7C471E] focus:outline-none"
                    required
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[#6D5443]">
                    {tr('selling_price')} (Rs. / {unitType === 'PCS' ? 'pc' : 'KG'}) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    value={sellingPrice}
                    onChange={(e) => setSellingPrice(e.target.value)}
                    className="min-h-[44px] w-full rounded-xl border border-[#E6DACA] px-3.5 font-mono text-sm text-[#2C1A10] focus:border-[#7C471E] focus:outline-none"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[#6D5443]">
                    {tr('current_stock')} ({unitType === 'PCS' ? 'pcs' : 'KG'})
                  </label>
                  <input
                    type="number"
                    step={unitType === 'PCS' ? '1' : '0.01'}
                    min="0"
                    value={currentStock}
                    onChange={(e) => setCurrentStock(e.target.value)}
                    className="min-h-[44px] w-full rounded-xl border border-[#E6DACA] px-3.5 font-mono text-sm text-[#2C1A10] focus:border-[#7C471E] focus:outline-none"
                    required
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[#6D5443]">
                    {tr('low_stock_level')} ({unitType === 'PCS' ? 'pcs' : 'KG'})
                  </label>
                  <input
                    type="number"
                    step={unitType === 'PCS' ? '1' : '0.01'}
                    min="0"
                    value={lowStockAlert}
                    onChange={(e) => setLowStockAlert(e.target.value)}
                    className="min-h-[44px] w-full rounded-xl border border-[#E6DACA] px-3.5 font-mono text-sm text-[#2C1A10] focus:border-[#7C471E] focus:outline-none"
                    required
                  />
                </div>
              </div>

              <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={() => setProductModalOpen(false)}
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

      {/* Add Stock / Adjust Stock Modal */}
      {stockModalMode && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[2px]">
          <div className="w-full max-w-md rounded-2xl border border-[#E6DACA] bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-[#2C1A10]">
                {stockModalMode === 'add' ? tr('add_stock') : tr('adjust_stock')}
              </h3>
              <button
                type="button"
                onClick={() => setStockModalMode(null)}
                className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg text-[#6D5443] hover:bg-[#FAF6F0]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveStockAction} className="mt-4 space-y-4">
              {stockError && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm font-medium text-red-800">
                  {stockError}
                </div>
              )}

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#6D5443]">Product</label>
                <select
                  value={stockProductId}
                  onChange={(e) => setStockProductId(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-[#E6DACA] bg-white px-3.5 text-sm text-[#2C1A10] focus:border-[#7C471E] focus:outline-none"
                >
                  {data.products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({formatQty(p.currentStock, p.unitType)} current)
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[#6D5443]">
                    {stockModalMode === 'add' ? 'Quantity Added' : 'Quantity Deducted'} (
                    {selectedStockProduct?.unitType === 'PCS' ? 'pcs' : 'KG'}) *
                  </label>
                  <input
                    type="number"
                    step={selectedStockProduct?.unitType === 'PCS' ? '1' : '0.01'}
                    min={selectedStockProduct?.unitType === 'PCS' ? '1' : '0.01'}
                    value={stockQty}
                    onChange={(e) => setStockQty(e.target.value)}
                    placeholder={selectedStockProduct?.unitType === 'PCS' ? 'e.g. 50' : 'e.g. 12.5'}
                    className="min-h-[44px] w-full rounded-xl border border-[#E6DACA] px-3.5 font-mono text-sm text-[#2C1A10] focus:border-[#7C471E] focus:outline-none"
                    required
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[#6D5443]">
                    {tr('date')} ({formatDate(stockDate)})
                  </label>
                  <input
                    type="date"
                    value={stockDate}
                    onChange={(e) => setStockDate(e.target.value)}
                    className="min-h-[44px] w-full rounded-xl border border-[#E6DACA] px-3.5 text-sm text-[#2C1A10] focus:border-[#7C471E] focus:outline-none"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#6D5443]">
                  {stockModalMode === 'add' ? 'Note / Batch (Optional)' : 'Damage / Wastage Reason *'}
                </label>
                <input
                  type="text"
                  value={stockReason}
                  onChange={(e) => setStockReason(e.target.value)}
                  placeholder={
                    stockModalMode === 'add'
                      ? 'e.g. Morning roasted batch'
                      : 'e.g. Damaged packet / Moisture wastage'
                  }
                  className="min-h-[44px] w-full rounded-xl border border-[#E6DACA] px-3.5 text-sm text-[#2C1A10] focus:border-[#7C471E] focus:outline-none"
                  required={stockModalMode === 'adjust'}
                />
              </div>

              <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={() => setStockModalMode(null)}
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
        title="Delete Product"
        message={
          deleteTarget
            ? `Delete "${deleteTarget.name}" from stock? Existing past invoices will remain intact, but this product cannot be selected in new bills.`
            : ''
        }
        confirmLabel={tr('delete')}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) {
            onDeleteProduct(deleteTarget.id);
            onNotify('success', `Deleted ${deleteTarget.name}`);
            setDeleteTarget(null);
          }
        }}
      />
    </div>
  );
}
