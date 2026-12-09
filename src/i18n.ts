import { ExpenseCategory, PaymentMethod, ProductCategory, UnitType } from './types';

export const LABELS = {
  // Navigation
  nav_dashboard: 'Dashboard',
  nav_sales: 'Sales / Billing',
  nav_products: 'Products / Stock',
  nav_shops: 'Shops',
  nav_payments: 'Payments',
  nav_accounts: 'Accounts & Expenses',
  nav_reports: 'Reports',
  nav_settings: 'Settings',
  nav_more: 'More',

  // Common Actions
  new_sale: 'New Sale',
  save: 'Save',
  cancel: 'Cancel',
  edit: 'Edit',
  delete: 'Delete',
  close: 'Close',
  search: 'Search...',
  add: 'Add',
  confirm: 'Confirm',
  print_pdf: 'Print / PDF',
  export_csv: 'Export CSV',
  call: 'Call',
  whatsapp: 'WhatsApp',
  back: 'Back',
  view: 'View',
  clear_sample: 'Clear Sample Data',

  // Dashboard
  today_sales: "Today's Sales",
  month_sales: "This Month's Sales",
  pending_payments: 'Pending from Shops',
  stock_value: 'Total Stock Value',
  low_stock_alerts: 'Low Stock Alerts',
  sales_30_days: 'Sales (Last 30 Days)',
  top_shops: 'Top 5 Shops',
  top_products: 'Top Selling Products',
  all_stock_healthy: 'All stock levels are above alert thresholds.',

  // Products / Stock
  add_product: 'Add Product',
  add_stock: 'Add Stock',
  adjust_stock: 'Adjust / Damage',
  stock_list: 'Stock List',
  stock_history: 'Stock History',
  product_name: 'Product Name',
  category: 'Category',
  unit_type: 'Unit Type',
  cost_price: 'Cost Price',
  selling_price: 'Selling Price',
  current_stock: 'Current Stock',
  low_stock_level: 'Low Stock Alert',
  low_stock_badge: 'Low Stock',
  in_stock_badge: 'In Stock',

  // Shops
  add_shop: 'Add Shop',
  shop_name: 'Shop Name',
  owner_name: 'Owner Name',
  phone: 'Phone',
  address_area: 'Address / Area',
  notes: 'Notes',
  balance_due: 'Balance Due',
  total_billed: 'Total Sales',
  total_paid: 'Total Paid',
  sales_history: 'Sales History',
  payments_history: 'Payments History',

  // Sales / Billing
  create_sale: 'Create Sale',
  edit_sale: 'Edit Sale',
  select_shop: 'Select Shop',
  date: 'Date',
  add_item: 'Add Item',
  quantity: 'Qty',
  unit_price: 'Rate',
  line_total: 'Amount',
  subtotal: 'Subtotal',
  discount: 'Discount',
  grand_total: 'Grand Total',
  paid_now: 'Amount Paid Now',
  invoice: 'Invoice',

  // Payments
  record_payment: 'Record Payment',
  payment_method: 'Method',
  amount: 'Amount',
  pending_list: 'Pending Payments (Highest Due First)',
  whatsapp_reminder: 'WhatsApp Reminder',

  // Expenses & Accounts
  add_expense: 'Add Expense',
  total_received: 'Total Received',
  total_expenses: 'Total Expenses',
  cost_of_goods: 'Cost of Goods',
  net_profit: 'Net Profit',
  profit_per_product: 'Profit per Product',

  // Settings
  business_profile: 'Business Profile',
  backup_restore: 'Backup & Restore',
  export_backup: 'Export JSON Backup',
  import_backup: 'Import JSON Backup',
  reset_all: 'Reset All Data',
} as const;

export type TranslationKey = keyof typeof LABELS;

export function tr(key: TranslationKey, _lang?: string): string {
  return LABELS[key];
}

export function trUnit(unit: UnitType, _lang?: string): string {
  return unit === 'KG' ? 'KG' : 'pcs';
}

export function trCategory(cat: ProductCategory, _lang?: string): string {
  return cat;
}

export function trPaymentMethod(method: PaymentMethod, _lang?: string): string {
  return method;
}

export function trExpenseCategory(cat: ExpenseCategory, _lang?: string): string {
  return cat;
}
