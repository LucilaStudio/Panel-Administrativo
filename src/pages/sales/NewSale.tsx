import { useEffect, useRef, useState } from 'react'

import type { FormEvent } from 'react'

import { Link } from 'react-router-dom'

import {
  ShoppingCart,
  Barcode,
  Search,
  Camera,
  Plus,
  Minus,
  Trash2,
  X,
  Wallet,
  Receipt,
  CheckCircle2,
  AlertCircle,
  LoaderCircle,
  Package,
  UserRound,
  ChevronRight,
  RotateCcw,
  Info,
  CreditCard
} from 'lucide-react'

import BarcodeScanner from '../../components/BarcodeScanner'

import { useAuth } from '../../hooks/useAuth'

import type { Product } from '../../types/product'

import type {
  SaleCartItem,
  SaleFormData,
  SaleSearchMethod,
  SaleOperationSettings,
  CreateSaleResult,
  CreateSaleData,
  PaymentMethod
} from '../../types/sale'

import { EMPTY_SALE_FORM, PAYMENT_METHODS } from '../../types/sale'

import {
  findSaleProductByBarcode,
  findSaleProductsByName,
  addProductToCart,
  updateCartQuantity,
  updateCartPrice,
  restoreCartPrice,
  removeCartItem,
  calculateItemSubtotal,
  calculateSaleTotals,
  getSaleOperationSettings,
  prepareSaleData,
  createSale,
  createSaleRequestId,
  formatSaleMoney,
  formatSaleQuantity,
  formatSaleNumber,
  parseSaleNumber,
  getSaleError
} from '../../services/sales.service'

import '../../styles/sales.css'

function canAutoFocus (): boolean {
  return (
    window.matchMedia('(hover: hover) and (pointer: fine)').matches &&
    navigator.maxTouchPoints === 0
  )
}

// ==========================================
// COMPONENTE PRINCIPAL
// ==========================================

export default function NewSale () {
  const { hasPermission, hasAnyPermission } = useAuth()

  // ========================================
  // PERMISOS
  // ========================================

  const canApplyDiscount = hasPermission('sales.discount')

  const canUseManualPrice = hasPermission('sales.manual_price')

  const canViewReceipts = hasAnyPermission(['receipts.view', 'sales.view'])

  // ========================================
  // ESTADOS
  // ========================================

  const [items, setItems] = useState<SaleCartItem[]>([])

  const [form, setForm] = useState<SaleFormData>({
    ...EMPTY_SALE_FORM,
    customer: {
      ...EMPTY_SALE_FORM.customer
    }
  })

  const [searchMethod, setSearchMethod] = useState<SaleSearchMethod>('barcode')

  const [searchValue, setSearchValue] = useState('')

  const [searchResults, setSearchResults] = useState<Product[]>([])

  const [hasSearched, setHasSearched] = useState(false)

  const [searching, setSearching] = useState(false)

  const [cameraOpen, setCameraOpen] = useState(false)

  const [customerOpen, setCustomerOpen] = useState(false)

  const [notesOpen, setNotesOpen] = useState(false)

  const [settings, setSettings] = useState<SaleOperationSettings | null>(null)

  const [loadingSettings, setLoadingSettings] = useState(true)

  const [settingsError, setSettingsError] = useState('')

  const [searchError, setSearchError] = useState('')

  const [saleError, setSaleError] = useState('')

  const [submitting, setSubmitting] = useState(false)

  const [completedSale, setCompletedSale] = useState<CreateSaleResult | null>(
    null
  )

  const [pendingSale, setPendingSale] = useState<CreateSaleData | null>(null)

  // ========================================
  // REFERENCIAS
  // ========================================

  const inputRef = useRef<HTMLInputElement>(null)

  const submittingRef = useRef(false)

  const searchingRef = useRef(false)

  const searchRequestRef = useRef(0)

  const requestIdRef = useRef('')

  // ========================================
  // CONFIGURACIÓN OPERATIVA
  // ========================================

  useEffect(() => {
    let cancelled = false

    async function loadSettings () {
      try {
        const data = await getSaleOperationSettings()

        if (!cancelled) {
          setSettings(data)
          setSettingsError('')
        }
      } catch (error) {
        if (!cancelled) {
          setSettingsError(getSaleError(error))
        }
      } finally {
        if (!cancelled) {
          setLoadingSettings(false)
        }
      }
    }

    void loadSettings()

    return () => {
      cancelled = true
    }
  }, [])

  // ========================================
  // ENFOCAR BUSCADOR
  // ========================================

  useEffect(() => {
    if (
      searchMethod !== 'camera' &&
      !completedSale &&
      !submitting &&
      !pendingSale &&
      canAutoFocus()
    ) {
      inputRef.current?.focus()
    }
  }, [searchMethod, completedSale, submitting, pendingSale])

  // ========================================
  // INVALIDAR BÚSQUEDAS AL SALIR
  // ========================================

  useEffect(() => {
    return () => {
      searchRequestRef.current += 1
    }
  }, [])

  // ========================================
  // TOTALES
  // ========================================

  const discountValue = parseSaleNumber(form.discount) ?? 0

  const receivedValue = parseSaleNumber(form.amountReceived) ?? 0

  const totals = calculateSaleTotals(
    items,
    canApplyDiscount ? discountValue : 0,
    form.paymentMethod === 'cash' ? receivedValue : 0
  )

  const missingCash = Math.max(0, totals.total - receivedValue)

  const hasReceivedAmount = form.amountReceived.trim() !== ''

  const locked = submitting || pendingSale !== null

  // ========================================
  // LIMPIAR BÚSQUEDA
  // ========================================

  function clearSearch () {
    searchRequestRef.current += 1

    searchingRef.current = false

    setSearchValue('')
    setSearchResults([])
    setHasSearched(false)
    setSearching(false)
    setSearchError('')
  }

  // ========================================
  // CAMBIAR MÉTODO DE BÚSQUEDA
  // ========================================

  function changeSearchMethod (method: SaleSearchMethod) {
    if (locked) return

    clearSearch()

    setSearchMethod(method)
    setCameraOpen(false)
  }

  // ========================================
  // AGREGAR PRODUCTO
  // ========================================

  function handleAddProduct (product: Product) {
    if (locked || submittingRef.current) return

    if (!product.is_active) {
      setSearchError('El producto está desactivado.')
      return
    }

    setItems(current => addProductToCart(current, product))

    setSaleError('')
    setSearchError('')
    setSearchValue('')
    setSearchResults([])
    setHasSearched(false)

    if (searchMethod !== 'camera' && canAutoFocus()) {
      inputRef.current?.focus()
    }
  }

  // ========================================
  // BUSCAR PRODUCTOS
  // ========================================

  async function searchProducts (value: string, method: SaleSearchMethod) {
    if (locked || submittingRef.current || searchingRef.current) {
      return
    }

    const cleanValue = value.trim()

    if (!cleanValue) return

    const requestId = ++searchRequestRef.current

    searchingRef.current = true

    setSearching(true)
    setSearchError('')
    setSearchResults([])
    setHasSearched(false)

    try {
      if (method === 'name') {
        const products = await findSaleProductsByName(cleanValue)

        if (requestId !== searchRequestRef.current) {
          return
        }

        setSearchResults(products)
        setHasSearched(true)
      } else {
        const product = await findSaleProductByBarcode(cleanValue)

        if (requestId !== searchRequestRef.current) {
          return
        }

        if (product) {
          handleAddProduct(product)
        } else {
          setHasSearched(true)

          setSearchError(
            `No se encontró un producto con el código "${cleanValue}".`
          )
        }
      }
    } catch (error) {
      if (requestId === searchRequestRef.current) {
        setSearchError(getSaleError(error))
      }
    } finally {
      if (requestId === searchRequestRef.current) {
        searchingRef.current = false

        setSearching(false)

        if (method === 'barcode' && canAutoFocus()) {
          inputRef.current?.focus()
          inputRef.current?.select()
        }
      }
    }
  }

  // ========================================
  // BÚSQUEDA MANUAL Y LECTOR FÍSICO
  // ========================================

  function handleSearch (event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    void searchProducts(searchValue, searchMethod)
  }

  // ========================================
  // ESCÁNER CON CÁMARA
  // ========================================

  function handleBarcodeDetected (barcode: string) {
    setCameraOpen(false)

    void searchProducts(barcode, 'barcode')
  }

  // ========================================
  // MODIFICAR CANTIDAD
  // ========================================

  function handleQuantityChange (productId: string, quantity: number) {
    if (locked) return

    if (!Number.isFinite(quantity) || quantity <= 0) {
      return
    }

    setItems(current => updateCartQuantity(current, productId, quantity))

    setSaleError('')
  }

  // ========================================
  // MODIFICAR PRECIO
  // ========================================

  function handlePriceChange (productId: string, value: string) {
    if (locked || !canUseManualPrice) {
      return
    }

    const price = parseSaleNumber(value)

    if (!value.trim()) {
      setItems(current =>
        current.map(item =>
          item.product.id === productId
            ? {
                ...item,
                unitPrice: null,
                manualPrice: true
              }
            : item
        )
      )

      setSaleError('')
      return
    }

    if (price === null || price < 0) {
      return
    }

    setItems(current => updateCartPrice(current, productId, price))

    setSaleError('')
  }

  // ========================================
  // RESTAURAR PRECIO ORIGINAL
  // ========================================

  function handleRestorePrice (productId: string) {
    if (locked || !canUseManualPrice) {
      return
    }

    setItems(current => restoreCartPrice(current, productId))

    setSaleError('')
  }

  // ========================================
  // ELIMINAR PRODUCTO
  // ========================================

  function handleRemoveProduct (productId: string) {
    if (locked) return

    setItems(current => removeCartItem(current, productId))

    setSaleError('')
  }

  // ========================================
  // MODIFICAR FORMULARIO
  // ========================================

  function updateForm<K extends keyof SaleFormData> (
    field: K,
    value: SaleFormData[K]
  ) {
    if (locked) return

    setForm(current => ({
      ...current,
      [field]: value
    }))

    setSaleError('')
  }

  // ========================================
  // DATOS DEL CLIENTE
  // ========================================

  function updateCustomer (
    field: keyof SaleFormData['customer'],
    value: string
  ) {
    if (locked) return

    setForm(current => ({
      ...current,
      customer: {
        ...current.customer,
        [field]: value
      }
    }))

    setSaleError('')
  }

  // ========================================
  // MEDIO DE PAGO
  // ========================================

  function handlePaymentChange (method: PaymentMethod | '') {
    if (locked) return

    setForm(current => ({
      ...current,
      paymentMethod: method,
      amountReceived: '',
      paymentReference: ''
    }))

    setSaleError('')
  }

  // ========================================
  // LIMPIAR VENTA
  // ========================================

  function resetSale () {
    clearSearch()

    setItems([])

    setForm({
      ...EMPTY_SALE_FORM,
      customer: {
        ...EMPTY_SALE_FORM.customer
      }
    })

    setSaleError('')
    setCompletedSale(null)
    setPendingSale(null)
    setCustomerOpen(false)
    setNotesOpen(false)
    setCameraOpen(false)
    setSearchMethod('barcode')

    requestIdRef.current = ''
  }

  // ========================================
  // CANCELAR VENTA EN PREPARACIÓN
  // ========================================

  function handleClearSale () {
    if (locked) return

    if (
      items.length > 0 &&
      !window.confirm(
        '¿Querés cancelar esta venta y eliminar todos los productos del carrito?'
      )
    ) {
      return
    }

    resetSale()

    if (canAutoFocus()) {
      inputRef.current?.focus()
    }
  }

  // ========================================
  // ENVIAR VENTA A SUPABASE
  // ========================================

  async function submitSale (saleData: CreateSaleData) {
    if (submittingRef.current) return

    submittingRef.current = true

    setSubmitting(true)
    setSaleError('')

    try {
      const result = await createSale(saleData)

      setCompletedSale(result)
      setPendingSale(null)
    } catch (error) {
      setSaleError(getSaleError(error))

      // Conservamos los datos y el identificador
      // para reintentar sin duplicar la venta.

      setPendingSale(saleData)
    } finally {
      submittingRef.current = false

      setSubmitting(false)
    }
  }

  // ========================================
  // CONFIRMAR VENTA
  // ========================================

  async function handleConfirmSale () {
    if (
      submittingRef.current ||
      searchingRef.current ||
      pendingSale ||
      !settings
    ) {
      return
    }

    setSaleError('')

    try {
      if (!requestIdRef.current) {
        requestIdRef.current = createSaleRequestId()
      }

      const saleData = prepareSaleData(items, form, requestIdRef.current, {
        canApplyDiscount,
        canUseManualPrice,
        allowNegativeStock: settings.allow_negative_stock
      })

      await submitSale(saleData)
    } catch (error) {
      setSaleError(getSaleError(error))
    }
  }

  // ========================================
  // REINTENTAR REGISTRO
  // ========================================

  async function handleRetrySale () {
    if (!pendingSale || submittingRef.current) {
      return
    }

    await submitSale(pendingSale)
  }

  // ========================================
  // DESBLOQUEAR VENTA RECHAZADA
  // ========================================

  function handleUnlockSale () {
    if (submittingRef.current || !pendingSale) {
      return
    }

    const confirmed = window.confirm(
      'Antes de modificar esta venta, verificá que no haya sido registrada en Comprobantes. Si ya se registró, no vuelvas a enviarla. ¿Querés continuar?'
    )

    if (!confirmed) return

    setPendingSale(null)
    setSaleError('')

    requestIdRef.current = ''
  }

  // ========================================
  // VENTA REGISTRADA CORRECTAMENTE
  // ========================================

  if (completedSale) {
    return (
      <section className='sales-page'>
        <nav className='page-breadcrumb' aria-label='Ruta de navegación'>
          <Link to='/'>Inicio</Link>

          <ChevronRight size={15} />

          <span> Nueva venta </span>
        </nav>

        <div className='card sale-success-card'>
          <div className='sale-success-icon'>
            <CheckCircle2 size={58} strokeWidth={1.6} />
          </div>

          <h1>¡Venta registrada!</h1>

          <p>La venta se guardó correctamente en el sistema.</p>

          <div className='sale-success-details'>
            <div>
              <span>Número de comprobante</span>

              <strong>#{formatSaleNumber(completedSale.sale_number)}</strong>
            </div>

            <div>
              <span>Subtotal</span>

              <strong>{formatSaleMoney(completedSale.subtotal)}</strong>
            </div>

            {completedSale.discount > 0 && (
              <div>
                <span>Descuento</span>

                <strong>-{formatSaleMoney(completedSale.discount)}</strong>
              </div>
            )}

            <div className='sale-success-total'>
              <span>Total de la venta</span>

              <strong>{formatSaleMoney(completedSale.total)}</strong>
            </div>

            {form.paymentMethod === 'cash' && hasReceivedAmount && (
              <div className='sale-success-change'>
                <span>Vuelto</span>

                <strong>
                  {formatSaleMoney(
                    Math.max(0, receivedValue - completedSale.total)
                  )}
                </strong>
              </div>
            )}
          </div>

          <div className='sale-success-actions'>
            <button
              type='button'
              className='btn btn-primary'
              onClick={resetSale}
            >
              <Plus size={20} />
              Registrar otra venta
            </button>

            {canViewReceipts && (
              <Link to='/comprobantes' className='btn btn-secondary'>
                <Receipt size={20} />
                Ver comprobantes
              </Link>
            )}

            <Link to='/' className='btn btn-secondary'>
              Volver al inicio
            </Link>
          </div>
        </div>
      </section>
    )
  }

  // ========================================
  // PANTALLA PRINCIPAL
  // ========================================

  return (
    <section className='sales-page'>
      {/* RUTA DE NAVEGACIÓN */}

      <nav className='page-breadcrumb' aria-label='Ruta de navegación'>
        <Link to='/'>Inicio</Link>

        <ChevronRight size={15} />

        <span aria-current='page'>Nueva venta</span>
      </nav>

      {/* ENCABEZADO */}

      <div className='sales-page-heading'>
        <div className='sales-heading-content'>
          <div className='sales-heading-icon'>
            <ShoppingCart size={30} strokeWidth={1.8} />
          </div>

          <div>
            <h1>Nueva venta</h1>

            <p>Agregá productos y registrá una nueva venta.</p>
          </div>
        </div>

        <button
          type='button'
          className='btn btn-secondary'
          onClick={handleClearSale}
          disabled={locked || items.length === 0}
        >
          <Trash2 size={18} />
          Limpiar venta
        </button>
      </div>

      {/* CONFIGURACIÓN */}

      {loadingSettings && (
        <div className='alert alert-info'>
          <LoaderCircle size={19} className='auth-spinner' />
          Cargando configuración de ventas...
        </div>
      )}

      {settingsError && (
        <div className='alert alert-danger'>
          <AlertCircle size={20} />

          <div>
            <strong>No se pudo cargar la configuración.</strong>

            <p>{settingsError}</p>

            <button
              type='button'
              className='btn btn-secondary'
              onClick={() => window.location.reload()}
            >
              Reintentar conexión
            </button>
          </div>
        </div>
      )}

      <div className='sales-layout'>
        {/* COLUMNA IZQUIERDA */}

        <div className='sales-main-column'>
          {/* BUSCADOR */}

          <section className='card sale-search-card'>
            <div className='sale-section-heading'>
              <div className='sale-section-icon'>
                <Barcode size={24} />
              </div>

              <div>
                <h2>Agregar productos</h2>

                <p>Buscá o escaneá un producto.</p>
              </div>
            </div>

            <div className='sale-search-methods'>
              <button
                type='button'
                className={`sale-search-method ${
                  searchMethod === 'barcode' ? 'sale-search-method-active' : ''
                }`}
                onClick={() => changeSearchMethod('barcode')}
                aria-pressed={searchMethod === 'barcode'}
                disabled={locked || searching}
              >
                <Barcode size={23} />

                <span>Código de barras</span>
              </button>

              <button
                type='button'
                className={`sale-search-method ${
                  searchMethod === 'name' ? 'sale-search-method-active' : ''
                }`}
                onClick={() => changeSearchMethod('name')}
                aria-pressed={searchMethod === 'name'}
                disabled={locked || searching}
              >
                <Search size={23} />

                <span>Por nombre</span>
              </button>

              <button
                type='button'
                className={`sale-search-method ${
                  searchMethod === 'camera' ? 'sale-search-method-active' : ''
                }`}
                onClick={() => changeSearchMethod('camera')}
                aria-pressed={searchMethod === 'camera'}
                disabled={locked || searching}
              >
                <Camera size={23} />

                <span>Usar cámara</span>
              </button>
            </div>

            {/* BÚSQUEDA MANUAL */}

            {searchMethod !== 'camera' && (
              <form className='sale-search-form' onSubmit={handleSearch}>
                <div className='form-group'>
                  <label htmlFor='sale-search'>
                    {searchMethod === 'barcode'
                      ? 'Código de barras'
                      : 'Nombre del producto'}
                  </label>

                  <div className='sale-search-input'>
                    <input
                      ref={inputRef}
                      id='sale-search'
                      type='text'
                      autoComplete='off'
                      spellCheck={false}
                      value={searchValue}
                      disabled={locked || searching}
                      onChange={event => {
                        setSearchValue(event.target.value)

                        setSearchResults([])
                        setHasSearched(false)
                        setSearchError('')
                      }}
                      placeholder={
                        searchMethod === 'barcode'
                          ? 'Ingresá o escaneá el código'
                          : 'Ingresá el nombre del producto'
                      }
                    />

                    {searchValue && (
                      <button
                        type='button'
                        className='sale-search-clear'
                        aria-label='Limpiar búsqueda'
                        disabled={locked}
                        onClick={() => {
                          clearSearch()

                          if (canAutoFocus()) {
                            inputRef.current?.focus()
                          }
                        }}
                      >
                        <X size={19} />
                      </button>
                    )}
                  </div>
                </div>

                <button
                  type='submit'
                  className='btn btn-primary'
                  disabled={locked || searching || !searchValue.trim()}
                >
                  {searching ? (
                    <LoaderCircle size={20} className='auth-spinner' />
                  ) : (
                    <Search size={20} />
                  )}

                  {searching ? 'Buscando...' : 'Buscar'}
                </button>
              </form>
            )}

            {/* INFORMACIÓN DEL LECTOR */}

            {searchMethod === 'barcode' && (
              <div className='sale-search-help'>
                <Info size={17} />

                <span>
                  Escaneá con el lector físico o ingresá el código y presioná
                  Enter.
                </span>
              </div>
            )}

            {/* ESCÁNER CON CÁMARA */}

            {searchMethod === 'camera' && (
              <div className='sale-camera-section'>
                <Camera size={42} strokeWidth={1.5} />

                <p>Escaneá el código de barras utilizando la cámara.</p>

                <button
                  type='button'
                  className='btn btn-primary'
                  disabled={locked || searching}
                  onClick={() => setCameraOpen(true)}
                >
                  <Camera size={20} />
                  Activar cámara
                </button>
              </div>
            )}

            {/* CARGANDO */}

            {searching && (
              <div className='sale-search-loading' role='status'>
                <LoaderCircle size={22} className='auth-spinner' />
                Buscando productos...
              </div>
            )}

            {/* ERROR DE BÚSQUEDA */}

            {searchError && (
              <div className='alert alert-danger' role='alert'>
                <AlertCircle size={19} />

                <span>{searchError}</span>
              </div>
            )}

            {/* RESULTADOS */}

            {hasSearched && !searching && !searchError && (
              <div className='sale-search-results'>
                {searchResults.length === 0 ? (
                  <div className='sale-search-empty'>
                    <Package size={34} />

                    <p>No se encontraron productos.</p>
                  </div>
                ) : (
                  <>
                    <h3>Resultados de búsqueda</h3>

                    {searchResults.map(product => (
                      <div key={product.id} className='sale-result-item'>
                        <div className='sale-result-icon'>
                          <Package size={23} />
                        </div>

                        <div className='sale-result-info'>
                          <strong>
                            {product.name || 'Producto sin nombre'}
                          </strong>

                          <span>
                            {product.barcode || 'Sin código de barras'}
                          </span>

                          {product.stock !== null && (
                            <small>
                              Stock: {formatSaleQuantity(product.stock)}
                            </small>
                          )}
                        </div>

                        <div className='sale-result-price'>
                          {product.sale_price === null
                            ? 'Sin precio'
                            : formatSaleMoney(product.sale_price)}
                        </div>

                        <button
                          type='button'
                          className='btn btn-primary'
                          disabled={locked}
                          onClick={() => handleAddProduct(product)}
                        >
                          <Plus size={18} />
                          Agregar
                        </button>
                      </div>
                    ))}
                  </>
                )}
              </div>
            )}
          </section>

          {/* CARRITO */}

          <section className='card sale-cart-card'>
            <div className='sale-section-heading'>
              <div className='sale-section-icon'>
                <ShoppingCart size={24} />
              </div>

              <div>
                <h2>Productos de la venta</h2>

                <p>{items.length} productos diferentes</p>
              </div>
            </div>

            {items.length === 0 ? (
              <div className='sale-cart-empty'>
                <ShoppingCart size={52} strokeWidth={1.4} />

                <h3>La venta está vacía</h3>

                <p>Agregá productos utilizando el buscador o el lector.</p>
              </div>
            ) : (
              <div className='sale-cart-items'>
                {items.map(item => {
                  const exceedsStock =
                    item.product.stock !== null &&
                    item.quantity > item.product.stock

                  return (
                    <article key={item.product.id} className='sale-cart-item'>
                      <div className='sale-cart-item-header'>
                        <div className='sale-cart-product-icon'>
                          <Package size={25} />
                        </div>

                        <div className='sale-cart-product-info'>
                          <h3>{item.product.name || 'Producto sin nombre'}</h3>

                          <span>
                            {item.product.barcode || 'Sin código de barras'}
                          </span>

                          {item.product.stock !== null && (
                            <small>
                              Stock disponible:{' '}
                              {formatSaleQuantity(item.product.stock)}
                            </small>
                          )}
                        </div>

                        <button
                          type='button'
                          className='sale-remove-button'
                          aria-label={`Eliminar ${
                            item.product.name || 'producto'
                          }`}
                          title='Eliminar producto'
                          disabled={locked}
                          onClick={() => handleRemoveProduct(item.product.id)}
                        >
                          <Trash2 size={19} />
                        </button>
                      </div>

                      <div className='sale-cart-item-fields'>
                        {/* CANTIDAD */}

                        <div className='form-group'>
                          <label>Cantidad</label>

                          <div className='sale-quantity-control'>
                            <button
                              type='button'
                              aria-label='Disminuir cantidad'
                              disabled={locked || item.quantity <= 1}
                              onClick={() =>
                                handleQuantityChange(
                                  item.product.id,
                                  item.quantity - 1
                                )
                              }
                            >
                              <Minus size={17} />
                            </button>

                            <input
                              type='number'
                              min='0.001'
                              step='0.001'
                              aria-label='Cantidad del producto'
                              value={item.quantity}
                              disabled={locked}
                              onChange={event =>
                                handleQuantityChange(
                                  item.product.id,
                                  Number(event.target.value)
                                )
                              }
                            />

                            <button
                              type='button'
                              aria-label='Aumentar cantidad'
                              disabled={locked}
                              onClick={() =>
                                handleQuantityChange(
                                  item.product.id,
                                  item.quantity + 1
                                )
                              }
                            >
                              <Plus size={17} />
                            </button>
                          </div>
                        </div>

                        {/* PRECIO UNITARIO */}

                        <div className='form-group'>
                          <label htmlFor={`price-${item.product.id}`}>
                            Precio unitario
                          </label>

                          {canUseManualPrice ? (
                            <div className='sale-unit-price'>
                              <span>$</span>

                              <input
                                id={`price-${item.product.id}`}
                                type='number'
                                min='0'
                                step='0.01'
                                placeholder='Sin precio'
                                value={item.unitPrice ?? ''}
                                disabled={locked}
                                onChange={event =>
                                  handlePriceChange(
                                    item.product.id,
                                    event.target.value
                                  )
                                }
                              />
                            </div>
                          ) : (
                            <div className='sale-fixed-price'>
                              {item.unitPrice === null
                                ? 'Sin precio'
                                : formatSaleMoney(item.unitPrice)}
                            </div>
                          )}

                          {item.manualPrice && canUseManualPrice && (
                            <button
                              type='button'
                              className='sale-restore-price'
                              disabled={locked}
                              onClick={() =>
                                handleRestorePrice(item.product.id)
                              }
                            >
                              <RotateCcw size={13} />
                              Restaurar precio
                            </button>
                          )}
                        </div>

                        {/* SUBTOTAL */}

                        <div className='sale-item-subtotal'>
                          <span>Subtotal</span>

                          <strong>
                            {item.unitPrice === null
                              ? 'Sin precio'
                              : formatSaleMoney(calculateItemSubtotal(item))}
                          </strong>
                        </div>
                      </div>

                      {/* ADVERTENCIAS */}

                      {item.unitPrice === null && (
                        <div className='sale-item-warning'>
                          <AlertCircle size={16} />

                          {canUseManualPrice
                            ? 'Ingresá un precio para este producto.'
                            : 'El producto no tiene precio registrado.'}
                        </div>
                      )}

                      {exceedsStock && (
                        <div className='sale-item-warning'>
                          <AlertCircle size={16} />

                          {settings?.allow_negative_stock
                            ? 'La cantidad supera el stock disponible.'
                            : 'No hay suficiente stock disponible.'}
                        </div>
                      )}
                    </article>
                  )
                })}
              </div>
            )}

            {items.length > 0 && (
              <div className='sale-cart-footer'>
                <span>
                  Cantidad total:{' '}
                  <strong>{formatSaleQuantity(totals.totalQuantity)}</strong>
                </span>

                <strong>{formatSaleMoney(totals.subtotal)}</strong>
              </div>
            )}
          </section>

          {/* INFORMACIÓN DEL CLIENTE */}

          <section className='card sale-optional-card'>
            <button
              type='button'
              className='sale-optional-toggle'
              aria-expanded={customerOpen}
              onClick={() => setCustomerOpen(current => !current)}
            >
              <div className='sale-optional-heading'>
                <UserRound size={23} />

                <div>
                  <strong>Datos del cliente</strong>

                  <span>Opcional</span>
                </div>
              </div>

              {customerOpen ? <Minus size={20} /> : <Plus size={20} />}
            </button>

            {customerOpen && (
              <div className='sale-optional-content'>
                <div className='form-group'>
                  <label htmlFor='sale-customer-name'>Nombre</label>

                  <input
                    id='sale-customer-name'
                    type='text'
                    value={form.customer.name}
                    disabled={locked}
                    placeholder='Nombre del cliente'
                    onChange={event =>
                      updateCustomer('name', event.target.value)
                    }
                  />
                </div>

                <div className='form-group'>
                  <label htmlFor='sale-customer-phone'>Teléfono</label>

                  <input
                    id='sale-customer-phone'
                    type='tel'
                    value={form.customer.phone}
                    disabled={locked}
                    placeholder='Número de teléfono'
                    onChange={event =>
                      updateCustomer('phone', event.target.value)
                    }
                  />
                </div>

                <div className='form-group'>
                  <label htmlFor='sale-customer-email'>
                    Correo electrónico
                  </label>

                  <input
                    id='sale-customer-email'
                    type='email'
                    value={form.customer.email}
                    disabled={locked}
                    placeholder='correo@ejemplo.com'
                    onChange={event =>
                      updateCustomer('email', event.target.value)
                    }
                  />
                </div>
              </div>
            )}
          </section>

          {/* OBSERVACIONES */}

          <section className='card sale-optional-card'>
            <button
              type='button'
              className='sale-optional-toggle'
              aria-expanded={notesOpen}
              onClick={() => setNotesOpen(current => !current)}
            >
              <div className='sale-optional-heading'>
                <Receipt size={23} />

                <div>
                  <strong>Observaciones</strong>

                  <span>Opcional</span>
                </div>
              </div>

              {notesOpen ? <Minus size={20} /> : <Plus size={20} />}
            </button>

            {notesOpen && (
              <div className='sale-optional-content'>
                <div className='form-group'>
                  <label htmlFor='sale-notes'>Notas de la venta</label>

                  <textarea
                    id='sale-notes'
                    rows={4}
                    value={form.notes}
                    disabled={locked}
                    placeholder='Agregá una observación...'
                    onChange={event => updateForm('notes', event.target.value)}
                  />
                </div>
              </div>
            )}
          </section>
        </div>

        {/* COLUMNA DERECHA */}

        <aside className='sales-summary-column'>
          <section className='card sale-summary-card'>
            <div className='sale-section-heading'>
              <div className='sale-section-icon'>
                <Wallet size={24} />
              </div>

              <div>
                <h2>Resumen de venta</h2>

                <p>Información del cobro.</p>
              </div>
            </div>

            {/* IMPORTES */}

            <div className='sale-summary-totals'>
              <div className='sale-summary-row'>
                <span>Productos diferentes</span>

                <strong>{items.length}</strong>
              </div>

              <div className='sale-summary-row'>
                <span>Cantidad total</span>

                <strong>{formatSaleQuantity(totals.totalQuantity)}</strong>
              </div>

              <div className='sale-summary-row'>
                <span>Subtotal</span>

                <strong>{formatSaleMoney(totals.subtotal)}</strong>
              </div>

              {canApplyDiscount && (
                <div className='form-group'>
                  <label htmlFor='sale-discount'>Descuento ($)</label>

                  <input
                    id='sale-discount'
                    type='number'
                    min='0'
                    step='0.01'
                    value={form.discount}
                    disabled={locked}
                    placeholder='0,00'
                    onChange={event =>
                      updateForm('discount', event.target.value)
                    }
                  />
                </div>
              )}

              {totals.discount > 0 && (
                <div className='sale-summary-row sale-discount-row'>
                  <span>Descuento aplicado</span>

                  <strong>-{formatSaleMoney(totals.discount)}</strong>
                </div>
              )}

              <div className='sale-grand-total'>
                <span>Total a cobrar</span>

                <strong>{formatSaleMoney(totals.total)}</strong>
              </div>
            </div>

            {/* MEDIO DE PAGO */}

            <div className='sale-payment-section'>
              <div className='sale-payment-heading'>
                <CreditCard size={20} />

                <h3>Medio de pago</h3>
              </div>

              <div className='form-group'>
                <label htmlFor='sale-payment-method'>
                  Seleccionar medio de pago
                </label>

                <select
                  id='sale-payment-method'
                  value={form.paymentMethod}
                  disabled={locked}
                  onChange={event =>
                    handlePaymentChange(
                      event.target.value as PaymentMethod | ''
                    )
                  }
                >
                  <option value=''>Sin especificar</option>

                  {PAYMENT_METHODS.map(method => (
                    <option key={method.value} value={method.value}>
                      {method.label}
                    </option>
                  ))}
                </select>

                <small className='form-help'>
                  El medio de pago es opcional.
                </small>
              </div>

              {/* PAGO EN EFECTIVO */}

              {form.paymentMethod === 'cash' && (
                <div className='sale-cash-section'>
                  <div className='form-group'>
                    <label htmlFor='sale-received'>Dinero recibido ($)</label>

                    <input
                      id='sale-received'
                      type='number'
                      min='0'
                      step='0.01'
                      value={form.amountReceived}
                      disabled={locked}
                      placeholder='Ingresá el importe'
                      onChange={event =>
                        updateForm('amountReceived', event.target.value)
                      }
                    />
                  </div>

                  <button
                    type='button'
                    className='btn btn-secondary btn-block'
                    disabled={locked || items.length === 0}
                    onClick={() =>
                      updateForm('amountReceived', String(totals.total))
                    }
                  >
                    Importe exacto
                  </button>

                  {hasReceivedAmount && (
                    <div
                      className={`sale-change-box ${
                        receivedValue < totals.total
                          ? 'sale-change-missing'
                          : 'sale-change-success'
                      }`}
                    >
                      <span>
                        {receivedValue < totals.total
                          ? 'Dinero faltante'
                          : 'Vuelto'}
                      </span>

                      <strong>
                        {formatSaleMoney(
                          receivedValue < totals.total
                            ? missingCash
                            : totals.change
                        )}
                      </strong>
                    </div>
                  )}
                </div>
              )}

              {/* REFERENCIA DE PAGO */}

              {form.paymentMethod && form.paymentMethod !== 'cash' && (
                <div className='form-group'>
                  <label htmlFor='sale-payment-reference'>
                    Referencia de pago
                  </label>

                  <input
                    id='sale-payment-reference'
                    type='text'
                    value={form.paymentReference}
                    disabled={locked}
                    placeholder='Número de operación'
                    onChange={event =>
                      updateForm('paymentReference', event.target.value)
                    }
                  />

                  <small className='form-help'>Opcional.</small>
                </div>
              )}
            </div>

            {/* PRODUCTOS SIN PRECIO */}

            {totals.missingPriceItems > 0 && (
              <div className='alert alert-warning'>
                <AlertCircle size={19} />

                <span>
                  Hay productos sin precio. Completá sus importes antes de
                  confirmar la venta.
                </span>
              </div>
            )}

            {/* ERROR DE VENTA */}

            {saleError && (
              <div className='alert alert-danger' role='alert'>
                <AlertCircle size={20} />

                <span>{saleError}</span>
              </div>
            )}

            {/* REGISTRO PENDIENTE */}

            {pendingSale && (
              <div className='sale-pending-section'>
                <div className='alert alert-warning'>
                  <AlertCircle size={19} />

                  <span>
                    No se pudo confirmar el registro. Reintentá utilizando los
                    mismos datos para evitar ventas duplicadas.
                  </span>
                </div>

                <button
                  type='button'
                  className='btn btn-primary btn-block'
                  disabled={submitting}
                  onClick={handleRetrySale}
                >
                  {submitting ? (
                    <LoaderCircle size={20} className='auth-spinner' />
                  ) : (
                    <RotateCcw size={20} />
                  )}
                  Reintentar registro
                </button>

                <button
                  type='button'
                  className='btn btn-secondary btn-block'
                  disabled={submitting}
                  onClick={handleUnlockSale}
                >
                  Revisar y modificar venta
                </button>
              </div>
            )}

            {/* CONFIRMAR VENTA */}

            {!pendingSale && (
              <button
                type='button'
                className='btn btn-primary sale-confirm-button'
                disabled={
                  submitting ||
                  searching ||
                  loadingSettings ||
                  !settings ||
                  items.length === 0 ||
                  totals.missingPriceItems > 0
                }
                onClick={handleConfirmSale}
              >
                {submitting ? (
                  <>
                    <LoaderCircle size={22} className='auth-spinner' />
                    Registrando venta...
                  </>
                ) : (
                  <>
                    <CheckCircle2 size={22} />
                    Confirmar venta
                  </>
                )}
              </button>
            )}

            <div className='sale-confirm-help'>
              <Info size={16} />

              <span>
                La venta quedará guardada automáticamente en el sistema.
              </span>
            </div>
          </section>
        </aside>
      </div>

      {/* MODAL DEL ESCÁNER */}

      {cameraOpen && !locked && (
        <BarcodeScanner
          onDetected={handleBarcodeDetected}
          onClose={() => setCameraOpen(false)}
        />
      )}
    </section>
  )
}
