import type {
  Sale,
  SaleReceipt,
  SaleReceiptItem,
  SaleReceiptPayment,
  SaleFilters,
  SaleStatus,
  SalePaymentMethod
} from './sale'

// ==========================================
// TIPOS REUTILIZADOS DE VENTAS
// ==========================================

export type {
  Sale,
  SaleReceipt,
  SaleReceiptItem,
  SaleReceiptPayment,
  SaleFilters,
  SaleStatus,
  SalePaymentMethod
}

export { EMPTY_SALE_FILTERS } from './sale'

// ==========================================
// CONFIGURACIÓN DEL COMPROBANTE
// ==========================================

export interface ReceiptSettings {
  business_name: string
  logo_url: string | null
  address: string | null
  phone: string | null
  tax_id: string | null

  currency: string
  locale: string
  timezone: string

  receipt_title: string
  receipt_footer: string | null

  receipt_show_logo: boolean
  receipt_show_address: boolean
  receipt_show_phone: boolean
  receipt_show_tax_id: boolean
  receipt_show_seller: boolean
  receipt_show_payment_method: boolean
  receipt_show_customer: boolean
  receipt_show_discount: boolean
}

// ==========================================
// CONFIGURACIÓN PREDETERMINADA
// ==========================================

export const DEFAULT_RECEIPT_SETTINGS: ReceiptSettings = {
  business_name: 'Kiosco Lucila',
  logo_url: null,
  address: null,
  phone: null,
  tax_id: null,

  currency: 'ARS',
  locale: 'es-AR',
  timezone: 'America/Argentina/Buenos_Aires',

  receipt_title: 'Comprobante de venta',
  receipt_footer: '¡Gracias por tu compra!',

  receipt_show_logo: true,
  receipt_show_address: true,
  receipt_show_phone: true,
  receipt_show_tax_id: false,
  receipt_show_seller: true,
  receipt_show_payment_method: true,
  receipt_show_customer: true,
  receipt_show_discount: true
}

// ==========================================
// COMPROBANTE COMPLETO
// ==========================================

export interface ReceiptDocument {
  receipt: SaleReceipt
  settings: ReceiptSettings
  logoUrl: string | null
}

// ==========================================
// FORMATO DEL COMPROBANTE
// ==========================================

export type ReceiptFormat = 'a4' | 'thermal'

// ==========================================
// OPCIONES DE GENERACIÓN DEL PDF
// ==========================================

export interface ReceiptPdfOptions {
  format: ReceiptFormat
  fileName?: string
}

export const DEFAULT_RECEIPT_PDF_OPTIONS: ReceiptPdfOptions = {
  format: 'a4'
}

// ==========================================
// FORMATOS DISPONIBLES
// ==========================================

export const RECEIPT_FORMATS: {
  value: ReceiptFormat
  label: string
  description: string
}[] = [
  {
    value: 'a4',
    label: 'Hoja A4',
    description: 'Formato estándar para descargar e imprimir.'
  },
  {
    value: 'thermal',
    label: 'Ticket térmico',
    description: 'Formato de 80 mm para impresoras de tickets.'
  }
]

// ==========================================
// ACCIONES DEL COMPROBANTE
// ==========================================

export type ReceiptAction =
  | 'view'
  | 'download'
  | 'print'
  | 'share'
  | 'cancel'
  | 'delete'

// ==========================================
// PERMISOS
// ==========================================

export interface ReceiptPermissions {
  canView: boolean
  canDownload: boolean
  canPrint: boolean
  canShare: boolean
  canCancel: boolean
  canDelete: boolean
}

// ==========================================
// RESUMEN DE COMPROBANTES
// ==========================================

export interface ReceiptSummary {
  totalSales: number
  completedSales: number
  cancelledSales: number
  totalRevenue: number
  totalDiscounts: number
}

// ==========================================
// PAGINACIÓN
// ==========================================

export const RECEIPTS_PAGE_SIZE = 20

// ==========================================
// ANULACIÓN DE VENTA
// ==========================================

export interface CancelReceiptData {
  saleId: string
  reason: string
}

// ==========================================
// ELIMINACIÓN DE VENTA
// ==========================================

export interface DeleteReceiptData {
  saleId: string
  reason: string
  confirmed: boolean
}

// ==========================================
// MODAL DE CONFIRMACIÓN
// ==========================================

export type ReceiptConfirmationAction = 'cancel' | 'delete'

export interface ReceiptConfirmation {
  action: ReceiptConfirmationAction
  sale: Sale
}

// ==========================================
// RESULTADO DE COMPARTIR COMPROBANTE
// ==========================================

export type ReceiptShareResult = 'shared' | 'downloaded' | 'cancelled'

// ==========================================
// MENSAJES DEL COMPROBANTE
// ==========================================

export const RECEIPT_INTERNAL_NOTICE =
  'Comprobante interno no válido como factura fiscal.'

export const RECEIPT_CANCELLED_NOTICE = 'VENTA ANULADA'

// ==========================================
// ESTADOS DEL COMPROBANTE
// ==========================================

export const RECEIPT_STATUS_LABELS: Record<SaleStatus, string> = {
  completed: 'Completada',
  cancelled: 'Anulada'
}
