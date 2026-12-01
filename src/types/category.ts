export type { Category } from './product'

export interface CategoryFormData {
  name: string
  description: string
  color: string
  is_active: boolean
}

export type CategoryStatusFilter = 'all' | 'active' | 'inactive'

export const EMPTY_CATEGORY_FORM: CategoryFormData = {
  name: '',
  description: '',
  color: '#2563EB',
  is_active: true
}

export const CATEGORY_COLORS = [
  '#2563EB',
  '#0EA5E9',
  '#14B8A6',
  '#22C55E',
  '#84CC16',
  '#EAB308',
  '#F59E0B',
  '#F97316',
  '#EF4444',
  '#EC4899',
  '#A855F7',
  '#6366F1',
  '#A16207',
  '#64748B',
  '#334155'
] as const
