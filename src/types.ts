export type UnitType = 'KG' | 'PCS';

export type ProductCategory = 'Peanut Nuts' | 'Beanuts' | 'Other';

export type PaymentMethod = 'Cash' | 'Bank' | 'Cheque';

export type ExpenseCategory =
  | 'Raw material'
  | 'Transport'
  | 'Packing'
  | 'Labour'
  | 'Electricity'
  | 'Other';

export type NavTab =
  | 'dashboard'
  | 'sales'
  | 'products'
  | 'shops'
  | 'payments'
  | 'accounts'
  | 'reports'
  | 'settings';

export interface Product {
  id: string;
  name: string;
  category: ProductCategory;
  unitType: UnitType;
  costPrice: number;
  sellingPrice: number;
  currentStock: number;
  lowStockAlert: number;
  createdAt: string;
}

export interface StockMovement {
  id: string;
  productId: string;
  productName: string;
  unitType: UnitType;
  type: 'add' | 'adjust' | 'sale' | 'sale_restore';
  quantity: number; // positive for add/restore, negative for adjust/sale
  date: string; // YYYY-MM-DD
  reason: string;
  createdAt: string;
}

export interface Shop {
  id: string;
  shopName: string;
  ownerName: string;
  phone: string;
  address: string;
  notes: string;
  createdAt: string;
}

export interface SaleItem {
  productId: string;
  productName: string;
  unitType: UnitType;
  quantity: number;
  unitPrice: number;
  costPrice: number;
  lineTotal: number;
}

export interface Sale {
  id: string;
  invoiceNumber: string;
  shopId: string;
  shopName: string;
  date: string; // YYYY-MM-DD
  items: SaleItem[];
  subtotal: number;
  discount: number;
  total: number;
  paidNow: number;
  paymentMethod: PaymentMethod;
  note: string;
  createdAt: string;
  updatedAt?: string;
}

export interface Payment {
  id: string;
  shopId: string;
  shopName: string;
  saleId?: string;
  invoiceNumber?: string;
  date: string; // YYYY-MM-DD
  amount: number;
  method: PaymentMethod;
  note: string;
  createdAt: string;
}

export interface Expense {
  id: string;
  category: ExpenseCategory;
  amount: number;
  date: string; // YYYY-MM-DD
  note: string;
  createdAt: string;
}

export interface BusinessSettings {
  businessName: string;
  phone: string;
  address: string;
  invoiceFooter: string;
  defaultLowStock: number;
}

export interface AppData {
  version: number;
  isSampleData: boolean;
  nextInvoiceSeq: number;
  products: Product[];
  stockMovements: StockMovement[];
  shops: Shop[];
  sales: Sale[];
  payments: Payment[];
  expenses: Expense[];
  settings: BusinessSettings;
}
