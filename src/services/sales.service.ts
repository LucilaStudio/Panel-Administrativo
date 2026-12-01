import { supabase } from '../lib/supabase'

import {
  getProductByBarcode,
  searchProductsByName,
  getProductError
} from './products.service'

import type { Product } from '../types/product'

import type {
  Sale,
  SaleCartItem,
  SaleFormData,
  SaleTotals,
  SaleFilters,
  SaleReceipt,
  CreateSaleData,
  CreateSaleResult,
  SaleOperationSettings
} from '../types/sale'

import { PAYMENT_METHOD_LABELS } from '../types/sale'

// ==========================================
// CONFIGURACIÓN
// ==========================================

const PAGE_SIZE = 500

const SALE_COLUMNS = [
  'id',
  'sale_number',
  'customer_name',
  'customer_phone',
  'customer_email',
  'subtotal',
  'discount',
  'total',
  'payment_method',
  'payment_reference',
  'status',
  'notes',
  'created_by',
  'seller_name',
  'cash_session_id',
  'cancelled_by',
  'cancelled_at',
  'cancelled_reason',
  'created_at',
  'updated_at'
].join(',')

// ==========================================
// FUNCIONES AUXILIARES
// ==========================================

function optionalText (value: string): string | null {
  const cleanValue = value.trim()

  return cleanValue || null
}

function normalizeText (value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
}

export function roundMoney (value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100
}

export function roundQuantity (value: number): number {
  return Math.round((value + Number.EPSILON) * 1000) / 1000
}

export function parseSaleNumber (value: string): number | null {
  const cleanValue = value.trim().replace(',', '.')

  if (!cleanValue) return null

  const number = Number(cleanValue)

  return Number.isFinite(number) ? number : null
}

// ==========================================
// FORMATO DE IMPORTES
// ==========================================

export function formatSaleMoney (value: number): string {
  return new Intl.NumberFormat('es-AR', {
    style: 'currency',
    currency: 'ARS',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(value)
}

// ==========================================
// FORMATO DE CANTIDADES
// ==========================================

export function formatSaleQuantity (value: number): string {
  return new Intl.NumberFormat('es-AR', {
    maximumFractionDigits: 3
  }).format(value)
}

// ==========================================
// FORMATO DE NÚMERO DE COMPROBANTE
// ==========================================

export function formatSaleNumber (value: number): string {
  return String(value).padStart(8, '0')
}

// ==========================================
// FORMATO DE FECHA Y HORA
// ==========================================

export function formatSaleDate (value: string): string {
  return new Intl.DateTimeFormat('es-AR', {
    dateStyle: 'short',
    timeStyle: 'short',
    timeZone: 'America/Argentina/Buenos_Aires'
  }).format(new Date(value))
}

// ==========================================
// FORMATO DEL MEDIO DE PAGO
// ==========================================

export function formatPaymentMethod (method: Sale['payment_method']): string {
  if (!method) return 'Sin especificar'

  return PAYMENT_METHOD_LABELS[method] || method
}

// ==========================================
// GENERAR IDENTIFICADOR DE SOLICITUD
// ==========================================

export function createSaleRequestId (): string {
  return crypto.randomUUID()
}

// ==========================================
// BUSCAR PRODUCTO POR CÓDIGO
// ==========================================

export async function findSaleProductByBarcode (
  barcode: string
): Promise<Product | null> {
  const cleanBarcode = barcode.trim()

  if (!cleanBarcode) return null

  const product = await getProductByBarcode(cleanBarcode)

  if (!product || !product.is_active) {
    return null
  }

  return product
}

// ==========================================
// BUSCAR PRODUCTOS POR NOMBRE
// ==========================================

export async function findSaleProductsByName (
  search: string
): Promise<Product[]> {
  const cleanSearch = search.trim()

  if (!cleanSearch) return []

  const products = await searchProductsByName(cleanSearch)

  return products.filter(product => product.is_active)
}

// ==========================================
// AGREGAR PRODUCTO AL CARRITO
// ==========================================

export function addProductToCart (
  items: SaleCartItem[],
  product: Product,
  quantity = 1
): SaleCartItem[] {
  if (!product.is_active) {
    throw new Error('El producto está desactivado.')
  }

  const cleanQuantity = roundQuantity(quantity)

  if (!Number.isFinite(cleanQuantity) || cleanQuantity <= 0) {
    throw new Error('La cantidad debe ser mayor a cero.')
  }

  const existingItem = items.find(item => item.product.id === product.id)

  if (existingItem) {
    return items.map(item =>
      item.product.id === product.id
        ? {
            ...item,
            quantity: roundQuantity(item.quantity + cleanQuantity)
          }
        : item
    )
  }

  return [
    ...items,
    {
      product,
      quantity: cleanQuantity,
      unitPrice: product.sale_price,
      manualPrice: false
    }
  ]
}

// ==========================================
// MODIFICAR CANTIDAD
// ==========================================

export function updateCartQuantity (
  items: SaleCartItem[],
  productId: string,
  quantity: number
): SaleCartItem[] {
  const cleanQuantity = roundQuantity(quantity)

  if (!Number.isFinite(cleanQuantity) || cleanQuantity <= 0) {
    throw new Error('Ingresá una cantidad válida.')
  }

  return items.map(item =>
    item.product.id === productId
      ? {
          ...item,
          quantity: cleanQuantity
        }
      : item
  )
}

// ==========================================
// MODIFICAR PRECIO MANUAL
// ==========================================

export function updateCartPrice (
  items: SaleCartItem[],
  productId: string,
  price: number
): SaleCartItem[] {
  if (!Number.isFinite(price) || price < 0) {
    throw new Error('Ingresá un precio válido.')
  }

  return items.map(item => {
    if (item.product.id !== productId) {
      return item
    }

    const cleanPrice = roundMoney(price)

    return {
      ...item,
      unitPrice: cleanPrice,
      manualPrice: cleanPrice !== item.product.sale_price
    }
  })
}

// ==========================================
// RESTAURAR PRECIO ORIGINAL
// ==========================================

export function restoreCartPrice (
  items: SaleCartItem[],
  productId: string
): SaleCartItem[] {
  return items.map(item =>
    item.product.id === productId
      ? {
          ...item,
          unitPrice: item.product.sale_price,
          manualPrice: false
        }
      : item
  )
}

// ==========================================
// ELIMINAR PRODUCTO DEL CARRITO
// ==========================================

export function removeCartItem (
  items: SaleCartItem[],
  productId: string
): SaleCartItem[] {
  return items.filter(item => item.product.id !== productId)
}

// ==========================================
// CALCULAR SUBTOTAL DE UN PRODUCTO
// ==========================================

export function calculateItemSubtotal (item: SaleCartItem): number {
  if (item.unitPrice === null) return 0

  return roundMoney(item.unitPrice * item.quantity)
}

// ==========================================
// CALCULAR TOTALES
// ==========================================

export function calculateSaleTotals (
  items: SaleCartItem[],
  discountValue = 0,
  amountReceived = 0
): SaleTotals {
  const subtotal = roundMoney(
    items.reduce((total, item) => total + calculateItemSubtotal(item), 0)
  )

  const discount = Number.isFinite(discountValue)
    ? roundMoney(Math.min(subtotal, Math.max(0, discountValue)))
    : 0

  const total = roundMoney(subtotal - discount)

  const totalQuantity = roundQuantity(
    items.reduce((sum, item) => sum + item.quantity, 0)
  )

  const change = Number.isFinite(amountReceived)
    ? roundMoney(Math.max(0, amountReceived - total))
    : 0

  const missingPriceItems = items.filter(item => item.unitPrice === null).length

  return {
    subtotal,
    discount,
    total,
    totalQuantity,
    change,
    missingPriceItems
  }
}

// ==========================================
// OBTENER CONFIGURACIÓN OPERATIVA
// ==========================================

export async function getSaleOperationSettings (): Promise<SaleOperationSettings> {
  const { data, error } = await supabase.rpc('get_operation_settings')

  if (error) throw error

  if (
    !data ||
    typeof data.allow_negative_stock !== 'boolean' ||
    typeof data.allow_sales_without_cash_session !== 'boolean'
  ) {
    throw new Error('No se pudo obtener la configuración de ventas.')
  }

  return {
    allow_negative_stock: data.allow_negative_stock,
    allow_sales_without_cash_session: data.allow_sales_without_cash_session
  }
}

// ==========================================
// VALIDAR VENTA
// ==========================================

interface ValidateSaleOptions {
  canApplyDiscount: boolean
  canUseManualPrice: boolean
  allowNegativeStock: boolean
}

export function validateSale (
  items: SaleCartItem[],
  form: SaleFormData,
  options: ValidateSaleOptions
): void {
  if (items.length === 0) {
    throw new Error('Agregá al menos un producto para registrar la venta.')
  }

  const productIds = new Set<string>()

  for (const item of items) {
    const productName = item.product.name || 'Producto sin nombre'

    if (productIds.has(item.product.id)) {
      throw new Error(`El producto "${productName}" está duplicado.`)
    }

    productIds.add(item.product.id)

    if (!item.product.is_active) {
      throw new Error(`El producto "${productName}" está desactivado.`)
    }

    if (
      !Number.isFinite(item.quantity) ||
      item.quantity <= 0 ||
      roundQuantity(item.quantity) !== item.quantity
    ) {
      throw new Error(`La cantidad de "${productName}" no es válida.`)
    }

    if (item.unitPrice === null) {
      throw new Error(
        `El producto "${productName}" no tiene precio registrado.`
      )
    }

    if (
      !Number.isFinite(item.unitPrice) ||
      item.unitPrice < 0 ||
      roundMoney(item.unitPrice) !== item.unitPrice
    ) {
      throw new Error(`El precio de "${productName}" no es válido.`)
    }

    const usesManualPrice = item.unitPrice !== item.product.sale_price

    if (usesManualPrice && !options.canUseManualPrice) {
      throw new Error(
        'No tenés permiso para modificar precios durante una venta.'
      )
    }

    if (
      !options.allowNegativeStock &&
      item.product.stock !== null &&
      item.quantity > item.product.stock
    ) {
      throw new Error(`No hay suficiente stock de "${productName}".`)
    }
  }

  const discount = parseSaleNumber(form.discount)

  if (form.discount.trim() && (discount === null || discount < 0)) {
    throw new Error('El descuento ingresado no es válido.')
  }

  const discountAmount = roundMoney(discount ?? 0)

  if (discountAmount > 0 && !options.canApplyDiscount) {
    throw new Error('No tenés permiso para aplicar descuentos.')
  }

  const totals = calculateSaleTotals(items)

  if (discountAmount > totals.subtotal) {
    throw new Error('El descuento no puede superar el subtotal.')
  }

  const finalTotals = calculateSaleTotals(items, discountAmount)

  if (form.paymentMethod === 'cash' && form.amountReceived.trim()) {
    const received = parseSaleNumber(form.amountReceived)

    if (received === null || received < 0) {
      throw new Error('El importe recibido no es válido.')
    }

    if (roundMoney(received) < finalTotals.total) {
      throw new Error('El dinero recibido es menor al total de la venta.')
    }
  }

  if (
    form.customer.email.trim() &&
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.customer.email.trim())
  ) {
    throw new Error('El correo electrónico del cliente no es válido.')
  }
}

// ==========================================
// PREPARAR DATOS PARA SUPABASE
// ==========================================

export function prepareSaleData (
  items: SaleCartItem[],
  form: SaleFormData,
  requestId: string,
  options: ValidateSaleOptions
): CreateSaleData {
  validateSale(items, form, options)

  if (!requestId.trim()) {
    throw new Error('No se generó el identificador de la venta.')
  }

  const discount = parseSaleNumber(form.discount) ?? 0

  const totals = calculateSaleTotals(items, discount)

  return {
    items: items.map(item => {
      const saleItem: CreateSaleData['items'][number] = {
        product_id: item.product.id,
        quantity: roundQuantity(item.quantity)
      }

      if (
        item.unitPrice !== null &&
        item.unitPrice !== item.product.sale_price
      ) {
        saleItem.unit_price = roundMoney(item.unitPrice)
      }

      return saleItem
    }),

    discount: totals.discount,

    payments:
      form.paymentMethod && totals.total > 0
        ? [
            {
              payment_method: form.paymentMethod,
              amount: totals.total,
              payment_reference: optionalText(form.paymentReference)
            }
          ]
        : [],

    customer_name: optionalText(form.customer.name),

    customer_phone: optionalText(form.customer.phone),

    customer_email: optionalText(form.customer.email),

    notes: optionalText(form.notes),

    request_id: requestId
  }
}

// ==========================================
// REGISTRAR VENTA EN SUPABASE
// ==========================================

export async function createSale (
  sale: CreateSaleData
): Promise<CreateSaleResult> {
  const { data, error } = await supabase.rpc('create_sale', {
    p_items: sale.items,
    p_discount: sale.discount,
    p_payments: sale.payments,
    p_customer_name: sale.customer_name,
    p_customer_phone: sale.customer_phone,
    p_customer_email: sale.customer_email,
    p_notes: sale.notes,
    p_request_id: sale.request_id
  })

  if (error) throw error

  const result = Array.isArray(data) ? data[0] : data

  if (!result?.sale_id) {
    throw new Error('No se pudo confirmar el registro de la venta.')
  }

  return {
    sale_id: result.sale_id,
    sale_number: Number(result.sale_number),
    subtotal: Number(result.subtotal),
    discount: Number(result.discount),
    total: Number(result.total)
  }
}

// ==========================================
// OBTENER COMPROBANTE
// ==========================================

export async function getSaleReceipt (saleId: string): Promise<SaleReceipt> {
  const { data, error } = await supabase.rpc('get_sale_receipt', {
    p_sale_id: saleId
  })

  if (error) throw error

  if (!data) {
    throw new Error('No se encontró el comprobante solicitado.')
  }

  return data as SaleReceipt
}

// ==========================================
// OBTENER VENTAS REGISTRADAS
// ==========================================

export async function getSales (): Promise<Sale[]> {
  const sales: Sale[] = []

  let offset = 0

  while (true) {
    const { data, error } = await supabase
      .from('sales')
      .select(SALE_COLUMNS)
      .order('created_at', { ascending: false })
      .order('id', { ascending: true })
      .range(offset, offset + PAGE_SIZE - 1)

    if (error) throw error

    const page = (data ?? []) as unknown as Sale[]

    sales.push(...page)

    if (page.length < PAGE_SIZE) {
      break
    }

    offset += PAGE_SIZE
  }

  return sales
}

// ==========================================
// OBTENER UNA VENTA POR ID
// ==========================================

export async function getSaleById (saleId: string): Promise<Sale> {
  const { data, error } = await supabase
    .from('sales')
    .select(SALE_COLUMNS)
    .eq('id', saleId)
    .single()

  if (error) throw error

  return data as unknown as Sale
}

// ==========================================
// FILTRAR VENTAS
// ==========================================

const saleDateKeyFormatter = new Intl.DateTimeFormat('en-CA', {
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  timeZone: 'America/Argentina/Buenos_Aires'
})

function getSaleDateKey (value: string): string {
  const parts = saleDateKeyFormatter.formatToParts(new Date(value))

  const year = parts.find(part => part.type === 'year')?.value

  const month = parts.find(part => part.type === 'month')?.value

  const day = parts.find(part => part.type === 'day')?.value

  return `${year}-${month}-${day}`
}

export function filterSales (sales: Sale[], filters: SaleFilters): Sale[] {
  const search = normalizeText(filters.search)

  return sales.filter(sale => {
    const matchesSearch =
      !search ||
      [
        String(sale.sale_number),
        formatSaleNumber(sale.sale_number),
        sale.customer_name || '',
        sale.customer_phone || '',
        sale.customer_email || '',
        sale.seller_name || '',
        sale.payment_reference || ''
      ].some(value => normalizeText(value).includes(search))

    const matchesStatus =
      filters.status === 'all' || sale.status === filters.status

    const matchesPayment =
      filters.paymentMethod === 'all' ||
      (filters.paymentMethod === 'unknown'
        ? sale.payment_method === null
        : sale.payment_method === filters.paymentMethod)

    const saleDate = getSaleDateKey(sale.created_at)

    const matchesStartDate = !filters.startDate || saleDate >= filters.startDate

    const matchesEndDate = !filters.endDate || saleDate <= filters.endDate

    return (
      matchesSearch &&
      matchesStatus &&
      matchesPayment &&
      matchesStartDate &&
      matchesEndDate
    )
  })
}

// ==========================================
// ANULAR VENTA
// ==========================================

export async function cancelSale (
  saleId: string,
  reason: string
): Promise<void> {
  if (!reason.trim()) {
    throw new Error('Ingresá el motivo de la anulación.')
  }

  const { error } = await supabase.rpc('cancel_sale', {
    p_sale_id: saleId,
    p_reason: reason.trim()
  })

  if (error) throw error
}

// ==========================================
// ELIMINAR VENTA
// ==========================================

export async function deleteSale (
  saleId: string,
  reason: string
): Promise<void> {
  if (!reason.trim()) {
    throw new Error('Ingresá el motivo de la eliminación.')
  }

  const { error } = await supabase.rpc('delete_sale', {
    p_sale_id: saleId,
    p_confirm: true,
    p_reason: reason.trim()
  })

  if (error) throw error
}

// ==========================================
// MANEJO DE ERRORES
// ==========================================

export function getSaleError (error: unknown): string {
  if (typeof error === 'object' && error !== null) {
    const saleError = error as {
      code?: string
      message?: string
    }

    if (saleError.code === '42501') {
      return 'No tenés permiso para realizar esta operación.'
    }

    if (saleError.code === '23505') {
      return 'Ya existe un registro con estos datos.'
    }

    if (saleError.code === '23503') {
      return 'La operación está relacionada con otros registros del sistema.'
    }

    if (saleError.code === '23514') {
      return 'Los datos ingresados no cumplen las condiciones requeridas.'
    }

    if (saleError.message) {
      return saleError.message
    }
  }

  return getProductError(error)
}
