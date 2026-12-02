import { useEffect, useState } from 'react'

import {
  X,
  Receipt,
  Download,
  Printer,
  Share2,
  MessageCircle,
  CalendarDays,
  UserRound,
  CreditCard,
  AlertCircle,
  LoaderCircle,
  Store,
  CheckCircle2,
  FileText
} from 'lucide-react'

import type {
  ReceiptDocument,
  ReceiptFormat,
  ReceiptPermissions
} from '../types/receipt'

import {
  RECEIPT_FORMATS,
  RECEIPT_INTERNAL_NOTICE,
  RECEIPT_CANCELLED_NOTICE
} from '../types/receipt'

import {
  getReceiptDocument,
  formatReceiptMoney,
  formatReceiptDate,
  formatReceiptQuantity,
  formatReceiptNumber,
  getReceiptError
} from '../services/receipts.service'

import { formatPaymentMethod } from '../services/sales.service'

import {
  downloadReceiptPdf,
  printReceiptPdf,
  shareReceiptPdf,
  shareReceiptByWhatsApp,
  createReceiptPdfFile
} from '../utils/receiptPdf'

// ==========================================
// PROPIEDADES
// ==========================================

interface ReceiptDetailProps {
  saleId: string
  permissions: ReceiptPermissions
  onClose: () => void
}

type ActiveAction = 'download' | 'print' | 'share' | null

// ==========================================
// COMPONENTE
// ==========================================

export default function ReceiptDetail ({
  saleId,
  permissions,
  onClose
}: ReceiptDetailProps) {
  const [receiptDocument, setReceiptDocument] =
    useState<ReceiptDocument | null>(null)

  const [loading, setLoading] = useState(true)

  const [error, setError] = useState('')

  const [actionError, setActionError] = useState('')

  const [success, setSuccess] = useState('')

  const [format, setFormat] = useState<ReceiptFormat>('a4')

  const [activeAction, setActiveAction] = useState<ActiveAction>(null)

  const [preparedFile, setPreparedFile] = useState<File | null>(null)

  const [preparingFile, setPreparingFile] = useState(false)

  const [logoFailed, setLogoFailed] = useState(false)

  const [reloadKey, setReloadKey] = useState(0)

  const busy = activeAction !== null

  // ========================================
  // CARGAR COMPROBANTE
  // ========================================

  useEffect(() => {
    let cancelled = false

    async function loadReceipt () {
      setLoading(true)
      setError('')
      setActionError('')
      setSuccess('')
      setReceiptDocument(null)
      setPreparedFile(null)
      setLogoFailed(false)

      try {
        const result = await getReceiptDocument(saleId)

        if (!cancelled) {
          setReceiptDocument(result)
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

    void loadReceipt()

    return () => {
      cancelled = true
    }
  }, [saleId, reloadKey])

  // ========================================
  // PREPARAR ARCHIVO PARA COMPARTIR
  // ========================================

  useEffect(() => {
    let cancelled = false

    const task = window.setTimeout(async () => {
      if (cancelled) return

      setPreparedFile(null)

      if (!receiptDocument || !permissions.canShare) {
        setPreparingFile(false)
        return
      }

      setPreparingFile(true)

      try {
        const file = await createReceiptPdfFile(receiptDocument, { format })

        if (!cancelled) {
          setPreparedFile(file)
        }
      } catch {
        if (!cancelled) {
          setPreparedFile(null)
        }
      } finally {
        if (!cancelled) {
          setPreparingFile(false)
        }
      }
    }, 0)

    return () => {
      cancelled = true
      window.clearTimeout(task)
    }
  }, [receiptDocument, format, permissions.canShare])

  // ========================================
  // CERRAR CON ESCAPE
  // ========================================

  useEffect(() => {
    function handleKeyDown (event: KeyboardEvent) {
      if (event.key === 'Escape' && !busy) {
        onClose()
      }
    }

    window.addEventListener('keydown', handleKeyDown)

    return () => {
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [busy, onClose])

  // ========================================
  // BLOQUEAR SCROLL DEL FONDO
  // ========================================

  useEffect(() => {
    const previousOverflow = document.body.style.overflow

    document.body.style.overflow = 'hidden'

    return () => {
      document.body.style.overflow = previousOverflow
    }
  }, [])

  // ========================================
  // DESCARGAR COMPROBANTE
  // ========================================

  async function handleDownload () {
    if (!receiptDocument || !permissions.canDownload || busy) {
      return
    }

    setActiveAction('download')
    setActionError('')
    setSuccess('')

    try {
      await downloadReceiptPdf(receiptDocument, { format })

      setSuccess('Se inició la descarga del comprobante.')
    } catch (error) {
      setActionError(getReceiptError(error))
    } finally {
      setActiveAction(null)
    }
  }

  // ========================================
  // IMPRIMIR COMPROBANTE
  // ========================================

  async function handlePrint () {
    if (!receiptDocument || !permissions.canPrint || busy) {
      return
    }

    setActiveAction('print')
    setActionError('')
    setSuccess('')

    try {
      await printReceiptPdf(receiptDocument, { format })

      setSuccess('Se abrió el comprobante para imprimir.')
    } catch (error) {
      setActionError(getReceiptError(error))
    } finally {
      setActiveAction(null)
    }
  }

  // ========================================
  // COMPARTIR PDF
  // ========================================

  async function handleShare () {
    if (!receiptDocument || !permissions.canShare || busy || preparingFile) {
      return
    }

    setActiveAction('share')
    setActionError('')
    setSuccess('')

    try {
      const result = await shareReceiptPdf(
        receiptDocument,
        { format },
        preparedFile ?? undefined
      )

      if (result === 'shared') {
        setSuccess('El comprobante se compartió correctamente.')
      }

      if (result === 'downloaded') {
        setSuccess(
          'Se inició la descarga del PDF. Podés adjuntarlo manualmente en WhatsApp.'
        )
      }
    } catch (error) {
      setActionError(getReceiptError(error))
    } finally {
      setActiveAction(null)
    }
  }

  // ========================================
  // COMPARTIR POR WHATSAPP
  // ========================================

  function handleWhatsApp () {
    if (!receiptDocument || !permissions.canShare || busy) {
      return
    }

    setActionError('')
    setSuccess('')

    try {
      shareReceiptByWhatsApp(receiptDocument)
    } catch (error) {
      setActionError(getReceiptError(error))
    }
  }

  // ========================================
  // CERRAR MODAL
  // ========================================

  function handleClose () {
    if (!busy) {
      onClose()
    }
  }

  const receipt = receiptDocument?.receipt

  const settings = receiptDocument?.settings

  const isCancelled = receipt?.status === 'cancelled'

  const hasActions =
    permissions.canDownload || permissions.canPrint || permissions.canShare

  // ========================================
  // INTERFAZ
  // ========================================

  return (
    <div
      className='receipt-modal-overlay'
      onClick={event => {
        if (event.target === event.currentTarget) {
          handleClose()
        }
      }}
    >
      <section
        className='receipt-modal'
        role='dialog'
        aria-modal='true'
        aria-labelledby='receipt-modal-title'
      >
        {/* ENCABEZADO */}

        <header className='receipt-modal-header'>
          <div className='receipt-modal-heading'>
            <div className='receipt-modal-icon'>
              <Receipt size={24} />
            </div>

            <div>
              <h2 id='receipt-modal-title'>Detalle del comprobante</h2>

              <p>
                {receipt
                  ? `Comprobante N.º ${formatReceiptNumber(
                      receipt.sale_number
                    )}`
                  : 'Información de la venta'}
              </p>
            </div>
          </div>

          <button
            type='button'
            className='receipt-modal-close'
            onClick={handleClose}
            disabled={busy}
            aria-label='Cerrar comprobante'
            autoFocus
          >
            <X size={22} />
          </button>
        </header>

        {/* CONTENIDO */}

        <div className='receipt-modal-body'>
          {/* CARGANDO */}

          {loading && (
            <div className='receipt-detail-loading'>
              <LoaderCircle size={32} className='auth-spinner' />

              <h3>Cargando comprobante</h3>

              <p>Estamos obteniendo los datos de la venta.</p>
            </div>
          )}

          {/* ERROR */}

          {!loading && error && (
            <div className='receipt-detail-error'>
              <AlertCircle size={36} />

              <h3>No se pudo cargar el comprobante</h3>

              <p>{error}</p>

              <button
                type='button'
                className='btn btn-primary'
                onClick={() => {
                  setReloadKey(previous => previous + 1)
                }}
              >
                Reintentar
              </button>
            </div>
          )}

          {/* COMPROBANTE */}

          {!loading && !error && receiptDocument && receipt && settings && (
            <>
              <article
                className={`receipt-preview ${
                  isCancelled ? 'receipt-preview-cancelled' : ''
                }`}
              >
                {/* NEGOCIO */}

                <div className='receipt-business-header'>
                  {settings.receipt_show_logo &&
                  receiptDocument.logoUrl &&
                  !logoFailed ? (
                    <img
                      className='receipt-business-logo'
                      src={receiptDocument.logoUrl}
                      alt={settings.business_name}
                      onError={() => {
                        setLogoFailed(true)
                      }}
                    />
                  ) : (
                    <div className='receipt-business-icon'>
                      <Store size={34} />
                    </div>
                  )}

                  <h2>{settings.business_name}</h2>

                  {settings.receipt_show_address && settings.address && (
                    <p>{settings.address}</p>
                  )}

                  {settings.receipt_show_phone && settings.phone && (
                    <p>Teléfono: {settings.phone}</p>
                  )}

                  {settings.receipt_show_tax_id && settings.tax_id && (
                    <p>CUIT: {settings.tax_id}</p>
                  )}
                </div>

                {/* NÚMERO DE COMPROBANTE */}

                <div className='receipt-document-title'>
                  <h3>{settings.receipt_title}</h3>

                  <strong>
                    N.º {formatReceiptNumber(receipt.sale_number)}
                  </strong>
                </div>

                {/* VENTA ANULADA */}

                {isCancelled && (
                  <div className='receipt-cancelled-banner'>
                    <AlertCircle size={20} />

                    <strong>{RECEIPT_CANCELLED_NOTICE}</strong>
                  </div>
                )}

                {/* INFORMACIÓN GENERAL */}

                <div className='receipt-information'>
                  <div className='receipt-information-item'>
                    <CalendarDays size={17} />

                    <div>
                      <span>Fecha y hora</span>

                      <strong>
                        {formatReceiptDate(receipt.created_at, settings)}
                      </strong>
                    </div>
                  </div>

                  {settings.receipt_show_seller && receipt.seller_name && (
                    <div className='receipt-information-item'>
                      <UserRound size={17} />

                      <div>
                        <span>Atendido por</span>

                        <strong>{receipt.seller_name}</strong>
                      </div>
                    </div>
                  )}

                  {settings.receipt_show_payment_method && (
                    <div className='receipt-information-item'>
                      <CreditCard size={17} />

                      <div>
                        <span>Medio de pago</span>

                        <strong>
                          {formatPaymentMethod(receipt.payment_method)}
                        </strong>
                      </div>
                    </div>
                  )}
                </div>

                {/* DATOS DEL CLIENTE */}

                {settings.receipt_show_customer &&
                  (receipt.customer_name ||
                    receipt.customer_phone ||
                    receipt.customer_email) && (
                    <div className='receipt-customer-information'>
                      <h4>Datos del cliente</h4>

                      {receipt.customer_name && (
                        <p>
                          <strong>Nombre: </strong>

                          {receipt.customer_name}
                        </p>
                      )}

                      {receipt.customer_phone && (
                        <p>
                          <strong>Teléfono: </strong>

                          {receipt.customer_phone}
                        </p>
                      )}

                      {receipt.customer_email && (
                        <p>
                          <strong>Correo: </strong>

                          {receipt.customer_email}
                        </p>
                      )}
                    </div>
                  )}

                {/* PRODUCTOS */}

                <div className='receipt-products-section'>
                  <h4>Detalle de productos</h4>

                  <div className='receipt-products-table-wrapper'>
                    <table className='receipt-products-table'>
                      <thead>
                        <tr>
                          <th>Producto</th>
                          <th>Cant.</th>
                          <th>Precio unit.</th>
                          <th>Importe</th>
                        </tr>
                      </thead>

                      <tbody>
                        {receipt.items.map(item => (
                          <tr key={item.id}>
                            <td>
                              <strong>
                                {item.product_name || 'Producto sin nombre'}
                              </strong>

                              {item.product_barcode && (
                                <small>{item.product_barcode}</small>
                              )}
                            </td>

                            <td>{formatReceiptQuantity(item.quantity)}</td>

                            <td>
                              {formatReceiptMoney(item.unit_price, settings)}
                            </td>

                            <td>
                              <strong>
                                {formatReceiptMoney(item.subtotal, settings)}
                              </strong>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* IMPORTES */}

                <div className='receipt-preview-totals'>
                  {(settings.receipt_show_discount ||
                    receipt.discount === 0) && (
                    <div className='receipt-preview-total-row'>
                      <span>Subtotal</span>

                      <strong>
                        {formatReceiptMoney(receipt.subtotal, settings)}
                      </strong>
                    </div>
                  )}

                  {settings.receipt_show_discount && receipt.discount > 0 && (
                    <div className='receipt-preview-total-row receipt-preview-discount'>
                      <span>Descuento</span>

                      <strong>
                        -{formatReceiptMoney(receipt.discount, settings)}
                      </strong>
                    </div>
                  )}

                  <div className='receipt-preview-grand-total'>
                    <span>TOTAL</span>

                    <strong>
                      {formatReceiptMoney(receipt.total, settings)}
                    </strong>
                  </div>
                </div>

                {/* PAGOS MÚLTIPLES */}

                {settings.receipt_show_payment_method &&
                  receipt.payments.length > 1 && (
                    <div className='receipt-payment-details'>
                      <h4>Detalle de pagos</h4>

                      {receipt.payments.map((payment, index) => (
                        <div
                          className='receipt-payment-row'
                          key={`${payment.payment_method}-${index}`}
                        >
                          <span>
                            {formatPaymentMethod(payment.payment_method)}
                          </span>

                          <strong>
                            {formatReceiptMoney(payment.amount, settings)}
                          </strong>
                        </div>
                      ))}
                    </div>
                  )}

                {/* PIE DEL COMPROBANTE */}

                <footer className='receipt-preview-footer'>
                  {settings.receipt_footer && (
                    <strong>{settings.receipt_footer}</strong>
                  )}

                  <p>{RECEIPT_INTERNAL_NOTICE}</p>
                </footer>
              </article>

              {/* FORMATO DEL DOCUMENTO */}

              {hasActions && (
                <section className='receipt-format-section'>
                  <div className='receipt-format-heading'>
                    <FileText size={20} />

                    <div>
                      <h3>Formato del comprobante</h3>

                      <p>
                        Elegí el formato para descargar, imprimir o compartir.
                      </p>
                    </div>
                  </div>

                  <div className='receipt-format-options'>
                    {RECEIPT_FORMATS.map(option => (
                      <label
                        key={option.value}
                        className={`receipt-format-option ${
                          format === option.value
                            ? 'receipt-format-option-active'
                            : ''
                        }`}
                      >
                        <input
                          type='radio'
                          name='receipt-format'
                          value={option.value}
                          checked={format === option.value}
                          disabled={busy}
                          onChange={() => {
                            setPreparedFile(null)
                            setPreparingFile(permissions.canShare)
                            setFormat(option.value)
                            setSuccess('')
                            setActionError('')
                          }}
                        />

                        <div className='receipt-format-option-icon'>
                          {option.value === 'a4' ? (
                            <FileText size={25} />
                          ) : (
                            <Receipt size={25} />
                          )}
                        </div>

                        <div>
                          <strong>{option.label}</strong>

                          <span>{option.description}</span>
                        </div>
                      </label>
                    ))}
                  </div>
                </section>
              )}

              {/* MENSAJES */}

              {actionError && (
                <div className='alert alert-danger' role='alert'>
                  <AlertCircle size={18} />

                  <span>{actionError}</span>
                </div>
              )}

              {success && (
                <div className='alert alert-success' role='status'>
                  <CheckCircle2 size={18} />

                  <span>{success}</span>
                </div>
              )}
            </>
          )}
        </div>

        {/* BOTONES DEL MODAL */}

        <footer className='receipt-modal-footer'>
          <button
            type='button'
            className='btn btn-secondary'
            onClick={handleClose}
            disabled={busy}
          >
            Cerrar
          </button>

          {!loading && !error && receiptDocument && (
            <div className='receipt-modal-actions'>
              {/* DESCARGAR */}

              {permissions.canDownload && (
                <button
                  type='button'
                  className='btn btn-primary'
                  onClick={handleDownload}
                  disabled={busy}
                >
                  {activeAction === 'download' ? (
                    <LoaderCircle size={18} className='auth-spinner' />
                  ) : (
                    <Download size={18} />
                  )}
                  Descargar PDF
                </button>
              )}

              {/* IMPRIMIR */}

              {permissions.canPrint && (
                <button
                  type='button'
                  className='btn btn-secondary'
                  onClick={handlePrint}
                  disabled={busy}
                >
                  {activeAction === 'print' ? (
                    <LoaderCircle size={18} className='auth-spinner' />
                  ) : (
                    <Printer size={18} />
                  )}
                  Imprimir
                </button>
              )}

              {/* COMPARTIR */}

              {permissions.canShare && (
                <>
                  <button
                    type='button'
                    className='btn btn-secondary'
                    onClick={handleShare}
                    disabled={busy || preparingFile}
                  >
                    {activeAction === 'share' || preparingFile ? (
                      <LoaderCircle size={18} className='auth-spinner' />
                    ) : (
                      <Share2 size={18} />
                    )}

                    {preparingFile ? 'Preparando PDF...' : 'Compartir PDF'}
                  </button>

                  <button
                    type='button'
                    className='btn receipt-whatsapp-button'
                    onClick={handleWhatsApp}
                    disabled={busy}
                  >
                    <MessageCircle size={18} />
                    WhatsApp
                  </button>
                </>
              )}
            </div>
          )}
        </footer>
      </section>
    </div>
  )
}
