export interface ShopProfile {
  id: string;
  shop_name: string | null;
  owner_name: string | null;
  phone: string | null;
  address: string | null;
  upi_id: string | null;
  qr_code_url: string | null;
  banner_url: string | null;
  updated_at: string | null;
  header_image_url: string | null;
  header_animation_url?: string | null;
  logo_url?: string | null;
  show_header_image?: boolean | null;
  show_logo?: boolean | null;
  promo_banner_url: string | null;
  show_promo_banner: boolean | null;
  show_catalog?: boolean | null;
  promo_linked_product_id: number | string | null;
  promo_target_search: string | null;
  announcement?: string | null;
  announcement_text?: string | null;
  notice?: string | null;
}

export interface Folder {
  id: number;
  name: string;
  description: string | null;
  area_tag: string | null;
  color_hex: string | null;
  created_at: string | null;
}

export interface Customer {
  id: number;
  folder_id: number | null;
  name: string;
  phone: string | null;
  book_number: string | null;
  page_number: string | null;
  email: string | null;
  address: string | null;
  notes: string | null;
  status: string | null;
  created_at: string | null;
}

export type TransactionType =
  | 'GOODS_PROVIDED'
  | 'PAYMENT_DEPOSIT'
  | 'GOODS_RETURNED'
  | string;

export interface Transaction {
  id: number;
  customer_id: number;
  folder_id: number | null;
  type: TransactionType;
  item_description: string | null;
  quantity: number | null;
  unit_type: string | null;
  quantity_double: number | null;
  unit_price: number | null;
  total_amount: number;
  date: string;
  notes: string | null;
}

export interface Product {
  id: number;
  name: string;
  description: string | null;
  category: string | null;
  price: number;
  cost_price: number | null;
  stock_quantity: number | null;
  unit: string | null;
  barcode: string | null;
  image_uri: string | null;
  created_at: string | null;
  metal_type: string | null;
  size_spec: string | null;
  mrp: number | null;
  selling_price: number | null;
  in_stock: boolean;
  image_uris: string | string[] | null;
  warranty?: string | null;
  warranty_period?: string | null;
  warranty_info?: string | null;
  cash_only?: boolean | null;
  only_cash?: boolean | null;
}

export interface CustomerLoginPayload {
  customer_name: string;
  phone: string;
  address: string;
  latitude: number | null;
  longitude: number | null;
  device_info: string;
  device_model?: string;
  logged_in_at: string;
  location_source?: 'gps' | 'ip' | 'none';
  accuracy?: number | null;
}

export interface CustomerSessionActivityPayload {
  event: 'heartbeat' | 'logout';
  customer_name: string;
  phone: string;
  device_model: string;
  device_info: string;
}

export interface SavedAccount {
  customerId: number;
  name: string;
  phone10: string;
  rawPhone: string;
  bookNumber: string | null;
  pageNumber: string | null;
  status: string | null;
  lastUsedAt: string;
}

export interface LedgerSummary {
  totalGoods: number;
  totalDeposit: number;
  totalReturned: number;
  netBalance: number;
}

export interface LedgerWindowMeta {
  windowMonths: number;
  cutoffDate: string;
  allTimeSummary: LedgerSummary;
  openingBalance: number;
  olderTransactionsCount: number;
  latestPaymentDate: string | null;
  oldestGoodsDate: string | null;
}
