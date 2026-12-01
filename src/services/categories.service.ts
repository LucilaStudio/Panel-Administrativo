import { supabase } from '../lib/supabase'

import type {
  Category,
  CategoryFormData,
  CategoryStatusFilter
} from '../types/category'

// ==========================================
// COLUMNAS
// ==========================================

const CATEGORY_COLUMNS = [
  'id',
  'name',
  'description',
  'color',
  'is_active'
].join(',')

// ==========================================
// NORMALIZAR TEXTO
// ==========================================

function normalizeText (value: string) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
}

function optionalText (value: string) {
  return value.trim() || null
}

// ==========================================
// VALIDAR CATEGORÍA
// ==========================================

function validateCategory (form: CategoryFormData) {
  if (!form.name.trim()) {
    throw new Error('Ingresá un nombre para la categoría.')
  }

  if (form.color.trim() && !/^#[0-9A-Fa-f]{6}$/.test(form.color.trim())) {
    throw new Error('Seleccioná un color válido.')
  }
}

// ==========================================
// OBTENER CATEGORÍAS
// ==========================================

export async function getCategories (): Promise<Category[]> {
  const categories: Category[] = []

  const pageSize = 500

  let from = 0

  while (true) {
    const { data, error } = await supabase
      .from('categories')
      .select(CATEGORY_COLUMNS)
      .order('name', { ascending: true })
      .order('id', { ascending: true })
      .range(from, from + pageSize - 1)

    if (error) {
      throw error
    }

    const rows = (data ?? []) as unknown as Category[]

    categories.push(...rows)

    if (rows.length < pageSize) {
      break
    }

    from += pageSize
  }

  return categories
}

// ==========================================
// OBTENER UNA CATEGORÍA
// ==========================================

export async function getCategoryById (categoryId: string): Promise<Category> {
  const { data, error } = await supabase
    .from('categories')
    .select(CATEGORY_COLUMNS)
    .eq('id', categoryId)
    .single()

  if (error) {
    throw error
  }

  return data as unknown as Category
}

// ==========================================
// CREAR CATEGORÍA
// ==========================================

export async function createCategory (form: CategoryFormData): Promise<string> {
  validateCategory(form)

  const { data, error } = await supabase.rpc('create_category', {
    p_name: form.name.trim(),

    p_description: optionalText(form.description),

    p_color: optionalText(form.color)
  })

  if (error) {
    throw error
  }

  return data as string
}

// ==========================================
// ACTUALIZAR CATEGORÍA
// ==========================================

export async function updateCategory (
  categoryId: string,
  form: CategoryFormData
): Promise<void> {
  validateCategory(form)

  const { error } = await supabase.rpc('update_category', {
    p_id: categoryId,

    p_name: form.name.trim(),

    p_description: optionalText(form.description),

    p_color: optionalText(form.color),

    p_is_active: form.is_active
  })

  if (error) {
    throw error
  }
}

// ==========================================
// ACTIVAR O DESACTIVAR CATEGORÍA
// ==========================================

export async function setCategoryStatus (
  category: Category,
  isActive: boolean
): Promise<void> {
  await updateCategory(category.id, {
    name: category.name,

    description: category.description ?? '',

    color: category.color ?? '',

    is_active: isActive
  })
}

// ==========================================
// ELIMINAR CATEGORÍA
// ==========================================

export async function deleteCategory (categoryId: string): Promise<void> {
  const { error } = await supabase.rpc('delete_category', {
    p_id: categoryId
  })

  if (error) {
    throw error
  }
}

// ==========================================
// FILTRAR CATEGORÍAS
// ==========================================

export function filterCategories (
  categories: Category[],
  search: string,
  status: CategoryStatusFilter = 'all'
): Category[] {
  const normalizedSearch = normalizeText(search)

  return categories.filter(category => {
    const matchesSearch =
      !normalizedSearch ||
      normalizeText(category.name).includes(normalizedSearch) ||
      normalizeText(category.description ?? '').includes(normalizedSearch)

    const matchesStatus =
      status === 'all' ||
      (status === 'active' && category.is_active) ||
      (status === 'inactive' && !category.is_active)

    return matchesSearch && matchesStatus
  })
}

// ==========================================
// PREPARAR FORMULARIO DE EDICIÓN
// ==========================================

export function categoryToForm (category: Category): CategoryFormData {
  return {
    name: category.name,

    description: category.description ?? '',

    color: category.color ?? '',

    is_active: category.is_active
  }
}

// ==========================================
// MENSAJES DE ERROR
// ==========================================

export function getCategoryError (error: unknown): string {
  if (error && typeof error === 'object') {
    const categoryError = error as {
      code?: string
      message?: string
    }

    switch (categoryError.code) {
      case '23505':
        return 'Ya existe una categoría con ese nombre.'

      case '23503':
        return 'No se puede completar la operación porque existen registros relacionados.'

      case '42501':
        return 'No tenés permisos para realizar esta operación.'

      case '23514':
        return 'Los datos ingresados no son válidos.'

      default:
        if (categoryError.message) {
          return categoryError.message
        }
    }
  }

  if (typeof error === 'string') {
    return error
  }

  return 'Ocurrió un error al realizar la operación. Volvé a intentarlo.'
}
