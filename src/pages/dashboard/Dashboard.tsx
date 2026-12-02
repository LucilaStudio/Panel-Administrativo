import { useEffect, useRef, useState } from 'react'

import type { FormEvent } from 'react'

import { Link } from 'react-router-dom'

import {
  ScanBarcode,
  Barcode,
  Search,
  Camera,
  ShoppingCart,
  PackagePlus,
  Package,
  Receipt,
  ArrowRight,
  Info,
  X,
  AlertCircle,
  ImageOff,
  LoaderCircle
} from 'lucide-react'

import BarcodeScanner from '../../components/BarcodeScanner'

import { useAuth } from '../../hooks/useAuth'

import type { Product } from '../../types/product'

import {
  getProductByBarcode,
  searchProductsByName,
  getProductImageUrl,
  formatPrice,
  formatStock,
  getProductError
} from '../../services/products.service'

/* ========================================
   TIPOS
======================================== */

type SearchMethod = 'barcode' | 'name' | 'camera'
function canAutoFocus (): boolean {
  return (
    window.matchMedia('(hover: hover) and (pointer: fine)').matches &&
    navigator.maxTouchPoints === 0
  )
}

/* ========================================
   ACCESOS RÁPIDOS
======================================== */

/* ========================================
   ACCESOS RÁPIDOS
======================================== */

const quickActions = [
  {
    title: 'Nueva venta',
    description: 'Registrar una venta',
    path: '/ventas/nueva',
    icon: ShoppingCart,
    permissions: ['sales.create']
  },
  {
    title: 'Agregar producto',
    description: 'Cargar un nuevo producto',
    path: '/productos/nuevo',
    icon: PackagePlus,
    permissions: ['products.create']
  },
  {
    title: 'Ver productos',
    description: 'Consultar y editar productos',
    path: '/productos',
    icon: Package,
    permissions: ['products.view']
  },
  {
    title: 'Comprobantes',
    description: 'Consultar ventas registradas',
    path: '/comprobantes',
    icon: Receipt,
    permissions: ['receipts.view', 'sales.view']
  }
]

/* ========================================
   IMAGEN DEL PRODUCTO
======================================== */

function LookupProductImage ({ product }: { product: Product }) {
  const [image, setImage] = useState<{
    path: string
    url: string
  } | null>(null)

  useEffect(() => {
    let cancelled = false

    const path = product.image_url

    if (!path) return

    void getProductImageUrl(path)
      .then(url => {
        if (!cancelled) {
          setImage(url ? { path, url } : null)
        }
      })
      .catch(() => {
        if (!cancelled) {
          setImage(null)
        }
      })

    return () => {
      cancelled = true
    }
  }, [product.image_url])

  const imageUrl = image?.path === product.image_url ? image?.url : null

  return (
    <div className='lookup-product-image'>
      {imageUrl ? (
        <img
          src={imageUrl}
          alt={product.name || 'Producto'}
          loading='lazy'
          onError={() => setImage(null)}
        />
      ) : (
        <ImageOff size={35} />
      )}
    </div>
  )
}
/* ========================================
   RESULTADO DE BÚSQUEDA
======================================== */

function LookupProduct ({ product }: { product: Product }) {
  const hasLowStock =
    product.stock !== null &&
    product.stock > 0 &&
    product.minimum_stock !== null &&
    product.stock <= product.minimum_stock

  const stockClass =
    product.stock === null
      ? 'badge-neutral'
      : product.stock <= 0
      ? 'badge-danger'
      : hasLowStock
      ? 'badge-warning'
      : 'badge-success'

  return (
    <article className='lookup-product'>
      <LookupProductImage product={product} />

      <div className='lookup-product-info'>
        <h3>{product.name || 'Producto sin nombre'}</h3>

        {product.brand && (
          <span className='lookup-product-brand'>{product.brand}</span>
        )}

        {product.description && <p>{product.description}</p>}

        <span className='lookup-product-barcode'>
          Código: {product.barcode || 'Sin registrar'}
        </span>

        <div className='lookup-price-label'>Precio de venta</div>

        <div
          className={`lookup-product-price ${
            product.sale_price === null ? 'lookup-price-unknown' : ''
          }`}
        >
          {product.sale_price === null
            ? 'Precio sin registrar'
            : formatPrice(product.sale_price)}
        </div>

        <span className={`badge ${stockClass}`}>
          {product.stock === null
            ? 'Stock sin registrar'
            : product.stock <= 0
            ? `Sin stock (${formatStock(product.stock)})`
            : `Stock: ${formatStock(product.stock)} ${
                product.unit || 'unidades'
              }${hasLowStock ? ' · Stock bajo' : ''}`}
        </span>
      </div>
    </article>
  )
}

/* ========================================
   PANTALLA DE INICIO
======================================== */

export default function Dashboard () {
  const { hasPermission, hasAnyPermission } = useAuth()

  const canLookup = hasAnyPermission([
    'prices.lookup',
    'products.view',
    'sales.create'
  ])

  const canCreateProduct = hasPermission('products.create')

  /* ======================================
     ESTADOS
  ====================================== */

  const [searchMethod, setSearchMethod] = useState<SearchMethod>('barcode')

  const [searchValue, setSearchValue] = useState('')

  const [results, setResults] = useState<Product[]>([])

  const [hasSearched, setHasSearched] = useState(false)

  const [searching, setSearching] = useState(false)

  const [cameraOpen, setCameraOpen] = useState(false)

  const [error, setError] = useState('')

  const [lastSearch, setLastSearch] = useState('')

  const inputRef = useRef<HTMLInputElement>(null)

  const requestIdRef = useRef(0)

  /* ======================================
     LIMPIAR RESULTADOS
  ====================================== */

  function clearResults () {
    requestIdRef.current += 1

    setResults([])
    setHasSearched(false)
    setSearching(false)
    setError('')
    setLastSearch('')
  }

  /* ======================================
     BUSCAR PRODUCTOS EN SUPABASE
  ====================================== */

  async function searchProducts (value: string, method: SearchMethod) {
    if (!canLookup) return

    const cleanValue = value.trim()

    if (!cleanValue) {
      clearResults()
      return
    }

    const requestId = ++requestIdRef.current

    setSearching(true)
    setError('')
    setResults([])
    setHasSearched(false)
    setLastSearch(cleanValue)

    try {
      let foundProducts: Product[] = []

      if (method === 'name') {
        foundProducts = await searchProductsByName(cleanValue)
      } else {
        const product = await getProductByBarcode(cleanValue)

        if (product) {
          foundProducts = [product]
        }
      }

      if (requestId !== requestIdRef.current) return

      setResults(foundProducts.filter(product => product.is_active))

      setHasSearched(true)
    } catch (searchError) {
      if (requestId !== requestIdRef.current) return

      setError(getProductError(searchError))

      setHasSearched(false)
    } finally {
      if (requestId === requestIdRef.current) {
        setSearching(false)

        if (method === 'barcode') {
          const input = inputRef.current

          if (input && document.activeElement === input) {
            input.select()
          }
        }
      }
    }
  }

  /* ======================================
     BÚSQUEDA MANUAL Y LECTOR FÍSICO
  ====================================== */

  function handleSearch (event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (!searchValue.trim() || !canLookup) return

    void searchProducts(searchValue, searchMethod)

    if (searchMethod === 'barcode' && canAutoFocus()) {
      inputRef.current?.focus()
      inputRef.current?.select()
    }
  }

  /* ======================================
     CAMBIAR MÉTODO DE BÚSQUEDA
  ====================================== */

  function changeSearchMethod (method: SearchMethod) {
    clearResults()

    setSearchMethod(method)
    setSearchValue('')
    setCameraOpen(false)
  }

  /* ======================================
     LIMPIAR BÚSQUEDA
  ====================================== */

  function handleClearSearch () {
    clearResults()

    setSearchValue('')

    if (canAutoFocus()) {
      inputRef.current?.focus()
    }
  }

  /* ======================================
     ENFOCAR CAMPO DE BÚSQUEDA
  ====================================== */

  useEffect(() => {
    if (canLookup && searchMethod !== 'camera' && canAutoFocus()) {
      inputRef.current?.focus()
    }
  }, [searchMethod, canLookup])

  /* ======================================
     INVALIDAR CONSULTAS AL SALIR
  ====================================== */

  useEffect(() => {
    return () => {
      requestIdRef.current += 1
    }
  }, [])

  /* ======================================
     CÓDIGO DETECTADO POR LA CÁMARA
  ====================================== */

  function handleBarcodeDetected (barcode: string) {
    setCameraOpen(false)
    setSearchValue(barcode)

    void searchProducts(barcode, 'barcode')
  }

  /* ======================================
     ACCESOS SEGÚN PERMISOS
  ====================================== */

  const visibleActions = quickActions.filter(action =>
    hasAnyPermission(action.permissions)
  )

  /* ======================================
     CONTENIDO VISUAL
  ====================================== */

  return (
    <section className='dashboard-page'>
      {/* ENCABEZADO */}

      <div className='page-heading'>
        <h1>Inicio</h1>

        <p>Te damos la bienvenida al panel administrativo de Kiosco Lucila.</p>
      </div>

      {/* CONSULTA DE PRECIOS */}

      {canLookup && (
        <section className='card price-lookup-card'>
          <div className='lookup-heading'>
            <div className='lookup-heading-icon'>
              <ScanBarcode size={32} strokeWidth={1.8} />
            </div>

            <div>
              <h2>Consultar precio</h2>

              <p>Buscá o escaneá un producto para consultar su información.</p>
            </div>
          </div>

          {/* MÉTODOS DE BÚSQUEDA */}

          <div className='search-methods'>
            <button
              type='button'
              className={`search-method ${
                searchMethod === 'barcode' ? 'search-method-active' : ''
              }`}
              aria-pressed={searchMethod === 'barcode'}
              onClick={() => changeSearchMethod('barcode')}
            >
              <Barcode size={25} />

              <span>Código de barras</span>
            </button>

            <button
              type='button'
              className={`search-method ${
                searchMethod === 'name' ? 'search-method-active' : ''
              }`}
              aria-pressed={searchMethod === 'name'}
              onClick={() => changeSearchMethod('name')}
            >
              <Search size={25} />

              <span>Por nombre</span>
            </button>

            <button
              type='button'
              className={`search-method ${
                searchMethod === 'camera' ? 'search-method-active' : ''
              }`}
              aria-pressed={searchMethod === 'camera'}
              onClick={() => changeSearchMethod('camera')}
            >
              <Camera size={25} />

              <span>Usar cámara</span>
            </button>
          </div>

          {/* BÚSQUEDA MANUAL */}

          {searchMethod !== 'camera' && (
            <form className='lookup-form' onSubmit={handleSearch}>
              <div className='form-group'>
                <label htmlFor='product-search'>
                  {searchMethod === 'barcode'
                    ? 'Código de barras'
                    : 'Nombre del producto'}
                </label>

                <div className='lookup-input-wrapper'>
                  <input
                    ref={inputRef}
                    id='product-search'
                    type='text'
                    autoComplete='off'
                    spellCheck={false}
                    value={searchValue}
                    onChange={event => {
                      clearResults()

                      setSearchValue(event.target.value)
                    }}
                    placeholder={
                      searchMethod === 'barcode'
                        ? 'Ingresá o escaneá el código'
                        : 'Ingresá el nombre, marca o descripción'
                    }
                  />

                  {searchValue && (
                    <button
                      type='button'
                      className='lookup-clear-button'
                      aria-label='Limpiar búsqueda'
                      onClick={handleClearSearch}
                    >
                      <X size={19} />
                    </button>
                  )}
                </div>
              </div>

              <button
                type='submit'
                className='btn btn-primary btn-block'
                disabled={!searchValue.trim()}
              >
                {searching ? (
                  <>
                    <LoaderCircle size={20} className='auth-spinner' />
                    Buscando producto...
                  </>
                ) : (
                  <>
                    <Search size={20} />
                    Buscar producto
                  </>
                )}
              </button>
            </form>
          )}

          {/* ESCÁNER CON CÁMARA */}

          {searchMethod === 'camera' && (
            <div className='camera-section'>
              <div className='camera-placeholder'>
                <Camera size={48} strokeWidth={1.5} />

                <h3>Escanear producto</h3>

                <p>Apuntá la cámara hacia el código de barras del producto.</p>

                <button
                  type='button'
                  className='btn btn-primary'
                  onClick={() => {
                    clearResults()

                    setSearchValue('')
                    setCameraOpen(true)
                  }}
                >
                  <Camera size={20} />

                  {hasSearched ? 'Escanear otro producto' : 'Activar cámara'}
                </button>
              </div>
            </div>
          )}

          {/* INFORMACIÓN DEL LECTOR FÍSICO */}

          {searchMethod === 'barcode' && (
            <div className='lookup-help'>
              <Info size={17} />

              <span>
                Podés utilizar un lector físico de códigos de barras o ingresar
                el código manualmente y presionar Enter.
              </span>
            </div>
          )}

          {/* ESTADO DE CARGA */}

          {searching && (
            <div className='lookup-searching' role='status'>
              <LoaderCircle size={26} className='auth-spinner' />

              <span>Consultando productos...</span>
            </div>
          )}

          {/* ERRORES */}

          {error && (
            <div className='alert alert-danger' role='alert'>
              <AlertCircle size={20} />

              <span>{error}</span>
            </div>
          )}

          {/* RESULTADOS */}

          {hasSearched && !searching && (
            <div className='lookup-results' aria-live='polite'>
              {results.length === 0 ? (
                <div className='lookup-empty'>
                  <Package size={42} strokeWidth={1.5} />

                  <h3>No se encontraron productos</h3>

                  <p>
                    No hay productos activos que coincidan con
                    {' "'}
                    {lastSearch}
                    {'".'}
                  </p>

                  {canCreateProduct && (
                    <Link to='/productos/nuevo' className='btn btn-secondary'>
                      <PackagePlus size={18} />
                      Agregar producto
                    </Link>
                  )}
                </div>
              ) : (
                <>
                  <div className='lookup-results-heading'>
                    <h3>Resultados de búsqueda</h3>

                    <span>
                      {results.length === 1
                        ? '1 producto encontrado'
                        : `${results.length} productos encontrados`}
                    </span>
                  </div>

                  {results.map(product => (
                    <LookupProduct key={product.id} product={product} />
                  ))}
                </>
              )}
            </div>
          )}
        </section>
      )}

      {/* ACCESOS RÁPIDOS */}

      {visibleActions.length > 0 && (
        <section className='quick-actions-section'>
          <div className='section-heading'>
            <h2>Accesos rápidos</h2>

            <p>Ingresá directamente a las principales funciones del kiosco.</p>
          </div>

          <div className='quick-actions-grid'>
            {visibleActions.map(action => {
              const Icon = action.icon

              return (
                <Link
                  to={action.path}
                  className='quick-action-card'
                  key={action.path}
                >
                  <div className='quick-action-icon'>
                    <Icon size={26} strokeWidth={1.8} />
                  </div>

                  <div className='quick-action-info'>
                    <h3>{action.title}</h3>

                    <p>{action.description}</p>
                  </div>

                  <ArrowRight size={19} className='quick-action-arrow' />
                </Link>
              )
            })}
          </div>
        </section>
      )}

      {/* MODAL DEL ESCÁNER */}

      {cameraOpen && canLookup && (
        <BarcodeScanner
          onDetected={handleBarcodeDetected}
          onClose={() => setCameraOpen(false)}
        />
      )}
    </section>
  )
}
