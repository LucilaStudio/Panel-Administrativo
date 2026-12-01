import { useEffect, useRef, useState } from 'react'

import type { FormEvent, ChangeEvent } from 'react'

import {
  Package,
  ScanBarcode,
  Camera,
  DollarSign,
  Boxes,
  ImagePlus,
  ImageOff,
  FileText,
  Save,
  X,
  Info,
  AlertCircle,
  LoaderCircle,
  Trash2
} from 'lucide-react'

import BarcodeScanner from './BarcodeScanner'

import { PRODUCT_UNITS } from '../types/product'

import type { ProductFormData, Category } from '../types/product'

import {
  validateProductImage,
  getProductError
} from '../services/products.service'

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
  imageFile,
  existingImageUrl = null,
  submitting = false,
  canViewCost = true,
  canEditPrices = true,
  canEditStock = true,
  canEditImage = true,
  error = '',
  onChange,
  onImageChange,
  onSubmit,
  onCancel
}: ProductFormProps) {
  const fileInputRef = useRef<HTMLInputElement>(null)

  const barcodeInputRef = useRef<HTMLInputElement>(null)

  const [scannerOpen, setScannerOpen] = useState(false)

  const [imagePreview, setImagePreview] = useState<string | null>(null)

  const [imageError, setImageError] = useState('')

  // ========================================
  // VISTA PREVIA DE IMAGEN
  // ========================================

  useEffect(() => {
    if (!imageFile) return

    const url = URL.createObjectURL(imageFile)

    setImagePreview(url)

    return () => {
      URL.revokeObjectURL(url)
    }
  }, [imageFile])

  const preview = imageFile
    ? imagePreview
    : values.image_url
    ? existingImageUrl
    : null

  // ========================================
  // SELECCIONAR IMAGEN
  // ========================================

  const handleImageChange = (event: ChangeEvent<HTMLInputElement>) => {
    setImageError('')

    const file = event.target.files?.[0]

    if (!file) return

    try {
      validateProductImage(file)

      onImageChange(file)
    } catch (validationError) {
      setImageError(getProductError(validationError))
    } finally {
      event.target.value = ''
    }
  }

  // ========================================
  // QUITAR IMAGEN
  // ========================================

  const handleRemoveImage = () => {
    onImageChange(null)
    onChange('image_url', '')
    setImagePreview(null)
    setImageError('')

    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }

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
          {/* INFORMACIÓN GENERAL */}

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
                  placeholder='Ej. Coca-Cola 500 ml'
                  value={values.name}
                  onChange={event => onChange('name', event.target.value)}
                />
              </div>

              {/* DESCRIPCIÓN */}

              <div className='form-group product-full-width'>
                <label htmlFor='product-description'>Descripción</label>

                <textarea
                  id='product-description'
                  rows={3}
                  placeholder='Descripción del producto'
                  value={values.description}
                  onChange={event =>
                    onChange('description', event.target.value)
                  }
                />
              </div>

              {/* MARCA */}

              <div className='form-group'>
                <label htmlFor='product-brand'>Marca</label>

                <input
                  id='product-brand'
                  type='text'
                  placeholder='Marca del producto'
                  value={values.brand}
                  onChange={event => onChange('brand', event.target.value)}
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

              {/* CÓDIGO INTERNO */}

              <div className='form-group'>
                <label htmlFor='product-internal-code'>Código interno</label>

                <input
                  id='product-internal-code'
                  type='text'
                  placeholder='Código opcional'
                  value={values.internal_code}
                  onChange={event =>
                    onChange('internal_code', event.target.value)
                  }
                />
              </div>
            </div>
          </section>

          {/* PRECIOS */}

          <section className='card product-form-section'>
            <div className='product-section-heading'>
              <div className='product-section-icon'>
                <DollarSign size={22} />
              </div>

              <div>
                <h2>Precios</h2>
                <p>Valores de compra y venta.</p>
              </div>
            </div>

            <div className='product-form-grid'>
              {/* PRECIO DE COSTO */}

              {canViewCost && (
                <div className='form-group'>
                  <label htmlFor='product-cost'>Precio de costo</label>

                  <div className='product-money-input'>
                    <span>$</span>

                    <input
                      id='product-cost'
                      type='number'
                      min='0'
                      step='0.01'
                      inputMode='decimal'
                      placeholder='Sin especificar'
                      value={values.cost_price}
                      disabled={!canEditPrices}
                      onChange={event =>
                        onChange('cost_price', event.target.value)
                      }
                    />
                  </div>
                </div>
              )}

              {/* PRECIO DE VENTA */}

              <div className='form-group'>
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

          {/* STOCK E INVENTARIO */}

          <section className='card product-form-section'>
            <div className='product-section-heading'>
              <div className='product-section-icon'>
                <Boxes size={22} />
              </div>

              <div>
                <h2>Stock e inventario</h2>
                <p>Cantidades y unidades de medida.</p>
              </div>
            </div>

            <div className='product-form-grid'>
              {/* STOCK */}

              <div className='form-group'>
                <label htmlFor='product-stock'>
                  {mode === 'create' ? 'Stock inicial' : 'Stock actual'}
                </label>

                <input
                  id='product-stock'
                  type='number'
                  step='0.001'
                  inputMode='decimal'
                  placeholder='Sin especificar'
                  value={values.stock}
                  disabled={!canEditStock}
                  onChange={event => onChange('stock', event.target.value)}
                />
              </div>

              {/* STOCK MÍNIMO */}

              <div className='form-group'>
                <label htmlFor='product-minimum-stock'>Stock mínimo</label>

                <input
                  id='product-minimum-stock'
                  type='number'
                  min='0'
                  step='0.001'
                  inputMode='decimal'
                  placeholder='Sin especificar'
                  value={values.minimum_stock}
                  onChange={event =>
                    onChange('minimum_stock', event.target.value)
                  }
                />
              </div>

              {/* UNIDAD DE MEDIDA */}

              <div className='form-group product-full-width'>
                <label htmlFor='product-unit'>Unidad de medida</label>

                <input
                  id='product-unit'
                  type='text'
                  list='product-units'
                  placeholder='Unidad, kg, litros...'
                  value={values.unit}
                  onChange={event => onChange('unit', event.target.value)}
                />

                <datalist id='product-units'>
                  {PRODUCT_UNITS.map(unit => (
                    <option key={unit} value={unit} />
                  ))}
                </datalist>
              </div>
            </div>
          </section>

          {/* IMAGEN DEL PRODUCTO */}

          <section className='card product-form-section'>
            <div className='product-section-heading'>
              <div className='product-section-icon'>
                <ImagePlus size={22} />
              </div>

              <div>
                <h2>Imagen del producto</h2>
                <p>Agregá una fotografía opcional.</p>
              </div>
            </div>

            <input
              ref={fileInputRef}
              type='file'
              accept='image/jpeg,image/png,image/webp'
              onChange={handleImageChange}
              disabled={!canEditImage}
              hidden
            />

            {preview ? (
              <div className='product-image-preview'>
                <img src={preview} alt='Vista previa del producto' />

                {canEditImage && (
                  <div className='product-image-actions'>
                    <button
                      type='button'
                      className='btn btn-secondary'
                      onClick={() => fileInputRef.current?.click()}
                    >
                      <ImagePlus size={18} />
                      Cambiar imagen
                    </button>

                    <button
                      type='button'
                      className='btn btn-danger'
                      onClick={handleRemoveImage}
                    >
                      <Trash2 size={18} />
                      Quitar imagen
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <button
                type='button'
                className='product-image-upload'
                disabled={!canEditImage}
                onClick={() => fileInputRef.current?.click()}
              >
                {canEditImage ? (
                  <ImagePlus size={38} />
                ) : (
                  <ImageOff size={38} />
                )}

                <strong>
                  {canEditImage
                    ? 'Seleccionar imagen'
                    : 'Sin imagen disponible'}
                </strong>

                <span>JPG, PNG o WEBP · Máximo 5 MB</span>
              </button>
            )}

            {imageError && (
              <div className='alert alert-danger' role='alert'>
                <AlertCircle size={18} />
                <span>{imageError}</span>
              </div>
            )}
          </section>

          {/* OBSERVACIONES */}

          {mode === 'create' && (
            <section className='card product-form-section'>
              <div className='product-section-heading'>
                <div className='product-section-icon'>
                  <FileText size={22} />
                </div>

                <div>
                  <h2>Observaciones adicionales</h2>
                  <p>Información interna del producto.</p>
                </div>
              </div>

              <div className='form-group'>
                <label htmlFor='product-notes'>Observaciones</label>

                <textarea
                  id='product-notes'
                  rows={4}
                  placeholder='Información adicional...'
                  value={values.notes}
                  onChange={event => onChange('notes', event.target.value)}
                />
              </div>
            </section>
          )}
        </fieldset>

        {/* BOTONES DEL FORMULARIO */}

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

                {mode === 'create' ? 'Guardar producto' : 'Guardar cambios'}
              </>
            )}
          </button>
        </div>
      </form>

      {/* ESCÁNER DE CÓDIGOS DE BARRAS */}

      {scannerOpen && (
        <BarcodeScanner
          onDetected={handleBarcodeDetected}
          onClose={() => setScannerOpen(false)}
        />
      )}
    </>
  )
}
