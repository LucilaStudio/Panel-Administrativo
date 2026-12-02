import { useCallback, useEffect, useMemo, useState } from 'react'

import { Link } from 'react-router-dom'

import {
  Package,
  PackagePlus,
  Search,
  ChevronRight,
  ChevronLeft,
  RefreshCw,
  Pencil,
  Trash2,
  LoaderCircle,
  AlertCircle,
  Filter,
  X,
  CheckCircle2
} from 'lucide-react'

import { useAuth } from '../../hooks/useAuth'

import {
  EMPTY_PRODUCT_FILTERS,
  formatProductMeasurement
} from '../../types/product'

import type { Product, ProductFilters, Category } from '../../types/product'

import {
  getProducts,
  getProductCategories,
  filterProducts,
  formatPrice,
  deleteProduct,
  getProductError
} from '../../services/products.service'

import '../../styles/products.css'

const ITEMS_PER_PAGE = 20

// ==========================================
// LISTADO DE PRODUCTOS
// ==========================================

export default function Products () {
  const { hasPermission } = useAuth()

  const canCreate = hasPermission('products.create')
  const canEdit = hasPermission('products.edit')
  const canDelete = hasPermission('products.delete')

  // ========================================
  // ESTADOS
  // ========================================

  const [products, setProducts] = useState<Product[]>([])

  const [categories, setCategories] = useState<Category[]>([])

  const [filters, setFilters] = useState<ProductFilters>({
    ...EMPTY_PRODUCT_FILTERS,
    supplierId: '',
    status: 'all',
    stock: 'all'
  })

  const [page, setPage] = useState(1)

  const [loading, setLoading] = useState(true)

  const [showFilters, setShowFilters] = useState(false)

  const [error, setError] = useState('')

  const [success, setSuccess] = useState('')

  const [busyId, setBusyId] = useState<string | null>(null)

  // ========================================
  // CARGAR INFORMACIÓN
  // ========================================

  const loadData = useCallback(async () => {
    setLoading(true)
    setError('')

    try {
      const results = await Promise.allSettled([
        getProducts(),
        getProductCategories()
      ])

      const productResult = results[0]
      const categoryResult = results[1]

      if (productResult.status === 'rejected') {
        throw productResult.reason
      }

      setProducts(productResult.value)

      if (categoryResult.status === 'fulfilled') {
        setCategories(categoryResult.value)
      }
    } catch (loadError) {
      setError(getProductError(loadError))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    const task = window.setTimeout(() => {
      void loadData()
    }, 0)

    return () => {
      window.clearTimeout(task)
    }
  }, [loadData])

  // ========================================
  // FILTROS Y PAGINACIÓN
  // ========================================

  const filteredProducts = useMemo(
    () => filterProducts(products, filters),
    [products, filters]
  )

  const totalPages = Math.max(
    1,
    Math.ceil(filteredProducts.length / ITEMS_PER_PAGE)
  )

  const currentPage = Math.min(page, totalPages)

  const visibleProducts = filteredProducts.slice(
    (currentPage - 1) * ITEMS_PER_PAGE,
    currentPage * ITEMS_PER_PAGE
  )

  const changeFilter = <K extends keyof ProductFilters>(
    field: K,
    value: ProductFilters[K]
  ) => {
    setFilters(previous => ({
      ...previous,
      [field]: value
    }))

    setPage(1)
  }

  const clearFilters = () => {
    setFilters({
      ...EMPTY_PRODUCT_FILTERS,
      supplierId: '',
      status: 'all',
      stock: 'all'
    })

    setPage(1)
  }

  // ========================================
  // ELIMINAR PRODUCTO
  // ========================================

  const handleDelete = async (product: Product) => {
    if (busyId || !canDelete) return

    const confirmed = window.confirm(
      `¿Eliminar definitivamente "${
        product.name || 'Producto sin nombre'
      }"?\n\nEsta acción no se puede deshacer.`
    )

    if (!confirmed) return

    setBusyId(product.id)
    setError('')
    setSuccess('')

    try {
      await deleteProduct(product.id)

      setProducts(previous => previous.filter(item => item.id !== product.id))

      setSuccess('Producto eliminado correctamente.')
    } catch (deleteError) {
      setError(getProductError(deleteError))
    } finally {
      setBusyId(null)
    }
  }

  // ========================================
  // NOMBRES DE CATEGORÍAS
  // ========================================

  const categoryNames = useMemo(
    () => new Map(categories.map(category => [category.id, category.name])),
    [categories]
  )

  // ========================================
  // CANTIDAD Y UNIDAD DE MEDIDA
  // ========================================

  const getProductUnit = (product: Product): string => {
    return formatProductMeasurement(product.unit_quantity, product.unit)
  }

  // ========================================
  // ACCIONES DEL PRODUCTO
  // ========================================

  const renderActions = (product: Product) => (
    <div className='product-table-actions'>
      {/* EDITAR PRODUCTO */}

      {canEdit && (
        <Link
          to={`/productos/${product.id}/editar`}
          className='btn btn-secondary btn-icon'
          title='Editar producto'
          aria-label='Editar producto'
        >
          <Pencil size={17} />
        </Link>
      )}

      {/* ELIMINAR PRODUCTO */}

      {canDelete && (
        <button
          type='button'
          className='btn btn-danger btn-icon'
          title='Eliminar producto'
          aria-label='Eliminar producto'
          disabled={Boolean(busyId)}
          onClick={() => void handleDelete(product)}
        >
          {busyId === product.id ? (
            <LoaderCircle size={17} className='auth-spinner' />
          ) : (
            <Trash2 size={17} />
          )}
        </button>
      )}

      {!canEdit && !canDelete && '—'}
    </div>
  )

  // ========================================
  // INTERFAZ
  // ========================================

  return (
    <section className='products-page'>
      {/* RUTA DE NAVEGACIÓN */}

      <nav className='page-breadcrumb' aria-label='Ruta de navegación'>
        <Link to='/'>Inicio</Link>

        <ChevronRight size={15} />

        <span aria-current='page'>Productos</span>
      </nav>

      {/* ENCABEZADO */}

      <div className='products-page-toolbar'>
        <div className='products-page-heading'>
          <div className='products-heading-icon'>
            <Package size={28} />
          </div>

          <div className='page-heading'>
            <h1>Productos</h1>

            <p>Administrá todos los productos del kiosco.</p>
          </div>
        </div>

        {canCreate && (
          <Link to='/productos/nuevo' className='btn btn-primary'>
            <PackagePlus size={20} />
            Agregar producto
          </Link>
        )}
      </div>

      {/* ========================================
          MENSAJES
      ======================================== */}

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

      {/* ========================================
          RESUMEN
      ======================================== */}

      <div className='products-summary'>
        <div className='card product-summary-card'>
          <span>Total de productos</span>

          <strong>{products.length}</strong>
        </div>

        <div className='card product-summary-card'>
          <span>Sin precio</span>

          <strong>
            {products.filter(product => product.sale_price === null).length}
          </strong>
        </div>
      </div>

      {/* ========================================
          BUSCADOR Y FILTROS
      ======================================== */}

      <section className='card products-list-card'>
        <div className='products-list-toolbar'>
          <div className='products-search'>
            <Search size={20} />

            <input
              type='search'
              aria-label='Buscar productos'
              placeholder='Buscar por nombre o código de barras...'
              value={filters.search}
              onChange={event => changeFilter('search', event.target.value)}
            />
          </div>

          {/* MOSTRAR FILTROS */}

          <button
            type='button'
            className='btn btn-secondary'
            aria-expanded={showFilters}
            onClick={() => setShowFilters(previous => !previous)}
          >
            <Filter size={18} />
            Filtros
          </button>

          {/* ACTUALIZAR LISTADO */}

          <button
            type='button'
            className='btn btn-secondary btn-icon'
            title='Actualizar listado'
            aria-label='Actualizar listado'
            disabled={loading || Boolean(busyId)}
            onClick={() => void loadData()}
          >
            <RefreshCw size={19} className={loading ? 'auth-spinner' : ''} />
          </button>
        </div>

        {/* ========================================
            FILTROS
        ======================================== */}

        {showFilters && (
          <div className='products-filters'>
            {/* CATEGORÍA */}

            <div className='form-group'>
              <label htmlFor='filter-category'>Categoría</label>

              <select
                id='filter-category'
                value={filters.categoryId}
                onChange={event =>
                  changeFilter('categoryId', event.target.value)
                }
              >
                <option value=''>Todas</option>

                {categories.map(category => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </select>
            </div>

            {/* LIMPIAR FILTROS */}

            <button
              type='button'
              className='btn btn-secondary'
              onClick={clearFilters}
            >
              <X size={17} />
              Limpiar filtros
            </button>
          </div>
        )}

        {/* ========================================
            LISTADO DE PRODUCTOS
        ======================================== */}

        {loading ? (
          <div className='products-loading'>
            <LoaderCircle size={30} className='auth-spinner' />

            <p>Cargando productos...</p>
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className='products-empty'>
            <Package size={46} />

            <h2>
              {products.length === 0
                ? 'Todavía no hay productos'
                : 'No se encontraron resultados'}
            </h2>

            <p>
              {products.length === 0
                ? 'Agregá tu primer producto para comenzar.'
                : 'Probá con otra búsqueda o modificá los filtros.'}
            </p>

            {products.length === 0 && canCreate && (
              <Link to='/productos/nuevo' className='btn btn-primary'>
                <PackagePlus size={18} />
                Agregar producto
              </Link>
            )}

            {products.length > 0 && (
              <button
                type='button'
                className='btn btn-secondary'
                onClick={clearFilters}
              >
                Limpiar filtros
              </button>
            )}
          </div>
        ) : (
          <>
            {/* =================================
                TABLA PARA COMPUTADORAS
            ================================= */}

            <div className='products-table-wrapper'>
              <table className='products-table'>
                <thead>
                  <tr>
                    <th>Producto</th>

                    <th>Código de barras</th>

                    <th>Categoría</th>

                    <th>Unidad de medida</th>

                    <th>Precio de venta</th>

                    <th>Acciones</th>
                  </tr>
                </thead>

                <tbody>
                  {visibleProducts.map(product => (
                    <tr key={product.id}>
                      {/* NOMBRE DEL PRODUCTO */}

                      <td>
                        <div className='product-table-info'>
                          <div className='product-table-name'>
                            <strong>
                              {product.name || 'Producto sin nombre'}
                            </strong>
                          </div>
                        </div>
                      </td>

                      {/* CÓDIGO DE BARRAS */}

                      <td>{product.barcode || '—'}</td>

                      {/* CATEGORÍA */}

                      <td>
                        {product.category_id
                          ? categoryNames.get(product.category_id) ||
                            'Sin información'
                          : 'Sin categoría'}
                      </td>

                      {/* CANTIDAD Y UNIDAD DE MEDIDA */}

                      <td>{getProductUnit(product) || '—'}</td>

                      {/* PRECIO DE VENTA */}

                      <td>
                        <strong>{formatPrice(product.sale_price)}</strong>
                      </td>

                      {/* ACCIONES */}

                      <td>{renderActions(product)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* =================================
                TARJETAS PARA CELULARES Y TABLETS
            ================================= */}

            <div className='products-mobile-list'>
              {visibleProducts.map(product => (
                <article className='product-mobile-card' key={product.id}>
                  {/* NOMBRE DEL PRODUCTO */}

                  <div className='product-table-info'>
                    <div className='product-table-name'>
                      <strong>{product.name || 'Producto sin nombre'}</strong>
                    </div>
                  </div>

                  {/* INFORMACIÓN DEL PRODUCTO */}

                  <dl className='product-mobile-details'>
                    {/* CÓDIGO DE BARRAS */}

                    <dt>Código de barras</dt>

                    <dd>{product.barcode || '—'}</dd>

                    {/* CATEGORÍA */}

                    <dt>Categoría</dt>

                    <dd>
                      {product.category_id
                        ? categoryNames.get(product.category_id) ||
                          'Sin información'
                        : 'Sin categoría'}
                    </dd>

                    {/* CANTIDAD Y UNIDAD DE MEDIDA */}

                    {getProductUnit(product) && (
                      <>
                        <dt>Unidad de medida</dt>

                        <dd>{getProductUnit(product)}</dd>
                      </>
                    )}

                    {/* PRECIO DE VENTA */}

                    <dt>Precio de venta</dt>

                    <dd>
                      <strong>{formatPrice(product.sale_price)}</strong>
                    </dd>
                  </dl>

                  {/* BOTONES DE ACCIONES */}

                  {renderActions(product)}
                </article>
              ))}
            </div>

            {/* =================================
                PAGINACIÓN
            ================================= */}

            <div className='products-pagination'>
              <span>
                Mostrando {(currentPage - 1) * ITEMS_PER_PAGE + 1}
                {' a '}
                {Math.min(
                  currentPage * ITEMS_PER_PAGE,
                  filteredProducts.length
                )}
                {' de '}
                {filteredProducts.length}
                {' productos'}
              </span>

              <div className='products-pagination-actions'>
                <button
                  type='button'
                  className='btn btn-secondary btn-icon'
                  aria-label='Página anterior'
                  disabled={currentPage <= 1}
                  onClick={() => setPage(currentPage - 1)}
                >
                  <ChevronLeft size={20} />
                </button>

                <span>
                  {currentPage} / {totalPages}
                </span>

                <button
                  type='button'
                  className='btn btn-secondary btn-icon'
                  aria-label='Página siguiente'
                  disabled={currentPage >= totalPages}
                  onClick={() => setPage(currentPage + 1)}
                >
                  <ChevronRight size={20} />
                </button>
              </div>
            </div>
          </>
        )}
      </section>
    </section>
  )
}
