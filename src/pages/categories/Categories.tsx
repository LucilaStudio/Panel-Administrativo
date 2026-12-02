import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import type { FormEvent } from 'react'

import { Link } from 'react-router-dom'

import {
  Tags,
  Tag,
  Plus,
  Search,
  ChevronRight,
  Pencil,
  Trash2,
  Power,
  RefreshCw,
  LoaderCircle,
  AlertCircle,
  CheckCircle2,
  Save,
  X,
  Check,
  Palette
} from 'lucide-react'

import { useAuth } from '../../hooks/useAuth'

import { EMPTY_CATEGORY_FORM, CATEGORY_COLORS } from '../../types/category'

import type {
  Category,
  CategoryFormData,
  CategoryStatusFilter
} from '../../types/category'

import {
  getCategories,
  createCategory,
  updateCategory,
  deleteCategory,
  setCategoryStatus,
  filterCategories,
  categoryToForm,
  getCategoryError
} from '../../services/categories.service'

import '../../styles/categories.css'
function canAutoFocus (): boolean {
  return (
    window.matchMedia('(hover: hover) and (pointer: fine)').matches &&
    navigator.maxTouchPoints === 0
  )
}

// ==========================================
// CATEGORÍAS
// ==========================================

export default function Categories () {
  const { hasPermission } = useAuth()

  const canCreate = hasPermission('categories.create')

  const canEdit = hasPermission('categories.edit')

  const canDelete = hasPermission('categories.delete')

  // ========================================
  // ESTADOS
  // ========================================

  const [categories, setCategories] = useState<Category[]>([])

  const [search, setSearch] = useState('')

  const [statusFilter, setStatusFilter] = useState<CategoryStatusFilter>('all')

  const [form, setForm] = useState<CategoryFormData>({
    ...EMPTY_CATEGORY_FORM
  })

  const [formOpen, setFormOpen] = useState(false)

  const [editingId, setEditingId] = useState<string | null>(null)

  const [loading, setLoading] = useState(true)

  const [submitting, setSubmitting] = useState(false)

  const [busyId, setBusyId] = useState<string | null>(null)

  const [error, setError] = useState('')

  const [formError, setFormError] = useState('')

  const [success, setSuccess] = useState('')

  const submittingRef = useRef(false)

  const nameInputRef = useRef<HTMLInputElement>(null)

  // ========================================
  // CARGAR CATEGORÍAS
  // ========================================

  const loadCategories = useCallback(async () => {
    setLoading(true)
    setError('')

    try {
      const data = await getCategories()

      setCategories(data)
    } catch (loadError) {
      setError(getCategoryError(loadError))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    const task = window.setTimeout(() => {
      void loadCategories()
    }, 0)

    return () => {
      window.clearTimeout(task)
    }
  }, [loadCategories])

  // ========================================
  // ENFOCAR FORMULARIO
  // ========================================

  useEffect(() => {
    if (formOpen && canAutoFocus()) {
      nameInputRef.current?.focus()
    }
  }, [formOpen, editingId])
  // ========================================
  // FILTROS
  // ========================================

  const filteredCategories = useMemo(
    () => filterCategories(categories, search, statusFilter),
    [categories, search, statusFilter]
  )

  const activeCategories = useMemo(
    () => categories.filter(category => category.is_active).length,
    [categories]
  )

  const inactiveCategories = categories.length - activeCategories

  // ========================================
  // ABRIR FORMULARIO DE CREACIÓN
  // ========================================

  const handleNewCategory = () => {
    if (!canCreate || submitting || busyId) return

    setEditingId(null)

    setForm({
      ...EMPTY_CATEGORY_FORM
    })

    setFormError('')
    setError('')
    setSuccess('')
    setFormOpen(true)
  }

  // ========================================
  // ABRIR FORMULARIO DE EDICIÓN
  // ========================================

  const handleEdit = (category: Category) => {
    if (!canEdit || submitting || busyId) return

    setEditingId(category.id)

    setForm(categoryToForm(category))

    setFormError('')
    setError('')
    setSuccess('')
    setFormOpen(true)

    window.scrollTo({
      top: 0,
      behavior: 'smooth'
    })
  }

  // ========================================
  // CERRAR FORMULARIO
  // ========================================

  const closeForm = () => {
    setFormOpen(false)
    setEditingId(null)
    setFormError('')

    setForm({
      ...EMPTY_CATEGORY_FORM
    })
  }

  const handleCancel = () => {
    if (submitting) return

    closeForm()
  }

  // ========================================
  // MODIFICAR FORMULARIO
  // ========================================

  const handleChange = <K extends keyof CategoryFormData>(
    field: K,
    value: CategoryFormData[K]
  ) => {
    setForm(previous => ({
      ...previous,
      [field]: value
    }))
  }

  // ========================================
  // GUARDAR CATEGORÍA
  // ========================================

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    if (submittingRef.current || busyId) return

    if (editingId && !canEdit) return

    if (!editingId && !canCreate) return

    setFormError('')
    setError('')
    setSuccess('')

    if (!form.name.trim()) {
      setFormError('Ingresá un nombre para la categoría.')

      if (canAutoFocus()) {
        nameInputRef.current?.focus()
      }

      return
    }

    submittingRef.current = true

    setSubmitting(true)

    try {
      if (editingId) {
        await updateCategory(editingId, form)

        setSuccess('Categoría actualizada correctamente.')
      } else {
        await createCategory(form)

        setSuccess('Categoría creada correctamente.')
      }

      closeForm()

      await loadCategories()
    } catch (submitError) {
      setFormError(getCategoryError(submitError))
    } finally {
      submittingRef.current = false
      setSubmitting(false)
    }
  }

  // ========================================
  // ACTIVAR O DESACTIVAR CATEGORÍA
  // ========================================

  const handleStatus = async (category: Category) => {
    if (!canEdit || busyId || submitting) return

    const newStatus = !category.is_active

    const message = newStatus
      ? `¿Querés activar "${category.name}"?`
      : `¿Querés desactivar "${category.name}"?\n\nLos productos asociados se conservarán.`

    if (!window.confirm(message)) return

    setBusyId(category.id)
    setError('')
    setSuccess('')

    try {
      await setCategoryStatus(category, newStatus)

      setCategories(previous =>
        previous.map(item =>
          item.id === category.id
            ? {
                ...item,
                is_active: newStatus
              }
            : item
        )
      )

      setSuccess(
        newStatus
          ? 'Categoría activada correctamente.'
          : 'Categoría desactivada correctamente.'
      )
    } catch (statusError) {
      setError(getCategoryError(statusError))
    } finally {
      setBusyId(null)
    }
  }

  // ========================================
  // ELIMINAR CATEGORÍA
  // ========================================

  const handleDelete = async (category: Category) => {
    if (!canDelete || busyId || submitting) return

    const confirmed = window.confirm(
      `¿Eliminar definitivamente "${category.name}"?\n\nLos productos asociados no se eliminarán, pero quedarán sin categoría.`
    )

    if (!confirmed) return

    setBusyId(category.id)
    setError('')
    setSuccess('')

    try {
      await deleteCategory(category.id)

      setCategories(previous =>
        previous.filter(item => item.id !== category.id)
      )

      setSuccess('Categoría eliminada correctamente.')
    } catch (deleteError) {
      setError(getCategoryError(deleteError))
    } finally {
      setBusyId(null)
    }
  }

  // ========================================
  // LIMPIAR FILTROS
  // ========================================

  const clearFilters = () => {
    setSearch('')
    setStatusFilter('all')
  }

  // ========================================
  // INTERFAZ
  // ========================================

  return (
    <section className='categories-page'>
      {/* RUTA DE NAVEGACIÓN */}

      <nav className='page-breadcrumb' aria-label='Ruta de navegación'>
        <Link to='/'>Inicio</Link>

        <ChevronRight size={15} />

        <span aria-current='page'>Categorías</span>
      </nav>

      {/* ENCABEZADO */}

      <div className='categories-page-toolbar'>
        <div className='categories-page-heading'>
          <div className='categories-heading-icon'>
            <Tags size={28} />
          </div>

          <div className='page-heading'>
            <h1>Categorías</h1>

            <p>Organizá y clasificá los productos del kiosco.</p>
          </div>
        </div>

        {canCreate && !formOpen && (
          <button
            type='button'
            className='btn btn-primary'
            disabled={submitting || Boolean(busyId)}
            onClick={handleNewCategory}
          >
            <Plus size={20} />
            Nueva categoría
          </button>
        )}
      </div>

      {/* MENSAJES */}

      {error && (
        <div className='alert alert-danger' role='alert'>
          <AlertCircle size={20} />

          <span>{error}</span>
        </div>
      )}

      {success && (
        <div className='alert alert-success' role='status'>
          <CheckCircle2 size={20} />

          <span>{success}</span>
        </div>
      )}

      {/* RESUMEN */}

      <div className='categories-summary'>
        <div className='card category-summary-card'>
          <div className='category-summary-icon category-summary-blue'>
            <Tags size={23} />
          </div>

          <div>
            <span>Total de categorías</span>

            <strong>{categories.length}</strong>
          </div>
        </div>

        <div className='card category-summary-card'>
          <div className='category-summary-icon category-summary-green'>
            <CheckCircle2 size={23} />
          </div>

          <div>
            <span>Activas</span>

            <strong>{activeCategories}</strong>
          </div>
        </div>

        <div className='card category-summary-card'>
          <div className='category-summary-icon category-summary-gray'>
            <Power size={23} />
          </div>

          <div>
            <span>Inactivas</span>

            <strong>{inactiveCategories}</strong>
          </div>
        </div>
      </div>

      {/* FORMULARIO */}

      {formOpen && (
        <section className='card category-form-card'>
          <div className='category-form-heading'>
            <div className='category-form-heading-info'>
              <div className='categories-heading-icon'>
                {editingId ? <Pencil size={23} /> : <Plus size={23} />}
              </div>

              <div>
                <h2>{editingId ? 'Editar categoría' : 'Nueva categoría'}</h2>

                <p>Completá la información de la categoría.</p>
              </div>
            </div>

            <button
              type='button'
              className='btn btn-secondary btn-icon'
              aria-label='Cerrar formulario'
              disabled={submitting}
              onClick={handleCancel}
            >
              <X size={20} />
            </button>
          </div>

          {formError && (
            <div className='alert alert-danger' role='alert'>
              <AlertCircle size={20} />

              <span>{formError}</span>
            </div>
          )}

          <form className='category-form' onSubmit={handleSubmit}>
            <fieldset className='category-form-fieldset' disabled={submitting}>
              {/* NOMBRE */}

              <div className='form-group'>
                <label htmlFor='category-name'>Nombre de la categoría *</label>

                <input
                  ref={nameInputRef}
                  id='category-name'
                  type='text'
                  placeholder='Ej. Bebidas'
                  value={form.name}
                  required
                  onChange={event => handleChange('name', event.target.value)}
                />
              </div>

              {/* DESCRIPCIÓN */}

              <div className='form-group'>
                <label htmlFor='category-description'>Descripción</label>

                <textarea
                  id='category-description'
                  rows={3}
                  placeholder='Descripción opcional...'
                  value={form.description}
                  onChange={event =>
                    handleChange('description', event.target.value)
                  }
                />
              </div>

              {/* COLORES */}

              <div className='form-group'>
                <label>Color de identificación</label>

                <div
                  className='category-colors'
                  role='group'
                  aria-label='Colores de categoría'
                >
                  {CATEGORY_COLORS.map(color => (
                    <button
                      key={color}
                      type='button'
                      className={`category-color-option ${
                        form.color.toUpperCase() === color
                          ? 'category-color-selected'
                          : ''
                      }`}
                      style={{
                        backgroundColor: color
                      }}
                      title={color}
                      aria-label={`Seleccionar color ${color}`}
                      aria-pressed={form.color.toUpperCase() === color}
                      onClick={() => handleChange('color', color)}
                    >
                      {form.color.toUpperCase() === color && (
                        <Check size={19} />
                      )}
                    </button>
                  ))}
                </div>

                {/* COLOR PERSONALIZADO */}

                <div className='category-custom-color'>
                  <Palette size={19} />

                  <label htmlFor='category-custom-color'>
                    Color personalizado
                  </label>

                  <input
                    id='category-custom-color'
                    type='color'
                    value={
                      /^#[0-9A-Fa-f]{6}$/.test(form.color)
                        ? form.color
                        : '#2563EB'
                    }
                    onChange={event =>
                      handleChange('color', event.target.value.toUpperCase())
                    }
                  />

                  <span>{form.color || 'Sin color'}</span>

                  {form.color && (
                    <button
                      type='button'
                      className='btn btn-secondary'
                      onClick={() => handleChange('color', '')}
                    >
                      Quitar color
                    </button>
                  )}
                </div>
              </div>

              {/* VISTA PREVIA */}

              <div className='category-preview'>
                <span>Vista previa</span>

                <div className='category-preview-content'>
                  <div
                    className='category-item-icon'
                    style={{
                      color: form.color || '#64748B',
                      backgroundColor: `${form.color || '#64748B'}20`
                    }}
                  >
                    <Tag size={22} />
                  </div>

                  <div>
                    <strong>{form.name.trim() || 'Nombre de categoría'}</strong>

                    <p>
                      {form.description.trim() || 'Descripción de la categoría'}
                    </p>
                  </div>
                </div>
              </div>

              {/* ESTADO */}

              {editingId && (
                <div className='form-group'>
                  <label className='category-status-checkbox'>
                    <input
                      type='checkbox'
                      checked={form.is_active}
                      onChange={event =>
                        handleChange('is_active', event.target.checked)
                      }
                    />

                    <span>Categoría activa</span>
                  </label>

                  <span className='form-help'>
                    Las categorías inactivas no estarán disponibles para nuevas
                    asignaciones de productos.
                  </span>
                </div>
              )}
            </fieldset>

            {/* BOTONES */}

            <div className='category-form-actions'>
              <button
                type='button'
                className='btn btn-secondary'
                disabled={submitting}
                onClick={handleCancel}
              >
                <X size={18} />
                Cancelar
              </button>

              <button
                type='submit'
                className='btn btn-primary'
                disabled={submitting}
              >
                {submitting ? (
                  <>
                    <LoaderCircle size={19} className='auth-spinner' />
                    Guardando...
                  </>
                ) : (
                  <>
                    <Save size={19} />

                    {editingId ? 'Guardar cambios' : 'Crear categoría'}
                  </>
                )}
              </button>
            </div>
          </form>
        </section>
      )}

      {/* LISTADO DE CATEGORÍAS */}

      <section className='card categories-list-card'>
        {/* BUSCADOR Y FILTROS */}

        <div className='categories-list-toolbar'>
          <div className='categories-search'>
            <Search size={20} />

            <input
              type='search'
              aria-label='Buscar categorías'
              placeholder='Buscar categoría...'
              value={search}
              onChange={event => setSearch(event.target.value)}
            />
          </div>

          <select
            className='categories-status-filter'
            aria-label='Filtrar por estado'
            value={statusFilter}
            onChange={event =>
              setStatusFilter(event.target.value as CategoryStatusFilter)
            }
          >
            <option value='all'>Todos los estados</option>

            <option value='active'>Activas</option>

            <option value='inactive'>Inactivas</option>
          </select>

          <button
            type='button'
            className='btn btn-secondary btn-icon'
            title='Actualizar categorías'
            aria-label='Actualizar categorías'
            disabled={loading || submitting || Boolean(busyId) || formOpen}
            onClick={() => void loadCategories()}
          >
            <RefreshCw size={19} className={loading ? 'auth-spinner' : ''} />
          </button>
        </div>

        {/* ESTADO DE CARGA */}

        {loading ? (
          <div className='categories-loading'>
            <LoaderCircle size={30} className='auth-spinner' />

            <p>Cargando categorías...</p>
          </div>
        ) : error && categories.length === 0 ? (
          /* ERROR DE CARGA */

          <div className='categories-empty'>
            <AlertCircle size={42} />

            <h2>No se pudieron cargar las categorías</h2>

            <p>Volvé a intentar cargar la información.</p>

            <button
              type='button'
              className='btn btn-secondary'
              onClick={() => void loadCategories()}
            >
              <RefreshCw size={18} />
              Reintentar
            </button>
          </div>
        ) : filteredCategories.length === 0 ? (
          /* SIN CATEGORÍAS */

          <div className='categories-empty'>
            <Tags size={46} />

            <h2>
              {categories.length === 0
                ? 'Todavía no hay categorías'
                : 'No se encontraron categorías'}
            </h2>

            <p>
              {categories.length === 0
                ? 'Creá tu primera categoría para organizar los productos.'
                : 'Probá con otra búsqueda o modificá los filtros.'}
            </p>

            {categories.length === 0 && canCreate && !formOpen && (
              <button
                type='button'
                className='btn btn-primary'
                onClick={handleNewCategory}
              >
                <Plus size={18} />
                Nueva categoría
              </button>
            )}

            {categories.length > 0 && (
              <button
                type='button'
                className='btn btn-secondary'
                onClick={clearFilters}
              >
                <X size={18} />
                Limpiar filtros
              </button>
            )}
          </div>
        ) : (
          /* TABLA */

          <>
            <div className='categories-table-wrapper'>
              <table className='categories-table'>
                <thead>
                  <tr>
                    <th>Categoría</th>

                    <th>Descripción</th>

                    <th>Estado</th>

                    <th>Acciones</th>
                  </tr>
                </thead>

                <tbody>
                  {filteredCategories.map(category => (
                    <tr key={category.id}>
                      {/* NOMBRE Y COLOR */}

                      <td>
                        <div className='category-item-info'>
                          <div
                            className='category-item-icon'
                            style={{
                              color: category.color || '#64748B',

                              backgroundColor: `${
                                category.color || '#64748B'
                              }20`
                            }}
                          >
                            <Tag size={21} />
                          </div>

                          <strong>{category.name}</strong>
                        </div>
                      </td>

                      {/* DESCRIPCIÓN */}

                      <td>
                        <span className='category-description'>
                          {category.description || 'Sin descripción'}
                        </span>
                      </td>

                      {/* ESTADO */}

                      <td>
                        <span
                          className={
                            category.is_active
                              ? 'badge badge-success'
                              : 'badge badge-neutral'
                          }
                        >
                          {category.is_active ? 'Activa' : 'Inactiva'}
                        </span>
                      </td>

                      {/* ACCIONES */}

                      <td>
                        <div className='category-table-actions'>
                          {canEdit && (
                            <button
                              type='button'
                              className='btn btn-secondary btn-icon'
                              title='Editar categoría'
                              aria-label={`Editar ${category.name}`}
                              disabled={
                                submitting || Boolean(busyId) || formOpen
                              }
                              onClick={() => handleEdit(category)}
                            >
                              <Pencil size={17} />
                            </button>
                          )}

                          {canEdit && (
                            <button
                              type='button'
                              className='btn btn-secondary btn-icon'
                              title={
                                category.is_active
                                  ? 'Desactivar categoría'
                                  : 'Activar categoría'
                              }
                              aria-label={`${
                                category.is_active ? 'Desactivar' : 'Activar'
                              } ${category.name}`}
                              disabled={
                                submitting || Boolean(busyId) || formOpen
                              }
                              onClick={() => void handleStatus(category)}
                            >
                              <Power size={17} />
                            </button>
                          )}

                          {canDelete && (
                            <button
                              type='button'
                              className='btn btn-danger btn-icon'
                              title='Eliminar categoría'
                              aria-label={`Eliminar ${category.name}`}
                              disabled={
                                submitting || Boolean(busyId) || formOpen
                              }
                              onClick={() => void handleDelete(category)}
                            >
                              <Trash2 size={17} />
                            </button>
                          )}

                          {!canEdit && !canDelete && '—'}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* PIE DEL LISTADO */}

            <div className='categories-list-footer'>
              <span>
                Mostrando {filteredCategories.length} de {categories.length}{' '}
                categorías
              </span>

              {(search || statusFilter !== 'all') && (
                <button
                  type='button'
                  className='btn btn-secondary'
                  onClick={clearFilters}
                >
                  <X size={17} />
                  Limpiar filtros
                </button>
              )}
            </div>
          </>
        )}
      </section>
    </section>
  )
}
