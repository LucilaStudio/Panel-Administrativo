// ==========================================
// PRODUCTOS - KIOSCO LUCILA
// ==========================================

export interface Product {
  id: string
  name: string | null
  description: string | null
  barcode: string | null
  internal_code: string | null
  brand: string | null
  category_id: string | null
  supplier_id: string | null
  sale_price: number | null
  stock: number | null
  minimum_stock: number | null

  // UNIDAD DE MEDIDA
  unit_quantity: number | null
  unit: string | null

  image_url: string | null
  is_active: boolean
  created_at: string
  updated_at: string
}

export interface ProductCost {
  product_id: string
  product_name: string | null
  cost_price: number | null
  sale_price: number | null
}

export interface Category {
  id: string
  name: string
  description: string | null
  color: string | null
  is_active: boolean
}

export interface Supplier {
  id: string
  name: string
  is_active: boolean
}

// ==========================================
// FORMULARIO DE PRODUCTOS
// ==========================================

export interface ProductFormData {
  name: string
  description: string
  barcode: string
  internal_code: string
  brand: string
  category_id: string
  supplier_id: string
  cost_price: string
  sale_price: string
  stock: string
  minimum_stock: string

  // UNIDAD DE MEDIDA
  unit_quantity: string
  unit: string

  image_url: string
  notes: string
}

export const EMPTY_PRODUCT_FORM: ProductFormData = {
  name: '',
  description: '',
  barcode: '',
  internal_code: '',
  brand: '',
  category_id: '',
  supplier_id: '',
  cost_price: '',
  sale_price: '',
  stock: '',
  minimum_stock: '',

  // UNIDAD DE MEDIDA
  unit_quantity: '',
  unit: '',

  image_url: '',
  notes: ''
}

// ==========================================
// FILTROS
// ==========================================

export type ProductStatusFilter = 'all' | 'active' | 'inactive'

export type ProductStockFilter = 'all' | 'available' | 'low' | 'out' | 'unknown'

export interface ProductFilters {
  search: string
  categoryId: string
  supplierId: string
  status: ProductStatusFilter
  stock: ProductStockFilter
}

export const EMPTY_PRODUCT_FILTERS: ProductFilters = {
  search: '',
  categoryId: '',
  supplierId: '',
  status: 'all',
  stock: 'all'
}

// ==========================================
// UNIDADES DE MEDIDA
// ==========================================

export const PRODUCT_UNITS = [
  'Unidad',
  'Paquete',
  'Caja',
  'Botella',
  'Lata',
  'Bolsa',
  'Kilogramo',
  'Gramo',
  'Litro',
  'Mililitro',
  'Docena',
  'Otro'
] as const

// ==========================================
// UNIDADES DE MEDIDA EN PLURAL
// ==========================================

export const PRODUCT_UNIT_PLURALS: Record<string, string> = {
  Unidad: 'unidades',
  Paquete: 'paquetes',
  Caja: 'cajas',
  Botella: 'botellas',
  Lata: 'latas',
  Bolsa: 'bolsas',
  Kilogramo: 'kilogramos',
  Gramo: 'gramos',
  Litro: 'litros',
  Mililitro: 'mililitros',
  Docena: 'docenas',
  Otro: 'otro'
}

// ==========================================
// FORMATEAR UNIDAD DE MEDIDA
// ==========================================

export function formatProductMeasurement (
  quantity: number | null | undefined,
  unit: string | null | undefined
): string {
  const cleanUnit = unit?.trim() || ''

  const hasQuantity =
    quantity !== null && quantity !== undefined && Number.isFinite(quantity)

  if (!hasQuantity) {
    return cleanUnit
  }

  const formattedQuantity = new Intl.NumberFormat('es-AR', {
    maximumFractionDigits: 10
  }).format(quantity)

  if (!cleanUnit) {
    return formattedQuantity
  }

  const formattedUnit =
    quantity === 1
      ? cleanUnit.toLowerCase()
      : PRODUCT_UNIT_PLURALS[cleanUnit] || cleanUnit.toLowerCase()

  return `${formattedQuantity} ${formattedUnit}`
}
