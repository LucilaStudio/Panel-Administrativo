import { supabase } from '../lib/supabase'

import type {
  Product,
  ProductCost,
  ProductFormData,
  ProductFilters,
  Category,
  Supplier
} from '../types/product'

// ==========================================
// CONFIGURACIÓN
// ==========================================

const PRODUCT_COLUMNS = [
  'id',
  'name',
  'description',
  'barcode',
  'internal_code',
  'brand',
  'category_id',
  'supplier_id',
  'sale_price',
  'stock',
  'minimum_stock',
  'unit_quantity',
  'unit',
  'image_url',
  'is_active',
  'created_at',
  'updated_at'
].join(',')

const IMAGE_BUCKET = 'product-images'

const PAGE_SIZE = 500

// ==========================================
// FUNCIONES AUXILIARES
// ==========================================

function optionalText (value: string): string | null {
  return value.trim() || null
}

function optionalNumber (value: string): number | null {
  if (!value.trim()) {
    return null
  }

  const normalized = value.trim().replace(',', '.')

  const number = Number(normalized)

  if (!Number.isFinite(number)) {
    throw new Error('Ingresá un valor numérico válido.')
  }

  return number
}

// ==========================================
// VALIDAR CANTIDAD DE MEDIDA
// ==========================================

function optionalUnitQuantity (value: string | undefined): number | null {
  const cleanValue = (value ?? '').trim()

  if (!cleanValue) {
    return null
  }

  if (!/^\d+(?:[.,]\d+)?$/.test(cleanValue)) {
    throw new Error('Ingresá una cantidad numérica válida.')
  }

  const quantity = Number(cleanValue.replace(',', '.'))

  if (!Number.isFinite(quantity) || quantity <= 0) {
    throw new Error('La cantidad de medida debe ser mayor a cero.')
  }

  return quantity
}

function normalizeText (value: string | null | undefined): string {
  return (value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
}

// ==========================================
// FORMATO DE PRECIOS
// ==========================================

export function formatPrice (price: number | null | undefined): string {
  if (price === null || price === undefined) {
    return 'Sin precio'
  }

  return new Intl.NumberFormat('es-AR', {
    style: 'currency',
    currency: 'ARS',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(price)
}

// ==========================================
// FORMATO DE STOCK
// ==========================================

export function formatStock (stock: number | null | undefined): string {
  if (stock === null || stock === undefined) {
    return 'Sin especificar'
  }

  return new Intl.NumberFormat('es-AR', {
    maximumFractionDigits: 3
  }).format(stock)
}

// ==========================================
// MENSAJES DE ERROR
// ==========================================

export function getProductError (error: unknown): string {
  if (typeof error === 'object' && error !== null) {
    const detail = error as {
      code?: string
      message?: string
    }

    if (detail.code === '23505') {
      return (
        'Ya existe un producto con ese código ' + 'de barras o código interno.'
      )
    }

    if (detail.code === '23503') {
      return (
        'El producto está relacionado con otros ' +
        'registros y no se puede eliminar.'
      )
    }

    if (detail.code === '42501') {
      return 'No tenés permisos para realizar ' + 'esta operación.'
    }

    if (detail.code === '23514') {
      return 'Revisá los valores ingresados.'
    }

    if (detail.message) {
      return detail.message
    }
  }

  return 'Ocurrió un error. Intentá nuevamente.'
}

// ==========================================
// OBTENER TODOS LOS PRODUCTOS
// ==========================================

export async function getProducts (): Promise<Product[]> {
  const products: Product[] = []

  let offset = 0

  while (true) {
    const { data, error } = await supabase
      .from('products')
      .select(PRODUCT_COLUMNS)
      .order('created_at', {
        ascending: false
      })
      .order('id', {
        ascending: true
      })
      .range(offset, offset + PAGE_SIZE - 1)

    if (error) throw error

    const page = (data ?? []) as unknown as Product[]

    products.push(...page)

    if (page.length < PAGE_SIZE) {
      break
    }

    offset += PAGE_SIZE
  }

  return products
}

// ==========================================
// OBTENER UN PRODUCTO
// ==========================================

export async function getProductById (id: string): Promise<Product> {
  const { data, error } = await supabase
    .from('products')
    .select(PRODUCT_COLUMNS)
    .eq('id', id)
    .single()

  if (error) throw error

  return data as unknown as Product
}

// ==========================================
// BUSCAR POR CÓDIGO DE BARRAS
// ==========================================

export async function getProductByBarcode (
  barcode: string
): Promise<Product | null> {
  const code = barcode.trim()

  if (!code) return null

  const { data, error } = await supabase
    .from('products')
    .select(PRODUCT_COLUMNS)
    .eq('barcode', code)
    .eq('is_active', true)
    .maybeSingle()

  if (error) throw error

  return data as unknown as Product | null
}

// ==========================================
// BUSCAR PRODUCTOS POR NOMBRE
// ==========================================

export async function searchProductsByName (search: string): Promise<Product[]> {
  const query = normalizeText(search)

  if (!query) return []

  const products = await getProducts()

  return products
    .filter(product => {
      if (!product.is_active) {
        return false
      }

      return [
        product.name,
        product.description,
        product.brand,
        product.barcode,
        product.internal_code
      ].some(value => normalizeText(value).includes(query))
    })
    .slice(0, 50)
}

// ==========================================
// FILTRAR PRODUCTOS
// ==========================================

export function filterProducts (
  products: Product[],
  filters: ProductFilters
): Product[] {
  const search = normalizeText(filters.search)

  return products.filter(product => {
    if (search) {
      const matches = [
        product.name,
        product.description,
        product.barcode,
        product.internal_code,
        product.brand
      ].some(value => normalizeText(value).includes(search))

      if (!matches) return false
    }

    if (filters.categoryId && product.category_id !== filters.categoryId) {
      return false
    }

    if (filters.supplierId && product.supplier_id !== filters.supplierId) {
      return false
    }

    if (filters.status === 'active' && !product.is_active) {
      return false
    }

    if (filters.status === 'inactive' && product.is_active) {
      return false
    }

    const stock = product.stock
    const minimum = product.minimum_stock

    switch (filters.stock) {
      case 'available':
        return stock !== null && stock > 0

      case 'low':
        return (
          stock !== null && stock > 0 && minimum !== null && stock <= minimum
        )

      case 'out':
        return stock !== null && stock <= 0

      case 'unknown':
        return stock === null

      default:
        return true
    }
  })
}

// ==========================================
// OBTENER COSTOS
// ==========================================

export async function getProductCosts (): Promise<ProductCost[]> {
  const { data, error } = await supabase.rpc('get_product_costs')

  if (error) throw error

  return (data ?? []) as ProductCost[]
}

// ==========================================
// OBTENER CATEGORÍAS
// ==========================================

export async function getProductCategories (): Promise<Category[]> {
  const { data, error } = await supabase
    .from('categories')
    .select('id,name,description,color,is_active')
    .order('name', {
      ascending: true
    })

  if (error) throw error

  return (data ?? []) as Category[]
}

// ==========================================
// OBTENER PROVEEDORES
// ==========================================

export async function getProductSuppliers (): Promise<Supplier[]> {
  const { data, error } = await supabase
    .from('suppliers')
    .select('id,name,is_active')
    .order('name', {
      ascending: true
    })

  if (error) throw error

  return (data ?? []) as Supplier[]
}

// ==========================================
// CREAR PRODUCTO
// ==========================================

export async function createProduct (form: ProductFormData): Promise<string> {
  const { data, error } = await supabase.rpc('create_product_v2', {
    p_name: optionalText(form.name),

    p_description: optionalText(form.description),

    p_barcode: optionalText(form.barcode),

    p_internal_code: optionalText(form.internal_code),

    p_brand: optionalText(form.brand),

    p_category_id: optionalText(form.category_id),

    p_supplier_id: optionalText(form.supplier_id),

    p_cost_price: optionalNumber(form.cost_price),

    p_sale_price: optionalNumber(form.sale_price),

    p_stock: optionalNumber(form.stock),

    p_minimum_stock: optionalNumber(form.minimum_stock),

    p_unit_quantity: optionalUnitQuantity(form.unit_quantity),

    p_unit: optionalText(form.unit),

    p_image_url: optionalText(form.image_url),

    p_notes: optionalText(form.notes)
  })

  if (error) throw error

  return data as string
}

// ==========================================
// EDITAR INFORMACIÓN GENERAL
// ==========================================

export async function updateProduct (
  id: string,
  form: ProductFormData
): Promise<string> {
  const { data, error } = await supabase.rpc('update_product_v2', {
    p_id: id,

    p_name: optionalText(form.name),

    p_description: optionalText(form.description),

    p_barcode: optionalText(form.barcode),

    p_internal_code: optionalText(form.internal_code),

    p_brand: optionalText(form.brand),

    p_category_id: optionalText(form.category_id),

    p_supplier_id: optionalText(form.supplier_id),

    p_minimum_stock: optionalNumber(form.minimum_stock),

    p_unit_quantity: optionalUnitQuantity(form.unit_quantity),

    p_unit: optionalText(form.unit),

    p_image_url: optionalText(form.image_url)
  })

  if (error) throw error

  return data as string
}

// ==========================================
// ACTUALIZAR PRECIO
// ==========================================

export async function updateProductPrice (
  productId: string,
  priceType: 'cost' | 'sale',
  price: string,
  reason?: string
): Promise<boolean> {
  const { data, error } = await supabase.rpc('update_product_price', {
    p_product_id: productId,
    p_price_type: priceType,
    p_new_price: optionalNumber(price),
    p_reason: optionalText(reason ?? '')
  })

  if (error) throw error

  return Boolean(data)
}

// ==========================================
// ACTUALIZAR STOCK
// ==========================================

export async function updateProductStock (
  productId: string,
  stock: string,
  reason?: string
): Promise<void> {
  const value = optionalNumber(stock)

  if (value === null) {
    throw new Error('Ingresá una cantidad de stock.')
  }

  const { error } = await supabase.rpc('set_product_stock', {
    p_product_id: productId,
    p_new_stock: value,
    p_reason: optionalText(reason ?? '')
  })

  if (error) throw error
}

// ==========================================
// ACTIVAR O DESACTIVAR PRODUCTO
// ==========================================

export async function setProductStatus (
  productId: string,
  isActive: boolean
): Promise<void> {
  const { error } = await supabase.rpc('set_product_status', {
    p_id: productId,
    p_is_active: isActive
  })

  if (error) throw error
}

// ==========================================
// ELIMINAR PRODUCTO
// ==========================================

export async function deleteProduct (productId: string): Promise<void> {
  const { error } = await supabase.rpc('delete_product', {
    p_id: productId
  })

  if (error) throw error
}

// ==========================================
// VALIDAR IMAGEN
// ==========================================

export function validateProductImage (file: File): void {
  const allowedTypes = ['image/jpeg', 'image/png', 'image/webp']

  if (!allowedTypes.includes(file.type)) {
    throw new Error('Seleccioná una imagen JPG, PNG o WEBP.')
  }

  const maxSize = 5 * 1024 * 1024

  if (file.size > maxSize) {
    throw new Error('La imagen no puede superar los 5 MB.')
  }

  if (file.size === 0) {
    throw new Error('La imagen seleccionada está vacía.')
  }
}

// ==========================================
// SUBIR IMAGEN
// ==========================================

export async function uploadProductImage (
  productId: string,
  file: File
): Promise<string> {
  validateProductImage(file)

  const extensions: Record<string, string> = {
    'image/jpeg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp'
  }

  const extension = extensions[file.type]

  const fileName = `${crypto.randomUUID()}.${extension}`

  const path = `${productId}/${fileName}`

  const { error } = await supabase.storage
    .from(IMAGE_BUCKET)
    .upload(path, file, {
      contentType: file.type,
      cacheControl: '3600',
      upsert: false
    })

  if (error) throw error

  return path
}

// ==========================================
// OBTENER URL TEMPORAL DE IMAGEN
// ==========================================

export async function getProductImageUrl (
  path: string | null
): Promise<string | null> {
  if (!path) return null

  const { data, error } = await supabase.storage
    .from(IMAGE_BUCKET)
    .createSignedUrl(path, 3600)

  if (error) throw error

  return data.signedUrl
}

// ==========================================
// ELIMINAR IMAGEN
// ==========================================

export async function deleteProductImage (path: string): Promise<void> {
  const { error } = await supabase.storage.from(IMAGE_BUCKET).remove([path])

  if (error) throw error
}
