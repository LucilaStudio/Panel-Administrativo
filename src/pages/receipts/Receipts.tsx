import { useEffect, useMemo, useState } from 'react'

import { Link } from 'react-router-dom'

import {
  Receipt,
  ShoppingCart,
  Search,
  CalendarDays,
  Filter,
  RefreshCw,
  Eye,
  Download,
  Printer,
  Share2,
  CircleX,
  Trash2,
  Wallet,
  CheckCircle2,
  AlertCircle,
  LoaderCircle,
  ChevronLeft,
  ChevronRight,
  X,
  Info,
  FileText
} from 'lucide-react'

import { useAuth } from '../../hooks/useAuth'

import ReceiptDetail from '../../components/ReceiptDetail'

import type {
  Sale,
  SaleFilters,
  ReceiptPermissions,
  ReceiptConfirmation
} from '../../types/receipt'

import {
  EMPTY_SALE_FILTERS,
  RECEIPTS_PAGE_SIZE,
  RECEIPT_STATUS_LABELS
} from '../../types/receipt'

import {
  getReceipts,
  filterReceipts,
  calculateReceiptSummary,
  getReceiptDocument,
  formatReceiptMoney,
  formatReceiptDate,
  formatReceiptNumber,
  cancelReceipt,
  deleteReceipt,
  getReceiptError
} from '../../services/receipts.service'

import { formatPaymentMethod } from '../../services/sales.service'

import { downloadReceiptPdf } from '../../utils/receiptPdf'

import '../../styles/receipts.css'

// ==========================================
// COMPONENTE PRINCIPAL
// ==========================================

export default function Receipts () {
  const { hasPermission } = useAuth()

  // ========================================
  // PERMISOS
  // ========================================

  const permissions: ReceiptPermissions = {
    canView: hasPermission('receipts.view') || hasPermission('sales.view'),

    canDownload: hasPermission('receipts.download'),

    canPrint: hasPermission('receipts.print'),

    canShare: hasPermission('receipts.share'),

    canCancel: hasPermission('sales.cancel'),

    canDelete: hasPermission('sales.delete')
  }

  const canCreateSale = hasPermission('sales.create')

  // ========================================
  // ESTADOS
  // ========================================

  const [receipts, setReceipts] = useState<Sale[]>([])

  const [filters, setFilters] = useState<SaleFilters>({
    ...EMPTY_SALE_FILTERS
  })

  const [loading, setLoading] = useState(true)

  const [error, setError] = useState('')

  const [actionError, setActionError] = useState('')

  const [success, setSuccess] = useState('')

  const [page, setPage] = useState(1)

  const [reloadKey, setReloadKey] = useState(0)

  const [filtersOpen, setFiltersOpen] = useState(false)

  const [selectedReceiptId, setSelectedReceiptId] = useState<string | null>(
    null
  )

  const [downloadingId, setDownloadingId] = useState<string | null>(null)

  const [confirmation, setConfirmation] = useState<ReceiptConfirmation | null>(
    null
  )

  const [confirmationReason, setConfirmationReason] = useState('')

  const [deleteConfirmed, setDeleteConfirmed] = useState(false)

  const [confirmationError, setConfirmationError] = useState('')

  const [processing, setProcessing] = useState(false)

  // ========================================
  // CARGAR COMPROBANTES
  // ========================================

  useEffect(() => {
    let cancelled = false

    async function loadReceipts () {
      setLoading(true)
      setError('')

      try {
        const result = await getReceipts()

        if (!cancelled) {
          setReceipts(result)
        }
      } catch (error) {
        if (!cancelled) {
          setError(getReceiptError(error))
        }
      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    }

    void loadReceipts()

    return () => {
      cancelled = true
    }
  }, [reloadKey])

  // ========================================
  // FILTRAR COMPROBANTES
  // ========================================

  const filteredReceipts = useMemo(
    () => filterReceipts(receipts, filters),
    [receipts, filters]
  )

  // ========================================
  // RESUMEN DE VENTAS
  // ========================================

  const summary = useMemo(
    () => calculateReceiptSummary(filteredReceipts),
    [filteredReceipts]
  )

  // ========================================
  // PAGINACIÓN
  // ========================================

  const totalPages = Math.max(
    1,
    Math.ceil(filteredReceipts.length / RECEIPTS_PAGE_SIZE)
  )

  const currentPage = Math.min(page, totalPages)

  const startIndex = (currentPage - 1) * RECEIPTS_PAGE_SIZE

  const endIndex = Math.min(
    startIndex + RECEIPTS_PAGE_SIZE,
    filteredReceipts.length
  )

  const visibleReceipts = filteredReceipts.slice(startIndex, endIndex)

  // ========================================
  // FILTROS ACTIVOS
  // ========================================

  const hasActiveFilters =
    filters.search.trim() !== '' ||
    filters.status !== 'all' ||
    filters.paymentMethod !== 'all' ||
    filters.startDate !== '' ||
    filters.endDate !== ''

  const invalidDateRange = Boolean(
    filters.startDate && filters.endDate && filters.startDate > filters.endDate
  )

  // ========================================
  // ACTUALIZAR FILTROS
  // ========================================

  function updateFilter<K extends keyof SaleFilters> (
    key: K,
    value: SaleFilters[K]
  ) {
    setFilters(previous => ({
      ...previous,
      [key]: value
    }))

    setPage(1)
  }

  // ========================================
  // LIMPIAR FILTROS
  // ========================================

  function clearFilters () {
    setFilters({
      ...EMPTY_SALE_FILTERS
    })

    setPage(1)
  }

  // ========================================
  // ACTUALIZAR LISTADO
  // ========================================

  function refreshReceipts () {
    setActionError('')
    setSuccess('')

    setReloadKey(previous => previous + 1)
  }

  // ========================================
  // VISUALIZAR COMPROBANTE
  // ========================================

  function openReceipt (saleId: string) {
    if (!permissions.canView) {
      return
    }

    setSelectedReceiptId(saleId)
  }

  // ========================================
  // DESCARGA DIRECTA
  // ========================================

  async function handleDownload (sale: Sale) {
    if (!permissions.canDownload || downloadingId || processing) {
      return
    }

    setDownloadingId(sale.id)
    setActionError('')
    setSuccess('')

    try {
      const receiptDocument = await getReceiptDocument(sale.id)

      await downloadReceiptPdf(receiptDocument, {
        format: 'a4'
      })

      setSuccess(
        `Se inició la descarga del comprobante N.º ${formatReceiptNumber(
          sale.sale_number
        )}.`
      )
    } catch (error) {
      setActionError(getReceiptError(error))
    } finally {
      setDownloadingId(null)
    }
  }

  // ========================================
  // ABRIR CONFIRMACIÓN DE ANULACIÓN
  // ========================================

  function openCancelConfirmation (sale: Sale) {
    if (
      !permissions.canCancel ||
      sale.status !== 'completed' ||
      processing ||
      downloadingId
    ) {
      return
    }

    setConfirmation({
      action: 'cancel',
      sale
    })

    setConfirmationReason('')
    setConfirmationError('')
    setDeleteConfirmed(false)
    setActionError('')
    setSuccess('')
  }

  // ========================================
  // ABRIR CONFIRMACIÓN DE ELIMINACIÓN
  // ========================================

  function openDeleteConfirmation (sale: Sale) {
    if (!permissions.canDelete || processing || downloadingId) {
      return
    }

    setConfirmation({
      action: 'delete',
      sale
    })

    setConfirmationReason('')
    setConfirmationError('')
    setDeleteConfirmed(false)
    setActionError('')
    setSuccess('')
  }

  // ========================================
  // CERRAR CONFIRMACIÓN
  // ========================================

  function closeConfirmation () {
    if (processing) return

    setConfirmation(null)
    setConfirmationReason('')
    setConfirmationError('')
    setDeleteConfirmed(false)
  }

  // ========================================
  // CERRAR CON ESCAPE
  // ========================================

  useEffect(() => {
    if (!confirmation) return

    function handleKeyDown (event: KeyboardEvent) {
      if (event.key === 'Escape' && !processing) {
        setConfirmation(null)
        setConfirmationReason('')
        setConfirmationError('')
        setDeleteConfirmed(false)
      }
    }

    window.addEventListener('keydown', handleKeyDown)

    return () => {
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [confirmation, processing])

  // ========================================
  // BLOQUEAR SCROLL DEL FONDO
  // ========================================

  useEffect(() => {
    if (!confirmation) return

    const previousOverflow = document.body.style.overflow

    document.body.style.overflow = 'hidden'

    return () => {
      document.body.style.overflow = previousOverflow
    }
  }, [confirmation])

  // ========================================
  // CONFIRMAR OPERACIÓN
  // ========================================

  async function handleConfirmation () {
    if (!confirmation || processing) {
      return
    }

    const reason = confirmationReason.trim()

    if (!reason) {
      setConfirmationError('Ingresá el motivo de la operación.')

      return
    }

    if (confirmation.action === 'cancel' && !permissions.canCancel) {
      setConfirmationError('No tenés permiso para anular ventas.')

      return
    }

    if (confirmation.action === 'delete' && !permissions.canDelete) {
      setConfirmationError('No tenés permiso para eliminar ventas.')

      return
    }

    if (confirmation.action === 'delete' && !deleteConfirmed) {
      setConfirmationError(
        'Debés confirmar que comprendés las consecuencias de la eliminación.'
      )

      return
    }

    setProcessing(true)
    setConfirmationError('')
    setActionError('')
    setSuccess('')

    try {
      const saleNumber = formatReceiptNumber(confirmation.sale.sale_number)

      if (confirmation.action === 'cancel') {
        await cancelReceipt({
          saleId: confirmation.sale.id,
          reason
        })

        setSuccess(`La venta N.º ${saleNumber} fue anulada correctamente.`)
      } else {
        await deleteReceipt({
          saleId: confirmation.sale.id,
          reason,
          confirmed: deleteConfirmed
        })

        setReceipts(previous =>
          previous.filter(receipt => receipt.id !== confirmation.sale.id)
        )

        setSuccess(
          `El comprobante N.º ${saleNumber} fue eliminado correctamente.`
        )
      }

      setConfirmation(null)
      setConfirmationReason('')
      setDeleteConfirmed(false)

      setReloadKey(previous => previous + 1)
    } catch (error) {
      setConfirmationError(getReceiptError(error))
    } finally {
      setProcessing(false)
    }
  }

  // ========================================
  // INTERFAZ PRINCIPAL
  // ========================================

  return (
    <section className='receipts-page'>
      {/* NAVEGACIÓN */}

      <nav className='page-breadcrumb' aria-label='Ruta de navegación'>
        <Link to='/'>Inicio</Link>

        <ChevronRight size={15} />

        <span>Comprobantes</span>
      </nav>

      {/* ENCABEZADO */}

      <div className='receipts-page-heading'>
        <div className='receipts-heading-content'>
          <div className='receipts-heading-icon'>
            <Receipt size={30} />
          </div>

          <div>
            <h1>Comprobantes</h1>

            <p>Consultá y administrá las ventas registradas en el kiosco.</p>
          </div>
        </div>

        <div className='receipts-heading-actions'>
          <button
            type='button'
            className='btn btn-secondary'
            onClick={refreshReceipts}
            disabled={loading || processing || downloadingId !== null}
          >
            <RefreshCw
              size={18}
              className={loading ? 'auth-spinner' : undefined}
            />
            Actualizar
          </button>

          {canCreateSale && (
            <Link to='/ventas/nueva' className='btn btn-primary'>
              <ShoppingCart size={18} />
              Nueva venta
            </Link>
          )}
        </div>
      </div>

      {/* INFORMACIÓN */}

      <div className='alert alert-info'>
        <Info size={19} />

        <span>
          Los comprobantes son registros internos de las ventas y no reemplazan
          una factura fiscal.
        </span>
      </div>

      {/* MENSAJE DE ERROR */}

      {actionError && (
        <div className='alert alert-danger' role='alert'>
          <AlertCircle size={19} />

          <span>{actionError}</span>

          <button
            type='button'
            className='receipts-alert-close'
            onClick={() => {
              setActionError('')
            }}
            aria-label='Cerrar mensaje'
          >
            <X size={17} />
          </button>
        </div>
      )}

      {/* MENSAJE DE ÉXITO */}

      {success && (
        <div className='alert alert-success' role='status'>
          <CheckCircle2 size={19} />

          <span>{success}</span>

          <button
            type='button'
            className='receipts-alert-close'
            onClick={() => {
              setSuccess('')
            }}
            aria-label='Cerrar mensaje'
          >
            <X size={17} />
          </button>
        </div>
      )}

      {/* RESUMEN */}

      <div className='receipts-summary-grid'>
        <article className='card receipts-summary-card'>
          <div className='receipts-summary-icon receipts-summary-blue'>
            <Receipt size={24} />
          </div>

          <div className='receipts-summary-content'>
            <span>Ventas registradas</span>

            <strong>{loading || error ? '—' : summary.totalSales}</strong>

            <small>Comprobantes del período filtrado</small>
          </div>
        </article>

        <article className='card receipts-summary-card'>
          <div className='receipts-summary-icon receipts-summary-green'>
            <CheckCircle2 size={24} />
          </div>

          <div className='receipts-summary-content'>
            <span>Ventas completadas</span>

            <strong>{loading || error ? '—' : summary.completedSales}</strong>

            <small>Ventas registradas correctamente</small>
          </div>
        </article>

        <article className='card receipts-summary-card'>
          <div className='receipts-summary-icon receipts-summary-purple'>
            <Wallet size={24} />
          </div>

          <div className='receipts-summary-content'>
            <span>Total vendido</span>

            <strong>
              {loading || error
                ? '—'
                : formatReceiptMoney(summary.totalRevenue)}
            </strong>

            <small>Sin incluir ventas anuladas</small>
          </div>
        </article>

        <article className='card receipts-summary-card'>
          <div className='receipts-summary-icon receipts-summary-red'>
            <CircleX size={24} />
          </div>

          <div className='receipts-summary-content'>
            <span>Ventas anuladas</span>

            <strong>{loading || error ? '—' : summary.cancelledSales}</strong>

            <small>Comprobantes anulados</small>
          </div>
        </article>
      </div>

      {/* BUSCADOR Y FILTROS */}

      <section className='card receipts-filters-card'>
        <div className='receipts-filters-top'>
          <div className='receipts-search'>
            <Search size={20} />

            <input
              type='search'
              value={filters.search}
              onChange={event => {
                updateFilter('search', event.target.value)
              }}
              placeholder='Buscar por número, cliente o vendedor...'
              aria-label='Buscar comprobantes'
            />

            {filters.search && (
              <button
                type='button'
                className='receipts-search-clear'
                onClick={() => {
                  updateFilter('search', '')
                }}
                aria-label='Limpiar búsqueda'
              >
                <X size={18} />
              </button>
            )}
          </div>

          <button
            type='button'
            className={`btn btn-secondary receipts-filter-button ${
              filtersOpen ? 'receipts-filter-button-active' : ''
            }`}
            onClick={() => {
              setFiltersOpen(previous => !previous)
            }}
            aria-expanded={filtersOpen}
          >
            <Filter size={18} />
            Filtros
            {hasActiveFilters && <span className='receipts-filter-indicator' />}
          </button>

          {hasActiveFilters && (
            <button
              type='button'
              className='btn btn-secondary'
              onClick={clearFilters}
            >
              <X size={17} />
              Limpiar
            </button>
          )}
        </div>

        {/* FILTROS AVANZADOS */}

        {filtersOpen && (
          <div className='receipts-filters-grid'>
            <div className='form-group'>
              <label htmlFor='receipt-status'>Estado</label>

              <select
                id='receipt-status'
                value={filters.status}
                onChange={event => {
                  updateFilter(
                    'status',
                    event.target.value as SaleFilters['status']
                  )
                }}
              >
                <option value='all'>Todos los estados</option>

                <option value='completed'>Completadas</option>

                <option value='cancelled'>Anuladas</option>
              </select>
            </div>

            <div className='form-group'>
              <label htmlFor='receipt-payment'>Medio de pago</label>

              <select
                id='receipt-payment'
                value={filters.paymentMethod}
                onChange={event => {
                  updateFilter(
                    'paymentMethod',
                    event.target.value as SaleFilters['paymentMethod']
                  )
                }}
              >
                <option value='all'>Todos los medios</option>

                <option value='cash'>Efectivo</option>

                <option value='debit_card'>Tarjeta de débito</option>

                <option value='credit_card'>Tarjeta de crédito</option>

                <option value='transfer'>Transferencia</option>

                <option value='digital_wallet'>Billetera virtual</option>

                <option value='mixed'>Pago combinado</option>

                <option value='other'>Otro</option>

                <option value='unknown'>Sin especificar</option>
              </select>
            </div>

            <div className='form-group'>
              <label htmlFor='receipt-start-date'>
                <CalendarDays size={15} />
                Desde
              </label>

              <input
                id='receipt-start-date'
                type='date'
                value={filters.startDate}
                max={filters.endDate || undefined}
                onChange={event => {
                  updateFilter('startDate', event.target.value)
                }}
              />
            </div>

            <div className='form-group'>
              <label htmlFor='receipt-end-date'>
                <CalendarDays size={15} />
                Hasta
              </label>

              <input
                id='receipt-end-date'
                type='date'
                value={filters.endDate}
                min={filters.startDate || undefined}
                onChange={event => {
                  updateFilter('endDate', event.target.value)
                }}
              />
            </div>

            {invalidDateRange && (
              <div className='alert alert-warning receipts-filter-warning'>
                <AlertCircle size={17} />

                <span>
                  La fecha inicial no puede ser posterior a la fecha final.
                </span>
              </div>
            )}
          </div>
        )}
      </section>

      {/* LISTADO */}

      <section className='card receipts-list-card'>
        <div className='receipts-list-heading'>
          <div>
            <h2>Listado de comprobantes</h2>

            <p>
              {loading
                ? 'Cargando ventas...'
                : error
                ? 'No se pudo cargar el listado'
                : `${filteredReceipts.length} comprobante${
                    filteredReceipts.length !== 1 ? 's' : ''
                  } encontrado${filteredReceipts.length !== 1 ? 's' : ''}`}
            </p>
          </div>

          <div className='receipts-list-count'>
            <FileText size={17} />

            {loading || error ? '—' : filteredReceipts.length}
          </div>
        </div>

        {/* CARGANDO */}

        {loading && (
          <div className='receipts-loading'>
            <LoaderCircle size={34} className='auth-spinner' />

            <h3>Cargando comprobantes</h3>

            <p>Estamos consultando las ventas registradas.</p>
          </div>
        )}

        {/* ERROR DE CARGA */}

        {!loading && error && (
          <div className='receipts-empty-state receipts-error-state'>
            <AlertCircle size={42} />

            <h3>No se pudieron cargar los comprobantes</h3>

            <p>{error}</p>

            <button
              type='button'
              className='btn btn-primary'
              onClick={refreshReceipts}
            >
              <RefreshCw size={17} />
              Reintentar
            </button>
          </div>
        )}

        {/* SIN RESULTADOS */}

        {!loading && !error && filteredReceipts.length === 0 && (
          <div className='receipts-empty-state'>
            <Receipt size={48} />

            <h3>
              {hasActiveFilters
                ? 'No se encontraron comprobantes'
                : 'Todavía no hay ventas registradas'}
            </h3>

            <p>
              {hasActiveFilters
                ? 'Probá modificando los filtros o realizando otra búsqueda.'
                : 'Los comprobantes aparecerán automáticamente cuando registres una venta.'}
            </p>

            {hasActiveFilters ? (
              <button
                type='button'
                className='btn btn-secondary'
                onClick={clearFilters}
              >
                Limpiar filtros
              </button>
            ) : (
              canCreateSale && (
                <Link to='/ventas/nueva' className='btn btn-primary'>
                  <ShoppingCart size={18} />
                  Registrar venta
                </Link>
              )
            )}
          </div>
        )}

        {/* TABLA */}

        {!loading && !error && filteredReceipts.length > 0 && (
          <>
            <div className='receipts-table-wrapper'>
              <table className='receipts-table'>
                <thead>
                  <tr>
                    <th>Comprobante</th>

                    <th>Fecha y hora</th>

                    <th>Cliente</th>

                    <th>Medio de pago</th>

                    <th>Total</th>

                    <th>Estado</th>

                    <th>Acciones</th>
                  </tr>
                </thead>

                <tbody>
                  {visibleReceipts.map(sale => (
                    <tr
                      key={sale.id}
                      className={
                        sale.status === 'cancelled'
                          ? 'receipt-row-cancelled'
                          : undefined
                      }
                    >
                      {/* NÚMERO */}

                      <td>
                        <div className='receipt-number-cell'>
                          <div className='receipt-table-icon'>
                            <Receipt size={20} />
                          </div>

                          <div>
                            <strong>
                              #{formatReceiptNumber(sale.sale_number)}
                            </strong>

                            <small>Comprobante de venta</small>
                          </div>
                        </div>
                      </td>

                      {/* FECHA */}

                      <td>
                        <div className='receipt-date-cell'>
                          <span>{formatReceiptDate(sale.created_at)}</span>

                          {sale.seller_name && (
                            <small>{sale.seller_name}</small>
                          )}
                        </div>
                      </td>

                      {/* CLIENTE */}

                      <td>
                        <div className='receipt-client-cell'>
                          <span>
                            {sale.customer_name || 'Consumidor final'}
                          </span>

                          {sale.customer_phone && (
                            <small>{sale.customer_phone}</small>
                          )}
                        </div>
                      </td>

                      {/* MEDIO DE PAGO */}

                      <td>
                        <span className='receipt-payment-label'>
                          {formatPaymentMethod(sale.payment_method)}
                        </span>
                      </td>

                      {/* TOTAL */}

                      <td>
                        <strong className='receipt-table-total'>
                          {formatReceiptMoney(sale.total)}
                        </strong>
                      </td>

                      {/* ESTADO */}

                      <td>
                        <span
                          className={`receipt-status ${
                            sale.status === 'completed'
                              ? 'receipt-status-completed'
                              : 'receipt-status-cancelled'
                          }`}
                        >
                          {sale.status === 'completed' ? (
                            <CheckCircle2 size={14} />
                          ) : (
                            <CircleX size={14} />
                          )}

                          {RECEIPT_STATUS_LABELS[sale.status]}
                        </span>
                      </td>

                      {/* ACCIONES */}

                      <td>
                        <div className='receipt-table-actions'>
                          {permissions.canView && (
                            <button
                              type='button'
                              className='receipt-action-button receipt-action-view'
                              title='Ver comprobante'
                              aria-label='Ver comprobante'
                              onClick={() => {
                                openReceipt(sale.id)
                              }}
                            >
                              <Eye size={18} />
                            </button>
                          )}

                          {permissions.canDownload && (
                            <button
                              type='button'
                              className='receipt-action-button'
                              title='Descargar PDF A4'
                              aria-label='Descargar PDF'
                              disabled={downloadingId !== null || processing}
                              onClick={() => {
                                void handleDownload(sale)
                              }}
                            >
                              {downloadingId === sale.id ? (
                                <LoaderCircle
                                  size={18}
                                  className='auth-spinner'
                                />
                              ) : (
                                <Download size={18} />
                              )}
                            </button>
                          )}

                          {permissions.canPrint && (
                            <button
                              type='button'
                              className='receipt-action-button'
                              title='Opciones de impresión'
                              aria-label='Opciones de impresión'
                              onClick={() => {
                                openReceipt(sale.id)
                              }}
                            >
                              <Printer size={18} />
                            </button>
                          )}

                          {permissions.canShare && (
                            <button
                              type='button'
                              className='receipt-action-button'
                              title='Opciones para compartir'
                              aria-label='Opciones para compartir'
                              onClick={() => {
                                openReceipt(sale.id)
                              }}
                            >
                              <Share2 size={18} />
                            </button>
                          )}

                          {permissions.canCancel &&
                            sale.status === 'completed' && (
                              <button
                                type='button'
                                className='receipt-action-button receipt-action-cancel'
                                title='Anular venta'
                                aria-label='Anular venta'
                                disabled={processing || downloadingId !== null}
                                onClick={() => {
                                  openCancelConfirmation(sale)
                                }}
                              >
                                <CircleX size={18} />
                              </button>
                            )}

                          {permissions.canDelete && (
                            <button
                              type='button'
                              className='receipt-action-button receipt-action-delete'
                              title='Eliminar comprobante'
                              aria-label='Eliminar comprobante'
                              disabled={processing || downloadingId !== null}
                              onClick={() => {
                                openDeleteConfirmation(sale)
                              }}
                            >
                              <Trash2 size={18} />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* PAGINACIÓN */}

            <div className='receipts-pagination'>
              <p>
                Mostrando <strong>{startIndex + 1}</strong> a{' '}
                <strong>{endIndex}</strong> de{' '}
                <strong>{filteredReceipts.length}</strong> comprobantes
              </p>

              <div className='receipts-pagination-controls'>
                <button
                  type='button'
                  className='btn btn-secondary'
                  disabled={currentPage <= 1}
                  onClick={() => {
                    setPage(currentPage - 1)
                  }}
                  aria-label='Página anterior'
                >
                  <ChevronLeft size={18} />
                </button>

                <span>
                  Página {currentPage} de {totalPages}
                </span>

                <button
                  type='button'
                  className='btn btn-secondary'
                  disabled={currentPage >= totalPages}
                  onClick={() => {
                    setPage(currentPage + 1)
                  }}
                  aria-label='Página siguiente'
                >
                  <ChevronRight size={18} />
                </button>
              </div>
            </div>
          </>
        )}
      </section>

      {/* DETALLE DEL COMPROBANTE */}

      {selectedReceiptId && permissions.canView && (
        <ReceiptDetail
          key={selectedReceiptId}
          saleId={selectedReceiptId}
          permissions={permissions}
          onClose={() => {
            setSelectedReceiptId(null)
          }}
        />
      )}

      {/* CONFIRMACIÓN */}

      {confirmation && (
        <div
          className='receipt-confirmation-overlay'
          onClick={event => {
            if (event.target === event.currentTarget) {
              closeConfirmation()
            }
          }}
        >
          <section
            className='receipt-confirmation-modal'
            role='dialog'
            aria-modal='true'
            aria-labelledby='receipt-confirmation-title'
          >
            {/* ENCABEZADO */}

            <header className='receipt-confirmation-header'>
              <div
                className={`receipt-confirmation-icon ${
                  confirmation.action === 'cancel'
                    ? 'receipt-confirmation-warning'
                    : 'receipt-confirmation-danger'
                }`}
              >
                {confirmation.action === 'cancel' ? (
                  <CircleX size={28} />
                ) : (
                  <Trash2 size={28} />
                )}
              </div>

              <div>
                <h2 id='receipt-confirmation-title'>
                  {confirmation.action === 'cancel'
                    ? 'Anular venta'
                    : 'Eliminar comprobante'}
                </h2>

                <p>
                  Comprobante N.º{' '}
                  {formatReceiptNumber(confirmation.sale.sale_number)}
                </p>
              </div>

              <button
                type='button'
                className='receipt-modal-close'
                onClick={closeConfirmation}
                disabled={processing}
                aria-label='Cerrar confirmación'
              >
                <X size={21} />
              </button>
            </header>

            {/* CONTENIDO */}

            <div className='receipt-confirmation-body'>
              <div className='receipt-confirmation-summary'>
                <div>
                  <span>Fecha</span>

                  <strong>
                    {formatReceiptDate(confirmation.sale.created_at)}
                  </strong>
                </div>

                <div>
                  <span>Cliente</span>

                  <strong>
                    {confirmation.sale.customer_name || 'Consumidor final'}
                  </strong>
                </div>

                <div>
                  <span>Total de la venta</span>

                  <strong>{formatReceiptMoney(confirmation.sale.total)}</strong>
                </div>
              </div>

              {/* ADVERTENCIA DE ANULACIÓN */}

              {confirmation.action === 'cancel' && (
                <div className='alert alert-warning'>
                  <AlertCircle size={20} />

                  <div>
                    <strong>La venta quedará anulada.</strong>

                    <p>
                      Se conservará el comprobante y se revertirán los
                      movimientos correspondientes de stock y caja, cuando
                      corresponda.
                    </p>
                  </div>
                </div>
              )}

              {/* ADVERTENCIA DE ELIMINACIÓN */}

              {confirmation.action === 'delete' && (
                <div className='alert alert-danger'>
                  <AlertCircle size={20} />

                  <div>
                    <strong>Esta acción es irreversible.</strong>

                    <p>
                      El comprobante y su detalle dejarán de estar disponibles.
                      Eliminar una venta no devuelve productos al stock ni
                      revierte movimientos de caja.
                    </p>

                    {confirmation.sale.status === 'completed' && (
                      <p>
                        Si necesitás corregir una venta registrada por error, te
                        recomendamos anularla primero.
                      </p>
                    )}
                  </div>
                </div>
              )}

              {/* MOTIVO */}

              <div className='form-group'>
                <label htmlFor='receipt-confirmation-reason'>
                  {confirmation.action === 'cancel'
                    ? 'Motivo de la anulación'
                    : 'Motivo de la eliminación'}{' '}
                  *
                </label>

                <textarea
                  id='receipt-confirmation-reason'
                  value={confirmationReason}
                  onChange={event => {
                    setConfirmationReason(event.target.value)

                    setConfirmationError('')
                  }}
                  placeholder='Escribí el motivo de esta operación...'
                  rows={4}
                  maxLength={500}
                  disabled={processing}
                  autoFocus
                />

                <small className='form-help'>
                  {confirmationReason.length}/500 caracteres
                </small>
              </div>

              {/* CONFIRMAR ELIMINACIÓN */}

              {confirmation.action === 'delete' && (
                <label className='receipt-delete-checkbox'>
                  <input
                    type='checkbox'
                    checked={deleteConfirmed}
                    disabled={processing}
                    onChange={event => {
                      setDeleteConfirmed(event.target.checked)

                      setConfirmationError('')
                    }}
                  />

                  <span>
                    Comprendo que esta operación es irreversible y quiero
                    eliminar definitivamente el comprobante.
                  </span>
                </label>
              )}

              {/* ERROR */}

              {confirmationError && (
                <div className='alert alert-danger' role='alert'>
                  <AlertCircle size={18} />

                  <span>{confirmationError}</span>
                </div>
              )}
            </div>

            {/* BOTONES */}

            <footer className='receipt-confirmation-footer'>
              <button
                type='button'
                className='btn btn-secondary'
                onClick={closeConfirmation}
                disabled={processing}
              >
                Volver
              </button>

              <button
                type='button'
                className='btn btn-danger'
                onClick={() => {
                  void handleConfirmation()
                }}
                disabled={
                  processing ||
                  !confirmationReason.trim() ||
                  (confirmation.action === 'delete' && !deleteConfirmed)
                }
              >
                {processing ? (
                  <LoaderCircle size={18} className='auth-spinner' />
                ) : confirmation.action === 'cancel' ? (
                  <CircleX size={18} />
                ) : (
                  <Trash2 size={18} />
                )}

                {processing
                  ? 'Procesando...'
                  : confirmation.action === 'cancel'
                  ? 'Confirmar anulación'
                  : 'Eliminar definitivamente'}
              </button>
            </footer>
          </section>
        </div>
      )}
    </section>
  )
}
