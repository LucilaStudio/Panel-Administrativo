import { supabase } from '../lib/supabase'

import {
  getSales,
  getSaleById,
  getSaleReceipt,
  filterSales,
  cancelSale,
  deleteSale,
  roundMoney,
  formatSaleNumber,
  getSaleError
} from './sales.service'

import type {
  Sale,
  SaleFilters,
  ReceiptSettings,
  ReceiptDocument,
  ReceiptSummary,
  CancelReceiptData,
  DeleteReceiptData
} from '../types/receipt'

import { DEFAULT_RECEIPT_SETTINGS } from '../types/receipt'

// ==========================================
// CONFIGURACIÓN
// ==========================================

const BUSINESS_ASSETS_BUCKET = 'business-assets'

const SIGNED_URL_DURATION = 3600

// ==========================================
// OBTENER COMPROBANTES
// ==========================================

export async function getReceipts (): Promise<Sale[]> {
  return await getSales()
}

// ==========================================
// OBTENER COMPROBANTE POR ID
// ==========================================

export async function getReceiptById (saleId: string): Promise<Sale> {
  if (!saleId.trim()) {
    throw new Error('No se indicó el comprobante.')
  }

  return await getSaleById(saleId)
}

// ==========================================
// FILTRAR COMPROBANTES
// ==========================================

export function filterReceipts (receipts: Sale[], filters: SaleFilters): Sale[] {
  return filterSales(receipts, filters)
}

// ==========================================
// RESUMEN DE COMPROBANTES
// ==========================================

export function calculateReceiptSummary (receipts: Sale[]): ReceiptSummary {
  const completed = receipts.filter(receipt => receipt.status === 'completed')

  const cancelled = receipts.filter(receipt => receipt.status === 'cancelled')

  const totalRevenue = roundMoney(
    completed.reduce((total, receipt) => total + Number(receipt.total), 0)
  )

  const totalDiscounts = roundMoney(
    completed.reduce((total, receipt) => total + Number(receipt.discount), 0)
  )

  return {
    totalSales: receipts.length,
    completedSales: completed.length,
    cancelledSales: cancelled.length,
    totalRevenue,
    totalDiscounts
  }
}

// ==========================================
// OBTENER CONFIGURACIÓN DEL COMPROBANTE
// ==========================================

export async function getReceiptSettings (): Promise<ReceiptSettings> {
  const { data, error } = await supabase.rpc('get_receipt_settings')

  if (error) throw error

  const settings = Array.isArray(data) ? data[0] : data

  if (!settings || typeof settings !== 'object') {
    throw new Error('No se pudo obtener la configuración del comprobante.')
  }

  return {
    business_name:
      settings.business_name ?? DEFAULT_RECEIPT_SETTINGS.business_name,

    logo_url: settings.logo_url ?? null,

    address: settings.address ?? null,

    phone: settings.phone ?? null,

    tax_id: settings.tax_id ?? null,

    currency: settings.currency ?? DEFAULT_RECEIPT_SETTINGS.currency,

    locale: settings.locale ?? DEFAULT_RECEIPT_SETTINGS.locale,

    timezone: settings.timezone ?? DEFAULT_RECEIPT_SETTINGS.timezone,

    receipt_title:
      settings.receipt_title ?? DEFAULT_RECEIPT_SETTINGS.receipt_title,

    receipt_footer: settings.receipt_footer ?? null,

    receipt_show_logo: settings.receipt_show_logo === true,

    receipt_show_address: settings.receipt_show_address === true,

    receipt_show_phone: settings.receipt_show_phone === true,

    receipt_show_tax_id: settings.receipt_show_tax_id === true,

    receipt_show_seller: settings.receipt_show_seller === true,

    receipt_show_payment_method: settings.receipt_show_payment_method === true,

    receipt_show_customer: settings.receipt_show_customer === true,

    receipt_show_discount: settings.receipt_show_discount === true
  }
}

// ==========================================
// OBTENER LOGO DEL NEGOCIO
// ==========================================

export async function getReceiptLogoUrl (
  logoPath: string | null
): Promise<string | null> {
  if (!logoPath?.trim()) {
    return null
  }

  const { data, error } = await supabase.storage
    .from(BUSINESS_ASSETS_BUCKET)
    .createSignedUrl(logoPath.trim(), SIGNED_URL_DURATION)

  if (error) throw error

  return data?.signedUrl ?? null
}

// ==========================================
// OBTENER DOCUMENTO COMPLETO
// ==========================================

export async function getReceiptDocument (
  saleId: string
): Promise<ReceiptDocument> {
  if (!saleId.trim()) {
    throw new Error('No se indicó el comprobante.')
  }

  const [receipt, settings] = await Promise.all([
    getSaleReceipt(saleId),
    getReceiptSettings()
  ])

  let logoUrl: string | null = null

  if (settings.receipt_show_logo && settings.logo_url) {
    try {
      logoUrl = await getReceiptLogoUrl(settings.logo_url)
    } catch (error) {
      console.warn('No se pudo cargar el logo del comprobante.', error)
    }
  }

  return {
    receipt,
    settings,
    logoUrl
  }
}

// ==========================================
// GENERAR NOMBRE DEL ARCHIVO PDF
// ==========================================

export function getReceiptFileName (
  saleNumber: number,
  cancelled = false
): string {
  const number = formatSaleNumber(saleNumber)

  return cancelled
    ? `Kiosco-Lucila-Comprobante-${number}-ANULADO.pdf`
    : `Kiosco-Lucila-Comprobante-${number}.pdf`
}

// ==========================================
// FORMATEAR IMPORTES
// ==========================================

export function formatReceiptMoney (
  amount: number,
  settings: ReceiptSettings = DEFAULT_RECEIPT_SETTINGS
): string {
  return new Intl.NumberFormat(settings.locale, {
    style: 'currency',
    currency: settings.currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(amount)
}

// ==========================================
// FORMATEAR FECHA Y HORA
// ==========================================

export function formatReceiptDate (
  date: string,
  settings: ReceiptSettings = DEFAULT_RECEIPT_SETTINGS
): string {
  return new Intl.DateTimeFormat(settings.locale, {
    dateStyle: 'short',
    timeStyle: 'short',
    timeZone: settings.timezone
  }).format(new Date(date))
}

// ==========================================
// FORMATEAR CANTIDADES
// ==========================================

export function formatReceiptQuantity (quantity: number): string {
  return new Intl.NumberFormat('es-AR', {
    maximumFractionDigits: 3
  }).format(quantity)
}

// ==========================================
// FORMATEAR NÚMERO DE COMPROBANTE
// ==========================================

export function formatReceiptNumber (saleNumber: number): string {
  return formatSaleNumber(saleNumber)
}

// ==========================================
// ANULAR COMPROBANTE
// ==========================================

export async function cancelReceipt (data: CancelReceiptData): Promise<void> {
  if (!data.saleId.trim()) {
    throw new Error('No se indicó el comprobante.')
  }

  const reason = data.reason.trim()

  if (!reason) {
    throw new Error('Ingresá el motivo de la anulación.')
  }

  await cancelSale(data.saleId, reason)
}

// ==========================================
// ELIMINAR COMPROBANTE
// ==========================================

export async function deleteReceipt (data: DeleteReceiptData): Promise<void> {
  if (!data.saleId.trim()) {
    throw new Error('No se indicó el comprobante.')
  }

  if (!data.confirmed) {
    throw new Error('Debés confirmar la eliminación del comprobante.')
  }

  const reason = data.reason.trim()

  if (!reason) {
    throw new Error('Ingresá el motivo de la eliminación.')
  }

  await deleteSale(data.saleId, reason)
}

// ==========================================
// MENSAJE PARA COMPARTIR COMPROBANTE
// ==========================================

export function createReceiptShareMessage (document: ReceiptDocument): string {
  const { receipt, settings } = document

  const lines = [
    settings.business_name,
    settings.receipt_title,
    `N.º ${formatReceiptNumber(receipt.sale_number)}`,
    `Fecha: ${formatReceiptDate(receipt.created_at, settings)}`
  ]

  if (receipt.status === 'cancelled') {
    lines.push('VENTA ANULADA')
  }

  lines.push(`Total: ${formatReceiptMoney(receipt.total, settings)}`)

  if (settings.receipt_footer) {
    lines.push(settings.receipt_footer)
  }

  lines.push('Comprobante interno no válido como factura fiscal.')

  return lines.join('\n')
}

// ==========================================
// MANEJO DE ERRORES
// ==========================================

export function getReceiptError (error: unknown): string {
  if (typeof error === 'object' && error !== null) {
    const receiptError = error as {
      code?: string
      message?: string
    }

    if (receiptError.code === '42501') {
      return 'No tenés permiso para realizar esta operación.'
    }

    if (receiptError.code === 'PGRST116') {
      return 'No se encontró el comprobante solicitado.'
    }

    if (receiptError.code === '23503') {
      return 'El comprobante está relacionado con otros registros del sistema.'
    }

    if (receiptError.message) {
      return receiptError.message
    }
  }

  return getSaleError(error)
}
