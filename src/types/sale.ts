import type { Product } from './product'

// ==========================================
// MÉTODOS DE PAGO
// ==========================================

export type PaymentMethod =
  | 'cash'
  | 'debit_card'
  | 'credit_card'
  | 'transfer'
  | 'digital_wallet'
  | 'other'

export type SalePaymentMethod = PaymentMethod | 'mixed'

export const PAYMENT_METHODS: {
  value: PaymentMethod
  label: string
}[] = [
  {
    value: 'cash',
    label: 'Efectivo'
  },
  {
    value: 'debit_card',
    label: 'Tarjeta de débito'
  },
  {
    value: 'credit_card',
    label: 'Tarjeta de crédito'
  },
  {
    value: 'transfer',
    label: 'Transferencia'
  },
  {
    value: 'digital_wallet',
    label: 'Billetera virtual'
  },
  {
    value: 'other',
    label: 'Otro medio de pago'
  }
]

export const PAYMENT_METHOD_LABELS: Record<SalePaymentMethod, string> = {
  cash: 'Efectivo',
  debit_card: 'Tarjeta de débito',
  credit_card: 'Tarjeta de crédito',
  transfer: 'Transferencia',
  digital_wallet: 'Billetera virtual',
  mixed: 'Pago combinado',
  other: 'Otro medio de pago'
}

// ==========================================
// ESTADO DE LA VENTA
// ==========================================

export type SaleStatus = 'completed' | 'cancelled'

export const SALE_STATUS_LABELS: Record<SaleStatus, string> = {
  completed: 'Completada',
  cancelled: 'Anulada'
}

// ==========================================
// MÉTODO DE BÚSQUEDA
// ==========================================

export type SaleSearchMethod = 'barcode' | 'name' | 'camera'

// ==========================================
// PRODUCTOS DEL CARRITO
// ==========================================

export interface SaleCartItem {
  product: Product
  quantity: number
  unitPrice: number | null
  manualPrice: boolean
}

// ==========================================
// INFORMACIÓN DEL CLIENTE
// ==========================================

export interface SaleCustomer {
  name: string
  phone: string
  email: string
}

export const EMPTY_SALE_CUSTOMER: SaleCustomer = {
  name: '',
  phone: '',
  email: ''
}

// ==========================================
// INFORMACIÓN DEL PAGO
// ==========================================

export interface SalePaymentInput {
  payment_method: PaymentMethod
  amount: number
  payment_reference?: string | null
}

// ==========================================
// FORMULARIO DE VENTA
// ==========================================

export interface SaleFormData {
  customer: SaleCustomer
  discount: string
  paymentMethod: PaymentMethod | ''
  amountReceived: string
  paymentReference: string
  notes: string
}

export const EMPTY_SALE_FORM: SaleFormData = {
  customer: {
    ...EMPTY_SALE_CUSTOMER
  },
  discount: '',
  paymentMethod: '',
  amountReceived: '',
  paymentReference: '',
  notes: ''
}

// ==========================================
// TOTALES DE LA VENTA
// ==========================================

export interface SaleTotals {
  subtotal: number
  discount: number
  total: number
  totalQuantity: number
  change: number
  missingPriceItems: number
}

// ==========================================
// PRODUCTOS ENVIADOS A SUPABASE
// ==========================================

export interface CreateSaleItem {
  product_id: string
  quantity: number
  unit_price?: number
}

// ==========================================
// REGISTRAR UNA VENTA
// ==========================================

export interface CreateSaleData {
  items: CreateSaleItem[]
  discount: number
  payments: SalePaymentInput[]
  customer_name: string | null
  customer_phone: string | null
  customer_email: string | null
  notes: string | null
  request_id: string
}

// ==========================================
// RESULTADO DE LA VENTA REGISTRADA
// ==========================================

export interface CreateSaleResult {
  sale_id: string
  sale_number: number
  subtotal: number
  discount: number
  total: number
}

// ==========================================
// VENTA GUARDADA
// ==========================================

export interface Sale {
  id: string
  sale_number: number
  customer_name: string | null
  customer_phone: string | null
  customer_email: string | null
  subtotal: number
  discount: number
  total: number
  payment_method: SalePaymentMethod | null
  payment_reference: string | null
  status: SaleStatus
  notes: string | null
  created_by: string | null
  seller_name: string | null
  cash_session_id: string | null
  cancelled_by: string | null
  cancelled_at: string | null
  cancelled_reason: string | null
  created_at: string
  updated_at: string
}

// ==========================================
// DETALLE DE PRODUCTOS VENDIDOS
// ==========================================

export interface SaleItem {
  id: string
  sale_id: string
  product_id: string | null
  product_name: string | null
  product_barcode: string | null
  product_internal_code: string | null
  quantity: number
  unit_price: number
  subtotal: number
  manual_price: boolean
  stock_discounted: boolean
  notes: string | null
  created_at: string
}

// ==========================================
// PAGOS REGISTRADOS
// ==========================================

export interface SalePayment {
  id: string
  sale_id: string
  payment_method: PaymentMethod
  amount: number
  payment_reference: string | null
  notes: string | null
  created_at: string
}

// ==========================================
// COMPROBANTE DE VENTA
// ==========================================

export interface SaleReceiptItem {
  id: string
  product_name: string | null
  product_barcode: string | null
  quantity: number
  unit_price: number
  subtotal: number
}

export interface SaleReceiptPayment {
  payment_method: PaymentMethod
  amount: number
}

export interface SaleReceipt {
  id: string
  sale_number: number
  created_at: string
  customer_name: string | null
  customer_phone: string | null
  customer_email: string | null
  seller_name: string | null
  subtotal: number
  discount: number
  total: number
  payment_method: SalePaymentMethod | null
  status: SaleStatus
  items: SaleReceiptItem[]
  payments: SaleReceiptPayment[]
}

// ==========================================
// CONFIGURACIÓN OPERATIVA
// ==========================================

export interface SaleOperationSettings {
  allow_negative_stock: boolean
  allow_sales_without_cash_session: boolean
}

// ==========================================
// FILTROS DE VENTAS
// ==========================================

export interface SaleFilters {
  search: string
  status: 'all' | SaleStatus
  paymentMethod: 'all' | SalePaymentMethod | 'unknown'
  startDate: string
  endDate: string
}

export const EMPTY_SALE_FILTERS: SaleFilters = {
  search: '',
  status: 'all',
  paymentMethod: 'all',
  startDate: '',
  endDate: ''
}
