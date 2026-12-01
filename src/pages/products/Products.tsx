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
  ImageOff,
  LoaderCircle,
  AlertCircle,
  Filter,
  X,
  Power,
  CheckCircle2
} from 'lucide-react'

import { useAuth } from '../../hooks/useAuth'

import { EMPTY_PRODUCT_FILTERS } from '../../types/product'

import type {
  Product,
  ProductFilters,
  Category,
  ProductStatusFilter,
  ProductStockFilter
} from '../../types/product'

import {
  getProducts,
  getProductCategories,
  getProductImageUrl,
  filterProducts,
  formatPrice,
  formatStock,
  setProductStatus,
  deleteProduct,
  getProductError
} from '../../services/products.service'

import '../../styles/products.css'

const ITEMS_PER_PAGE = 20

// ==========================================
// IMAGEN DEL PRODUCTO
// ==========================================

function ProductThumbnail ({
  path,
  name
}: {
  path: string | null
  name: string | null
}) {
  const [image, setImage] = useState<{
    path: string
    url: string
  } | null>(null)

  useEffect(() => {
    let cancelled = false

    if (path) {
      void getProductImageUrl(path)
        .then(url => {
          if (!cancelled && url) {
            setImage({ path, url })
          }
        })
        .catch(() => {
          if (!cancelled) {
            setImage(null)
          }
        })
    }

    return () => {
      cancelled = true
    }
  }, [path])

  const url = image?.path === path ? image?.url : null

  return (
    <div className='product-table-image'>
      {url ? (
        <img
          src={url}
          alt={name || 'Producto'}
          loading='lazy'
          onError={() => setImage(null)}
        />
      ) : (
        <ImageOff size={22} />
      )}
    </div>
  )
}

// ==========================================
// ESTADO DEL STOCK
// ==========================================

function StockBadge ({ product }: { product: Product }) {
  if (product.stock === null) {
    return <span className='badge badge-neutral'>Sin especificar</span>
  }

  if (product.stock <= 0) {
    return (
      <span className='badge badge-danger'>
        {formatStock(product.stock)}
        {' · Sin stock'}
      </span>
    )
  }

  if (
    product.minimum_stock !== null &&
    product.stock <= product.minimum_stock
  ) {
    return (
      <span className='badge badge-warning'>
        {formatStock(product.stock)}
        {' · Stock bajo'}
      </span>
    )
  }

  return (
    <span className='badge badge-success'>
      {formatStock(product.stock)}
      {product.unit ? ` ${product.unit}` : ''}
    </span>
  )
}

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
    supplierId: ''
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
      supplierId: ''
    })

    setPage(1)
  }

  // ========================================
  // ACTIVAR O DESACTIVAR
  // ========================================

  const handleStatus = async (product: Product) => {
    if (busyId || !canEdit) return

    const newStatus = !product.is_active

    const action = newStatus ? 'activar' : 'desactivar'

    const confirmed = window.confirm(
      `¿Querés ${action} "${product.name || 'Producto sin nombre'}"?`
    )

    if (!confirmed) return

    setBusyId(product.id)
    setError('')
    setSuccess('')

    try {
      await setProductStatus(product.id, newStatus)

      setProducts(previous =>
        previous.map(item =>
          item.id === product.id
            ? {
                ...item,
                is_active: newStatus
              }
            : item
        )
      )

      setSuccess(
        newStatus
          ? 'Producto activado correctamente.'
          : 'Producto desactivado correctamente.'
      )
    } catch (statusError) {
      setError(getProductError(statusError))
    } finally {
      setBusyId(null)
    }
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

      <div className='products-summary'>
        <div className='card product-summary-card'>
          <span>Total de productos</span>

          <strong>{products.length}</strong>
        </div>

        <div className='card product-summary-card'>
          <span>Activos</span>

          <strong>
            {products.filter(product => product.is_active).length}
          </strong>
        </div>

        <div className='card product-summary-card'>
          <span>Sin stock</span>

          <strong>
            {
              products.filter(
                product =>
                  product.is_active &&
                  product.stock !== null &&
                  product.stock <= 0
              ).length
            }
          </strong>
        </div>

        <div className='card product-summary-card'>
          <span>Sin precio</span>

          <strong>
            {
              products.filter(
                product => product.is_active && product.sale_price === null
              ).length
            }
          </strong>
        </div>
      </div>

      {/* BUSCADOR Y FILTROS */}

      <section className='card products-list-card'>
        <div className='products-list-toolbar'>
          <div className='products-search'>
            <Search size={20} />

            <input
              type='search'
              aria-label='Buscar productos'
              placeholder='Buscar por nombre, código o marca...'
              value={filters.search}
              onChange={event => changeFilter('search', event.target.value)}
            />
          </div>

          <button
            type='button'
            className='btn btn-secondary'
            aria-expanded={showFilters}
            onClick={() => setShowFilters(!showFilters)}
          >
            <Filter size={18} />
            Filtros
          </button>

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

        {/* FILTROS */}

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

            {/* ESTADO */}

            <div className='form-group'>
              <label htmlFor='filter-status'>Estado</label>

              <select
                id='filter-status'
                value={filters.status}
                onChange={event =>
                  changeFilter(
                    'status',
                    event.target.value as ProductStatusFilter
                  )
                }
              >
                <option value='all'>Todos</option>

                <option value='active'>Activos</option>

                <option value='inactive'>Inactivos</option>
              </select>
            </div>

            {/* STOCK */}

            <div className='form-group'>
              <label htmlFor='filter-stock'>Stock</label>

              <select
                id='filter-stock'
                value={filters.stock}
                onChange={event =>
                  changeFilter(
                    'stock',
                    event.target.value as ProductStockFilter
                  )
                }
              >
                <option value='all'>Todos</option>

                <option value='available'>Disponible</option>

                <option value='low'>Stock bajo</option>

                <option value='out'>Sin stock</option>

                <option value='unknown'>Sin especificar</option>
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

        {/* LISTADO */}

        {loading ? (
          <div className='products-loading'>
            <LoaderCircle size={30} className='auth-spinner' />

            <p>Cargando productos...</p>
          </div>
        ) : filteredProducts.length === 0 ? (
          /* SIN PRODUCTOS */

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
          /* TABLA DE PRODUCTOS */

          <>
            <div className='products-table-wrapper'>
              <table className='products-table'>
                <thead>
                  <tr>
                    <th>Producto</th>

                    <th>Código de barras</th>

                    <th>Categoría</th>

                    <th>Precio de venta</th>

                    <th>Stock</th>

                    <th>Estado</th>

                    <th>Acciones</th>
                  </tr>
                </thead>

                <tbody>
                  {visibleProducts.map(product => (
                    <tr key={product.id}>
                      {/* PRODUCTO */}

                      <td>
                        <div className='product-table-info'>
                          <ProductThumbnail
                            path={product.image_url}
                            name={product.name}
                          />

                          <div className='product-table-name'>
                            <strong>
                              {product.name || 'Producto sin nombre'}
                            </strong>

                            {product.brand && <span>{product.brand}</span>}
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

                      {/* PRECIO DE VENTA */}

                      <td>
                        <strong>{formatPrice(product.sale_price)}</strong>
                      </td>

                      {/* STOCK */}

                      <td>
                        <StockBadge product={product} />
                      </td>

                      {/* ESTADO */}

                      <td>
                        <span
                          className={
                            product.is_active
                              ? 'badge badge-success'
                              : 'badge badge-neutral'
                          }
                        >
                          {product.is_active ? 'Activo' : 'Inactivo'}
                        </span>
                      </td>

                      {/* ACCIONES */}

                      <td>
                        <div className='product-table-actions'>
                          {/* EDITAR */}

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

                          {/* ACTIVAR O DESACTIVAR */}

                          {canEdit && (
                            <button
                              type='button'
                              className='btn btn-secondary btn-icon'
                              title={
                                product.is_active ? 'Desactivar' : 'Activar'
                              }
                              aria-label={
                                product.is_active
                                  ? 'Desactivar producto'
                                  : 'Activar producto'
                              }
                              disabled={Boolean(busyId)}
                              onClick={() => void handleStatus(product)}
                            >
                              <Power size={17} />
                            </button>
                          )}

                          {/* ELIMINAR */}

                          {canDelete && (
                            <button
                              type='button'
                              className='btn btn-danger btn-icon'
                              title='Eliminar producto'
                              aria-label='Eliminar producto'
                              disabled={Boolean(busyId)}
                              onClick={() => void handleDelete(product)}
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

            {/* PAGINACIÓN */}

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
