import { useCallback, useEffect, useState } from 'react';
import { createEmptyAppData, createSampleAppData } from '../data/sampleData';
import {
  AppData,
  BusinessSettings,
  Expense,
  Payment,
  Product,
  Sale,
  SaleItem,
  Shop,
  StockMovement,
} from '../types';
import { generateId, getTodayISO, roundQty } from '../utils/format';

const STORAGE_KEY = 'mnm_beanuts_data_v1';

function loadInitialData(): AppData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return createSampleAppData();
    }
    const parsed = JSON.parse(raw) as Partial<AppData>;
    if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.products)) {
      return createSampleAppData();
    }
    const base = createEmptyAppData();
    return {
      ...base,
      ...parsed,
      settings: {
        ...base.settings,
        ...(parsed.settings || {}),
      },
      products: parsed.products || [],
      stockMovements: parsed.stockMovements || [],
      shops: parsed.shops || [],
      sales: parsed.sales || [],
      payments: parsed.payments || [],
      expenses: parsed.expenses || [],
    };
  } catch {
    return createSampleAppData();
  }
}

export interface ActionResult {
  ok: boolean;
  error?: string;
  id?: string;
}

export function useAppStore() {
  const [data, setData] = useState<AppData>(loadInitialData);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {
      // Ignore storage quota errors silently
    }
  }, [data]);

  // Helper: compute shop balance due
  const getShopLedger = useCallback(
    (shopId: string) => {
      const shopSales = data.sales.filter((s) => s.shopId === shopId);
      const shopPayments = data.payments.filter((p) => p.shopId === shopId);
      const totalBilled = shopSales.reduce((sum, s) => sum + s.total, 0);
      const paidOnSales = shopSales.reduce((sum, s) => sum + s.paidNow, 0);
      const separatePayments = shopPayments.reduce((sum, p) => sum + p.amount, 0);
      const totalPaid = paidOnSales + separatePayments;
      const balanceDue = Math.round((totalBilled - totalPaid) * 100) / 100;
      return {
        totalBilled,
        totalPaid,
        balanceDue,
        sales: shopSales,
        payments: shopPayments,
      };
    },
    [data.sales, data.payments]
  );

  // Helper: compute paid & remaining balance for a single sale/invoice
  const getSalePaymentSummary = useCallback(
    (sale: Sale) => {
      const installments = data.payments.filter((p) => p.saleId === sale.id);
      const installmentsPaid = installments.reduce((sum, p) => sum + p.amount, 0);
      const totalPaid = Math.round((sale.paidNow + installmentsPaid) * 100) / 100;
      const balanceDue = Math.max(0, Math.round((sale.total - totalPaid) * 100) / 100);
      return {
        paidAtBilling: sale.paidNow,
        installments,
        installmentsPaid,
        totalPaid,
        balanceDue,
      };
    },
    [data.payments]
  );

  // Settings
  const updateSettings = useCallback((next: BusinessSettings) => {
    setData((prev) => ({
      ...prev,
      settings: next,
    }));
  }, []);

  // Products
  const addProduct = useCallback(
    (input: Omit<Product, 'id' | 'createdAt'>): ActionResult => {
      const id = generateId('prod');
      const now = new Date().toISOString();
      const normalizedStock = roundQty(input.currentStock, input.unitType);
      const product: Product = {
        ...input,
        id,
        currentStock: normalizedStock,
        createdAt: now,
      };
      const movements: StockMovement[] = [];
      if (normalizedStock > 0) {
        movements.push({
          id: generateId('mov'),
          productId: id,
          productName: product.name,
          unitType: product.unitType,
          type: 'add',
          quantity: normalizedStock,
          date: getTodayISO(),
          reason: 'Initial stock on product creation',
          createdAt: now,
        });
      }
      setData((prev) => ({
        ...prev,
        products: [product, ...prev.products],
        stockMovements: [...movements, ...prev.stockMovements],
      }));
      return { ok: true, id };
    },
    []
  );

  const updateProduct = useCallback((id: string, updates: Omit<Product, 'id' | 'createdAt'>): ActionResult => {
    setData((prev) => ({
      ...prev,
      products: prev.products.map((p) =>
        p.id === id
          ? {
              ...p,
              ...updates,
              currentStock: roundQty(updates.currentStock, updates.unitType),
            }
          : p
      ),
    }));
    return { ok: true, id };
  }, []);

  const deleteProduct = useCallback((id: string): ActionResult => {
    setData((prev) => ({
      ...prev,
      products: prev.products.filter((p) => p.id !== id),
    }));
    return { ok: true };
  }, []);

  const addStock = useCallback((productId: string, quantity: number, date: string, reason: string): ActionResult => {
    let result: ActionResult = { ok: false, error: 'Product not found' };
    setData((prev) => {
      const target = prev.products.find((p) => p.id === productId);
      if (!target) return prev;
      const qty = roundQty(quantity, target.unitType);
      if (qty <= 0) {
        result = { ok: false, error: 'Quantity must be greater than zero' };
        return prev;
      }
      const nextStock = roundQty(target.currentStock + qty, target.unitType);
      const mov: StockMovement = {
        id: generateId('mov'),
        productId: target.id,
        productName: target.name,
        unitType: target.unitType,
        type: 'add',
        quantity: qty,
        date,
        reason: reason.trim() || 'Purchase / Production stock-in',
        createdAt: new Date().toISOString(),
      };
      result = { ok: true };
      return {
        ...prev,
        products: prev.products.map((p) => (p.id === productId ? { ...p, currentStock: nextStock } : p)),
        stockMovements: [mov, ...prev.stockMovements],
      };
    });
    return result;
  }, []);

  const adjustStock = useCallback(
    (productId: string, deductQuantity: number, date: string, reason: string): ActionResult => {
      let result: ActionResult = { ok: false, error: 'Product not found' };
      setData((prev) => {
        const target = prev.products.find((p) => p.id === productId);
        if (!target) return prev;
        const qty = roundQty(deductQuantity, target.unitType);
        if (qty <= 0) {
          result = { ok: false, error: 'Quantity must be greater than zero' };
          return prev;
        }
        if (qty > target.currentStock) {
          result = { ok: false, error: 'Adjustment quantity exceeds current stock' };
          return prev;
        }
        const nextStock = roundQty(target.currentStock - qty, target.unitType);
        const mov: StockMovement = {
          id: generateId('mov'),
          productId: target.id,
          productName: target.name,
          unitType: target.unitType,
          type: 'adjust',
          quantity: -qty,
          date,
          reason: reason.trim() || 'Damage / Wastage adjustment',
          createdAt: new Date().toISOString(),
        };
        result = { ok: true };
        return {
          ...prev,
          products: prev.products.map((p) => (p.id === productId ? { ...p, currentStock: nextStock } : p)),
          stockMovements: [mov, ...prev.stockMovements],
        };
      });
      return result;
    },
    []
  );

  // Shops
  const addShop = useCallback((input: Omit<Shop, 'id' | 'createdAt'>): ActionResult => {
    const id = generateId('shop');
    const shop: Shop = {
      ...input,
      id,
      createdAt: new Date().toISOString(),
    };
    setData((prev) => ({
      ...prev,
      shops: [shop, ...prev.shops],
    }));
    return { ok: true, id };
  }, []);

  const updateShop = useCallback((id: string, updates: Omit<Shop, 'id' | 'createdAt'>): ActionResult => {
    setData((prev) => ({
      ...prev,
      shops: prev.shops.map((s) => (s.id === id ? { ...s, ...updates } : s)),
      sales: prev.sales.map((sale) => (sale.shopId === id ? { ...sale, shopName: updates.shopName } : sale)),
      payments: prev.payments.map((pay) => (pay.shopId === id ? { ...pay, shopName: updates.shopName } : pay)),
    }));
    return { ok: true, id };
  }, []);

  const deleteShop = useCallback((id: string): ActionResult => {
    setData((prev) => ({
      ...prev,
      shops: prev.shops.filter((s) => s.id !== id),
    }));
    return { ok: true };
  }, []);

  // Sales (create, edit, delete with full stock validation & restoration)
  const createSale = useCallback(
    (payload: {
      shopId: string;
      date: string;
      items: SaleItem[];
      discount: number;
      paidNow: number;
      paymentMethod: Sale['paymentMethod'];
      note: string;
    }): ActionResult => {
      if (payload.items.length === 0) {
        return { ok: false, error: 'Add at least one item to the sale.' };
      }

      // Check stock availability against current state synchronously
      const requestedByProduct: Record<string, number> = {};
      for (const item of payload.items) {
        requestedByProduct[item.productId] = (requestedByProduct[item.productId] || 0) + item.quantity;
      }

      for (const [prodId, reqQty] of Object.entries(requestedByProduct)) {
        const prod = data.products.find((p) => p.id === prodId);
        if (!prod) return { ok: false, error: 'Selected product no longer exists.' };
        if (reqQty > prod.currentStock + 1e-9) {
          return {
            ok: false,
            error: `Insufficient stock for ${prod.name}. Available: ${prod.currentStock} ${prod.unitType === 'PCS' ? 'pcs' : 'KG'}`,
          };
        }
      }

      const shop = data.shops.find((s) => s.id === payload.shopId);
      if (!shop) return { ok: false, error: 'Please select a valid shop.' };

      const id = generateId('sale');
      const now = new Date().toISOString();
      const subtotal = Math.round(payload.items.reduce((sum, i) => sum + i.lineTotal, 0) * 100) / 100;
      const discount = Math.max(0, Math.round(payload.discount * 100) / 100);
      const total = Math.max(0, Math.round((subtotal - discount) * 100) / 100);
      const paidNow = Math.max(0, Math.round(payload.paidNow * 100) / 100);

      let createdInvId = id;
      setData((prev) => {
        const invNum = `INV-${String(prev.nextInvoiceSeq).padStart(4, '0')}`;
        const newSale: Sale = {
          id,
          invoiceNumber: invNum,
          shopId: shop.id,
          shopName: shop.shopName,
          date: payload.date,
          items: payload.items,
          subtotal,
          discount,
          total,
          paidNow,
          paymentMethod: payload.paymentMethod,
          note: payload.note.trim(),
          createdAt: now,
        };

        const newMovements: StockMovement[] = payload.items.map((item) => ({
          id: generateId('mov'),
          productId: item.productId,
          productName: item.productName,
          unitType: item.unitType,
          type: 'sale',
          quantity: -roundQty(item.quantity, item.unitType),
          date: payload.date,
          reason: `Sale ${invNum} (${shop.shopName})`,
          createdAt: now,
        }));

        const updatedProducts = prev.products.map((p) => {
          const soldQty = requestedByProduct[p.id];
          if (!soldQty) return p;
          return {
            ...p,
            currentStock: Math.max(0, roundQty(p.currentStock - soldQty, p.unitType)),
          };
        });

        createdInvId = id;
        return {
          ...prev,
          nextInvoiceSeq: prev.nextInvoiceSeq + 1,
          products: updatedProducts,
          stockMovements: [...newMovements, ...prev.stockMovements],
          sales: [newSale, ...prev.sales],
        };
      });

      return { ok: true, id: createdInvId };
    },
    [data.products, data.shops]
  );

  const updateSale = useCallback(
    (
      saleId: string,
      payload: {
        shopId: string;
        date: string;
        items: SaleItem[];
        discount: number;
        paidNow: number;
        paymentMethod: Sale['paymentMethod'];
        note: string;
      }
    ): ActionResult => {
      const existingSale = data.sales.find((s) => s.id === saleId);
      if (!existingSale) return { ok: false, error: 'Sale not found.' };
      if (payload.items.length === 0) return { ok: false, error: 'Add at least one item.' };

      const shop = data.shops.find((s) => s.id === payload.shopId);
      if (!shop) return { ok: false, error: 'Please select a valid shop.' };

      // Calculate restored stock first
      const restoredByProduct: Record<string, number> = {};
      for (const oldItem of existingSale.items) {
        restoredByProduct[oldItem.productId] = (restoredByProduct[oldItem.productId] || 0) + oldItem.quantity;
      }

      const requestedByProduct: Record<string, number> = {};
      for (const newItem of payload.items) {
        requestedByProduct[newItem.productId] = (requestedByProduct[newItem.productId] || 0) + newItem.quantity;
      }

      for (const [prodId, reqQty] of Object.entries(requestedByProduct)) {
        const prod = data.products.find((p) => p.id === prodId);
        if (!prod) return { ok: false, error: 'Selected product no longer exists.' };
        const availableAfterRestore = roundQty(prod.currentStock + (restoredByProduct[prodId] || 0), prod.unitType);
        if (reqQty > availableAfterRestore + 1e-9) {
          return {
            ok: false,
            error: `Insufficient stock for ${prod.name}. Available: ${availableAfterRestore} ${prod.unitType === 'PCS' ? 'pcs' : 'KG'}`,
          };
        }
      }

      const subtotal = Math.round(payload.items.reduce((sum, i) => sum + i.lineTotal, 0) * 100) / 100;
      const discount = Math.max(0, Math.round(payload.discount * 100) / 100);
      const total = Math.max(0, Math.round((subtotal - discount) * 100) / 100);
      const paidNow = Math.max(0, Math.round(payload.paidNow * 100) / 100);
      const now = new Date().toISOString();

      setData((prev) => {
        const updatedProducts = prev.products.map((p) => {
          const restored = restoredByProduct[p.id] || 0;
          const requested = requestedByProduct[p.id] || 0;
          if (restored === 0 && requested === 0) return p;
          return {
            ...p,
            currentStock: Math.max(0, roundQty(p.currentStock + restored - requested, p.unitType)),
          };
        });

        const updatedSales = prev.sales.map((s) =>
          s.id === saleId
            ? {
                ...s,
                shopId: shop.id,
                shopName: shop.shopName,
                date: payload.date,
                items: payload.items,
                subtotal,
                discount,
                total,
                paidNow,
                paymentMethod: payload.paymentMethod,
                note: payload.note.trim(),
                updatedAt: now,
              }
            : s
        );

        const adjustmentMovs: StockMovement[] = [
          ...existingSale.items.map((item) => ({
            id: generateId('mov'),
            productId: item.productId,
            productName: item.productName,
            unitType: item.unitType,
            type: 'sale_restore' as const,
            quantity: roundQty(item.quantity, item.unitType),
            date: payload.date,
            reason: `Edited ${existingSale.invoiceNumber} (restored)`,
            createdAt: now,
          })),
          ...payload.items.map((item) => ({
            id: generateId('mov'),
            productId: item.productId,
            productName: item.productName,
            unitType: item.unitType,
            type: 'sale' as const,
            quantity: -roundQty(item.quantity, item.unitType),
            date: payload.date,
            reason: `Edited ${existingSale.invoiceNumber} (${shop.shopName})`,
            createdAt: now,
          })),
        ];

        return {
          ...prev,
          products: updatedProducts,
          sales: updatedSales,
          stockMovements: [...adjustmentMovs, ...prev.stockMovements],
        };
      });

      return { ok: true, id: saleId };
    },
    [data.products, data.sales, data.shops]
  );

  const deleteSale = useCallback((saleId: string): ActionResult => {
    setData((prev) => {
      const target = prev.sales.find((s) => s.id === saleId);
      if (!target) return prev;
      const now = new Date().toISOString();

      const restoredByProduct: Record<string, number> = {};
      for (const item of target.items) {
        restoredByProduct[item.productId] = (restoredByProduct[item.productId] || 0) + item.quantity;
      }

      const updatedProducts = prev.products.map((p) => {
        const restored = restoredByProduct[p.id];
        if (!restored) return p;
        return {
          ...p,
          currentStock: roundQty(p.currentStock + restored, p.unitType),
        };
      });

      const restoreMovs: StockMovement[] = target.items.map((item) => ({
        id: generateId('mov'),
        productId: item.productId,
        productName: item.productName,
        unitType: item.unitType,
        type: 'sale_restore',
        quantity: roundQty(item.quantity, item.unitType),
        date: getTodayISO(),
        reason: `Deleted ${target.invoiceNumber} (stock restored)`,
        createdAt: now,
      }));

      return {
        ...prev,
        products: updatedProducts,
        sales: prev.sales.filter((s) => s.id !== saleId),
        payments: prev.payments.map((p) =>
          p.saleId === saleId ? { ...p, saleId: undefined, invoiceNumber: undefined } : p
        ),
        stockMovements: [...restoreMovs, ...prev.stockMovements],
      };
    });
    return { ok: true };
  }, []);

  // Payments
  const addPayment = useCallback((input: Omit<Payment, 'id' | 'createdAt' | 'shopName'>): ActionResult => {
    const shop = data.shops.find((s) => s.id === input.shopId);
    if (!shop) return { ok: false, error: 'Select a valid shop.' };
    if (!Number.isFinite(input.amount) || input.amount <= 0) {
      return { ok: false, error: 'Payment amount must be greater than zero.' };
    }
    const linkedSale = input.saleId ? data.sales.find((s) => s.id === input.saleId) : undefined;
    const id = generateId('pay');
    const payment: Payment = {
      ...input,
      id,
      shopName: shop.shopName,
      saleId: linkedSale?.id,
      invoiceNumber: linkedSale?.invoiceNumber,
      amount: Math.round(input.amount * 100) / 100,
      createdAt: new Date().toISOString(),
    };
    setData((prev) => ({
      ...prev,
      payments: [payment, ...prev.payments],
    }));
    return { ok: true, id };
  }, [data.shops, data.sales]);

  const deletePayment = useCallback((id: string): ActionResult => {
    setData((prev) => ({
      ...prev,
      payments: prev.payments.filter((p) => p.id !== id),
    }));
    return { ok: true };
  }, []);

  // Expenses
  const addExpense = useCallback((input: Omit<Expense, 'id' | 'createdAt'>): ActionResult => {
    if (!Number.isFinite(input.amount) || input.amount <= 0) {
      return { ok: false, error: 'Expense amount must be greater than zero.' };
    }
    const id = generateId('exp');
    const expense: Expense = {
      ...input,
      id,
      amount: Math.round(input.amount * 100) / 100,
      createdAt: new Date().toISOString(),
    };
    setData((prev) => ({
      ...prev,
      expenses: [expense, ...prev.expenses],
    }));
    return { ok: true, id };
  }, []);

  const updateExpense = useCallback((id: string, updates: Omit<Expense, 'id' | 'createdAt'>): ActionResult => {
    setData((prev) => ({
      ...prev,
      expenses: prev.expenses.map((e) =>
        e.id === id ? { ...e, ...updates, amount: Math.round(updates.amount * 100) / 100 } : e
      ),
    }));
    return { ok: true, id };
  }, []);

  const deleteExpense = useCallback((id: string): ActionResult => {
    setData((prev) => ({
      ...prev,
      expenses: prev.expenses.filter((e) => e.id !== id),
    }));
    return { ok: true };
  }, []);

  // Backup / Sample / Reset
  const importBackupData = useCallback((rawJson: string): ActionResult => {
    try {
      const parsed = JSON.parse(rawJson) as Partial<AppData>;
      if (
        !parsed ||
        typeof parsed !== 'object' ||
        !Array.isArray(parsed.products) ||
        !Array.isArray(parsed.shops) ||
        !Array.isArray(parsed.sales)
      ) {
        return { ok: false, error: 'Invalid MNM Beanuts backup file format.' };
      }
      const base = createEmptyAppData();
      setData({
        ...base,
        ...parsed,
        isSampleData: Boolean(parsed.isSampleData),
        settings: {
          ...base.settings,
          ...(parsed.settings || {}),
        },
        products: parsed.products,
        stockMovements: parsed.stockMovements || [],
        shops: parsed.shops,
        sales: parsed.sales,
        payments: parsed.payments || [],
        expenses: parsed.expenses || [],
      });
      return { ok: true };
    } catch {
      return { ok: false, error: 'Could not read JSON file.' };
    }
  }, []);

  const clearSampleData = useCallback(() => {
    setData((prev) => ({
      ...createEmptyAppData(),
      settings: prev.settings,
    }));
  }, []);

  const resetAllData = useCallback(() => {
    setData(createEmptyAppData());
  }, []);

  return {
    data,
    getShopLedger,
    getSalePaymentSummary,
    updateSettings,
    addProduct,
    updateProduct,
    deleteProduct,
    addStock,
    adjustStock,
    addShop,
    updateShop,
    deleteShop,
    createSale,
    updateSale,
    deleteSale,
    addPayment,
    deletePayment,
    addExpense,
    updateExpense,
    deleteExpense,
    importBackupData,
    clearSampleData,
    resetAllData,
  };
}
