import { useRef, useState } from 'react'

import type { FormEvent } from 'react'

import {
  Package,
  ScanBarcode,
  Camera,
  DollarSign,
  Boxes,
  Save,
  X,
  Info,
  AlertCircle,
  LoaderCircle
} from 'lucide-react'

import BarcodeScanner from './BarcodeScanner'

import { PRODUCT_UNITS, formatProductMeasurement } from '../types/product'

import type { ProductFormData, Category } from '../types/product'

import '../styles/products.css'

// ==========================================
// PROPIEDADES
// ==========================================

interface ProductFormProps {
  mode: 'create' | 'edit'
  values: ProductFormData
  categories: Category[]

  imageFile: File | null
  existingImageUrl?: string | null

  submitting?: boolean

  canViewCost?: boolean
  canEditPrices?: boolean
  canEditStock?: boolean
  canEditImage?: boolean

  error?: string

  onChange: (field: keyof ProductFormData, value: string) => void

  onImageChange: (file: File | null) => void

  onSubmit: () => void | Promise<void>

  onCancel: () => void
}

// ==========================================
// FORMULARIO DE PRODUCTOS
// ==========================================

export default function ProductForm ({
  mode,
  values,
  categories,
  submitting = false,
  canEditPrices = true,
  error = '',
  onChange,
  onSubmit,
  onCancel
}: ProductFormProps) {
  const barcodeInputRef = useRef<HTMLInputElement>(null)

  const [scannerOpen, setScannerOpen] = useState(false)

  const [measurementError, setMeasurementError] = useState('')

  const isEditing = mode === 'edit'

  // ========================================
  // UNIDAD DE MEDIDA
  // ========================================

  const quantityValue = (values.unit_quantity ?? '').trim()

  const normalizedQuantity = quantityValue.replace(',', '.')

  const numericQuantity =
    normalizedQuantity === '' ? null : Number(normalizedQuantity)

  const validQuantity =
    numericQuantity === null ||
    (/^\d+(?:[.,]\d+)?$/.test(quantityValue) &&
      Number.isFinite(numericQuantity) &&
      numericQuantity > 0)

  const measurementPreview = formatProductMeasurement(
    validQuantity ? numericQuantity : null,
    values.unit
  )

  // ========================================
  // CÓDIGO DE BARRAS DETECTADO
  // ========================================

  const handleBarcodeDetected = (barcode: string) => {
    onChange('barcode', barcode)
    setScannerOpen(false)
  }

  // ========================================
  // GUARDAR FORMULARIO
  // ========================================

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    if (submitting) return

    setMeasurementError('')

    if (!validQuantity) {
      setMeasurementError(
        'Ingresá una cantidad numérica mayor a cero o dejá el campo vacío.'
      )

      return
    }

    void onSubmit()
  }

  // ========================================
  // INTERFAZ
  // ========================================

  return (
    <>
      <form className='product-form' onSubmit={handleSubmit}>
        <div className='alert alert-info'>
          <Info size={20} />

          <span>
            Todos los campos son opcionales. El identificador del producto se
            genera automáticamente.
          </span>
        </div>

        {error && (
          <div className='alert alert-danger' role='alert'>
            <AlertCircle size={20} />

            <span>{error}</span>
          </div>
        )}

        <fieldset className='product-form-fieldset' disabled={submitting}>
          {/* =================================
              INFORMACIÓN GENERAL
          ================================= */}

          <section className='card product-form-section'>
            <div className='product-section-heading'>
              <div className='product-section-icon'>
                <Package size={22} />
              </div>

              <div>
                <h2>Información general</h2>

                <p>Datos principales del producto.</p>
              </div>
            </div>

            <div className='product-form-grid'>
              {/* NOMBRE */}

              <div className='form-group product-full-width'>
                <label htmlFor='product-name'>Nombre del producto</label>

                <input
                  id='product-name'
                  type='text'
                  placeholder='Ej. Coca-Cola'
                  value={values.name}
                  onChange={event => onChange('name', event.target.value)}
                />
              </div>

              {/* CATEGORÍA */}

              <div className='form-group'>
                <label htmlFor='product-category'>Categoría</label>

                <select
                  id='product-category'
                  value={values.category_id}
                  onChange={event =>
                    onChange('category_id', event.target.value)
                  }
                >
                  <option value=''>Sin categoría</option>

                  {categories
                    .filter(
                      category =>
                        category.is_active || category.id === values.category_id
                    )
                    .map(category => (
                      <option key={category.id} value={category.id}>
                        {category.name}

                        {!category.is_active ? ' (Inactiva)' : ''}
                      </option>
                    ))}
                </select>
              </div>

              {/* CÓDIGO DE BARRAS */}

              <div className='form-group'>
                <label htmlFor='product-barcode'>Código de barras</label>

                <div className='product-barcode-input'>
                  <input
                    ref={barcodeInputRef}
                    id='product-barcode'
                    type='text'
                    placeholder='Ingresar o escanear'
                    value={values.barcode}
                    autoComplete='off'
                    onChange={event => onChange('barcode', event.target.value)}
                    onKeyDown={event => {
                      if (event.key === 'Enter') {
                        event.preventDefault()

                        barcodeInputRef.current?.select()
                      }
                    }}
                  />

                  {/* LECTOR FÍSICO */}

                  <button
                    type='button'
                    className='btn btn-secondary btn-icon'
                    title='Utilizar lector físico'
                    aria-label='Utilizar lector físico'
                    onClick={() => {
                      barcodeInputRef.current?.focus()

                      barcodeInputRef.current?.select()
                    }}
                  >
                    <ScanBarcode size={21} />
                  </button>

                  {/* ESCÁNER CON CÁMARA */}

                  <button
                    type='button'
                    className='btn btn-primary btn-icon'
                    title='Escanear con cámara'
                    aria-label='Escanear con cámara'
                    onClick={() => setScannerOpen(true)}
                  >
                    <Camera size={20} />
                  </button>
                </div>

                <span className='form-help'>
                  Compatible con lectores físicos que funcionan como teclado.
                </span>
              </div>
            </div>
          </section>

          {/* =================================
              PRECIO DE VENTA
          ================================= */}

          <section className='card product-form-section'>
            <div className='product-section-heading'>
              <div className='product-section-icon'>
                <DollarSign size={22} />
              </div>

              <div>
                <h2>Precio de venta</h2>

                <p>Precio de venta del producto.</p>
              </div>
            </div>

            <div className='product-form-grid'>
              <div className='form-group product-full-width'>
                <label htmlFor='product-sale-price'>Precio de venta</label>

                <div className='product-money-input'>
                  <span>$</span>

                  <input
                    id='product-sale-price'
                    type='number'
                    min='0'
                    step='0.01'
                    inputMode='decimal'
                    placeholder='Sin especificar'
                    value={values.sale_price}
                    disabled={!canEditPrices}
                    onChange={event =>
                      onChange('sale_price', event.target.value)
                    }
                  />
                </div>
              </div>
            </div>

            <p className='form-help'>
              Dejá el campo vacío si todavía no conocés el precio.
            </p>
          </section>

          {/* =================================
              UNIDAD DE MEDIDA
          ================================= */}

          <section className='card product-form-section'>
            <div className='product-section-heading'>
              <div className='product-section-icon'>
                <Boxes size={22} />
              </div>

              <div>
                <h2>Unidad de medida</h2>

                <p>Indicá la cantidad y la presentación del producto.</p>
              </div>
            </div>

            <div className='product-form-grid'>
              {/* CANTIDAD NUMÉRICA */}

              <div className='form-group'>
                <label htmlFor='product-unit-quantity'>
                  Cantidad (opcional)
                </label>

                <input
                  id='product-unit-quantity'
                  type='text'
                  inputMode='decimal'
                  autoComplete='off'
                  placeholder='Ej. 1, 100 o 1,5'
                  value={values.unit_quantity ?? ''}
                  aria-invalid={Boolean(measurementError)}
                  onChange={event => {
                    onChange('unit_quantity', event.target.value)

                    setMeasurementError('')
                  }}
                />

                <span className='form-help'>
                  Podés ingresar números enteros o decimales.
                </span>
              </div>

              {/* UNIDAD DE MEDIDA */}

              <div className='form-group'>
                <label htmlFor='product-unit'>Medida (opcional)</label>

                <input
                  id='product-unit'
                  type='text'
                  list='product-units'
                  autoComplete='off'
                  placeholder='Seleccionar o escribir'
                  value={values.unit}
                  onChange={event => onChange('unit', event.target.value)}
                />

                <datalist id='product-units'>
                  {PRODUCT_UNITS.map(unit => (
                    <option key={unit} value={unit} />
                  ))}
                </datalist>

                <span className='form-help'>
                  Elegí una unidad o escribí una personalizada.
                </span>
              </div>

              {/* ERROR DE CANTIDAD */}

              {measurementError && (
                <div
                  className='alert alert-danger product-full-width'
                  role='alert'
                >
                  <AlertCircle size={20} />

                  <span>{measurementError}</span>
                </div>
              )}

              {/* VISTA PREVIA */}

              {validQuantity && measurementPreview && (
                <div className='product-measurement-preview product-full-width'>
                  <Boxes size={23} />

                  <div>
                    <span>Presentación del producto</span>

                    <strong>{measurementPreview}</strong>
                  </div>
                </div>
              )}
            </div>

            <p className='form-help'>
              Ambos campos son opcionales e independientes. Podés completar uno,
              ambos o dejarlos vacíos. Esta información no representa el stock.
            </p>
          </section>
        </fieldset>

        {/* =================================
            BOTONES DEL FORMULARIO
        ================================= */}

        <div className='card product-form-actions'>
          <button
            type='button'
            className='btn btn-secondary'
            onClick={onCancel}
            disabled={submitting}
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

                {isEditing ? 'Guardar cambios' : 'Guardar producto'}
              </>
            )}
          </button>
        </div>
      </form>

      {/* =================================
          ESCÁNER DE CÓDIGOS DE BARRAS
      ================================= */}

      {scannerOpen && (
        <BarcodeScanner
          onDetected={handleBarcodeDetected}
          onClose={() => setScannerOpen(false)}
        />
      )}
    </>
  )
}
