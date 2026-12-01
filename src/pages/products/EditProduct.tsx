import { useEffect, useRef, useState } from 'react'

import { Link, useNavigate, useParams } from 'react-router-dom'

import {
  Pencil,
  ChevronRight,
  LoaderCircle,
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Package
} from 'lucide-react'

import ProductForm from '../../components/ProductForm'
import { useAuth } from '../../hooks/useAuth'

import { EMPTY_PRODUCT_FORM } from '../../types/product'

import type { Product, ProductFormData, Category } from '../../types/product'

import {
  getProductById,
  getProductCosts,
  getProductCategories,
  getProductImageUrl,
  updateProduct,
  updateProductPrice,
  updateProductStock,
  uploadProductImage,
  getProductError
} from '../../services/products.service'

import '../../styles/products.css'

// ==========================================
// EDITAR PRODUCTO
// ==========================================

export default function EditProduct () {
  const { id } = useParams<{ id: string }>()

  const navigate = useNavigate()

  const { hasPermission } = useAuth()

  const canViewCost = hasPermission('profits.view')

  const canEditPrices = hasPermission('prices.edit')

  const canEditStock = hasPermission('inventory.edit')

  const canEditImage = hasPermission('products.edit')

  // ========================================
  // ESTADOS
  // ========================================

  const [product, setProduct] = useState<Product | null>(null)

  const [form, setForm] = useState<ProductFormData>({
    ...EMPTY_PRODUCT_FORM
  })

  const [originalForm, setOriginalForm] = useState<ProductFormData>({
    ...EMPTY_PRODUCT_FORM
  })

  const [categories, setCategories] = useState<Category[]>([])

  const [imageFile, setImageFile] = useState<File | null>(null)

  const [existingImageUrl, setExistingImageUrl] = useState<string | null>(null)

  const [loading, setLoading] = useState(true)

  const [submitting, setSubmitting] = useState(false)

  const [saved, setSaved] = useState(false)

  const [error, setError] = useState('')

  const [warning, setWarning] = useState('')

  const [costLoaded, setCostLoaded] = useState(false)

  const submittingRef = useRef(false)

  // ========================================
  // CARGAR PRODUCTO
  // ========================================

  useEffect(() => {
    let cancelled = false

    const loadData = async () => {
      setLoading(true)
      setError('')
      setWarning('')
      setSaved(false)
      setProduct(null)
      setImageFile(null)
      setExistingImageUrl(null)
      setCostLoaded(false)

      try {
        if (!id) {
          throw new Error('No se encontró el identificador del producto.')
        }

        const currentProduct = await getProductById(id)

        if (cancelled) return

        const results = await Promise.allSettled([
          getProductCategories(),
          canViewCost ? getProductCosts() : Promise.resolve([]),
          getProductImageUrl(currentProduct.image_url)
        ])

        if (cancelled) return

        const categoryResult = results[0]
        const costResult = results[1]
        const imageResult = results[2]

        let costPrice: number | null = null

        // Cargar categorías.

        if (categoryResult.status === 'fulfilled') {
          setCategories(categoryResult.value)
        }

        // Cargar precio de costo.

        if (canViewCost && costResult.status === 'fulfilled') {
          const cost = costResult.value.find(
            item => item.product_id === currentProduct.id
          )

          if (cost) {
            costPrice = cost.cost_price
            setCostLoaded(true)
          }
        }

        // Cargar imagen.

        if (imageResult.status === 'fulfilled') {
          setExistingImageUrl(imageResult.value)
        }

        if (results.some(result => result.status === 'rejected')) {
          setWarning(
            'No se pudo cargar toda la información complementaria del producto.'
          )
        }

        // Preparar formulario.

        const productForm: ProductFormData = {
          name: currentProduct.name ?? '',

          description: currentProduct.description ?? '',

          barcode: currentProduct.barcode ?? '',

          internal_code: currentProduct.internal_code ?? '',

          brand: currentProduct.brand ?? '',

          category_id: currentProduct.category_id ?? '',

          // Referencia interna para conservar
          // la compatibilidad con Supabase.
          supplier_id: currentProduct.supplier_id ?? '',

          cost_price: costPrice === null ? '' : String(costPrice),

          sale_price:
            currentProduct.sale_price === null
              ? ''
              : String(currentProduct.sale_price),

          stock:
            currentProduct.stock === null ? '' : String(currentProduct.stock),

          minimum_stock:
            currentProduct.minimum_stock === null
              ? ''
              : String(currentProduct.minimum_stock),

          unit: currentProduct.unit ?? '',

          image_url: currentProduct.image_url ?? '',

          notes: ''
        }

        setProduct(currentProduct)

        setForm(productForm)

        setOriginalForm({
          ...productForm
        })
      } catch (loadError) {
        if (!cancelled) {
          setError(getProductError(loadError))
        }
      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    }

    const task = window.setTimeout(() => {
      void loadData()
    }, 0)

    return () => {
      cancelled = true
      window.clearTimeout(task)
    }
  }, [id, canViewCost])

  // ========================================
  // MODIFICAR FORMULARIO
  // ========================================

  const handleChange = (field: keyof ProductFormData, value: string) => {
    setForm(previous => ({
      ...previous,
      [field]: value
    }))
  }

  // ========================================
  // GUARDAR CAMBIOS
  // ========================================

  const handleSubmit = async () => {
    if (!product || submittingRef.current || saved) return

    setError('')
    setWarning('')

    const salePriceChanged = form.sale_price !== originalForm.sale_price

    const costPriceChanged = form.cost_price !== originalForm.cost_price

    const stockChanged = form.stock !== originalForm.stock

    // Actualmente Supabase permite actualizar
    // cantidades, pero no volver el stock a null.

    if (canEditStock && stockChanged && !form.stock.trim()) {
      setError(
        'Por ahora no se puede quitar un stock ya registrado. Ingresá una cantidad o conservá el valor anterior.'
      )

      return
    }

    submittingRef.current = true

    setSubmitting(true)

    const completedSteps: string[] = []

    try {
      let imagePath = form.image_url

      // Subir una nueva imagen, si corresponde.

      if (imageFile && canEditImage) {
        imagePath = await uploadProductImage(product.id, imageFile)

        completedSteps.push('carga de imagen')
      }

      const updatedForm: ProductFormData = {
        ...form,
        image_url: imagePath
      }

      // Guardar información general.

      await updateProduct(product.id, updatedForm)

      completedSteps.push('información general')

      setForm(previous => ({
        ...previous,
        image_url: imagePath
      }))

      setOriginalForm(previous => ({
        ...updatedForm,
        sale_price: previous.sale_price,
        cost_price: previous.cost_price,
        stock: previous.stock
      }))

      setImageFile(null)

      // Actualizar vista previa de la imagen.

      if (imagePath) {
        try {
          const url = await getProductImageUrl(imagePath)

          setExistingImageUrl(url)
        } catch {
          setExistingImageUrl(null)

          setWarning(
            'La imagen se guardó, pero no se pudo cargar su vista previa.'
          )
        }
      } else {
        setExistingImageUrl(null)
      }

      // Actualizar precio de venta.

      if (canEditPrices && salePriceChanged) {
        await updateProductPrice(
          product.id,
          'sale',
          form.sale_price,
          'Edición de producto'
        )

        completedSteps.push('precio de venta')

        setOriginalForm(previous => ({
          ...previous,
          sale_price: form.sale_price
        }))
      }

      // Actualizar precio de costo.

      if (canEditPrices && canViewCost && costLoaded && costPriceChanged) {
        await updateProductPrice(
          product.id,
          'cost',
          form.cost_price,
          'Edición de producto'
        )

        completedSteps.push('precio de costo')

        setOriginalForm(previous => ({
          ...previous,
          cost_price: form.cost_price
        }))
      }

      // Actualizar stock.

      if (canEditStock && stockChanged) {
        await updateProductStock(product.id, form.stock, 'Edición de producto')

        completedSteps.push('stock')

        setOriginalForm(previous => ({
          ...previous,
          stock: form.stock
        }))
      }

      setSaved(true)

      window.scrollTo({
        top: 0,
        behavior: 'smooth'
      })
    } catch (submitError) {
      setError(getProductError(submitError))

      if (completedSteps.length > 0) {
        setWarning(
          `La operación quedó incompleta. Pasos realizados: ${completedSteps.join(
            ', '
          )}. Revisá los cambios antes de volver a guardar.`
        )
      }
    } finally {
      submittingRef.current = false
      setSubmitting(false)
    }
  }

  // ========================================
  // CANCELAR EDICIÓN
  // ========================================

  const handleCancel = () => {
    const hasChanges =
      JSON.stringify(form) !== JSON.stringify(originalForm) ||
      imageFile !== null

    if (hasChanges) {
      const confirmed = window.confirm(
        'Tenés cambios sin guardar. ¿Querés salir igualmente?'
      )

      if (!confirmed) return
    }

    navigate('/productos')
  }

  // ========================================
  // INTERFAZ
  // ========================================

  return (
    <section className='products-page'>
      {/* RUTA DE NAVEGACIÓN */}

      <nav className='page-breadcrumb' aria-label='Ruta de navegación'>
        <Link to='/'>Inicio</Link>

        <ChevronRight size={15} />

        <Link to='/productos'>Productos</Link>

        <ChevronRight size={15} />

        <span aria-current='page'>Editar producto</span>
      </nav>

      {/* ENCABEZADO */}

      <div className='products-page-toolbar'>
        <div className='products-page-heading'>
          <div className='products-heading-icon'>
            <Pencil size={28} />
          </div>

          <div className='page-heading'>
            <h1>Editar producto</h1>

            <p>Modificá la información del producto seleccionado.</p>
          </div>
        </div>

        <button
          type='button'
          className='btn btn-secondary'
          disabled={submitting}
          onClick={handleCancel}
        >
          <ArrowLeft size={18} />
          Volver a productos
        </button>
      </div>

      {/* ESTADO DE CARGA */}

      {loading ? (
        <div className='card products-loading'>
          <LoaderCircle size={30} className='auth-spinner' />

          <p>Cargando producto...</p>
        </div>
      ) : !product ? (
        /* PRODUCTO NO ENCONTRADO */

        <div className='card products-empty'>
          <AlertCircle size={42} />

          <h2>No se pudo cargar el producto</h2>

          <p>{error || 'El producto no existe o no está disponible.'}</p>

          <Link to='/productos' className='btn btn-primary'>
            <ArrowLeft size={18} />
            Volver a productos
          </Link>
        </div>
      ) : saved ? (
        /* CAMBIOS GUARDADOS */

        <section className='card product-created-card'>
          <div className='product-created-icon'>
            <CheckCircle2 size={48} />
          </div>

          <h2>Cambios guardados</h2>

          <p>La información del producto se actualizó correctamente.</p>

          <div className='product-created-details'>
            <Package size={24} />

            <div>
              <strong>{form.name || 'Producto sin nombre'}</strong>

              <span>ID: {product.id}</span>
            </div>
          </div>

          {warning && (
            <div className='alert alert-warning'>
              <AlertCircle size={20} />

              <span>{warning}</span>
            </div>
          )}

          <div className='product-created-actions'>
            <button
              type='button'
              className='btn btn-secondary'
              onClick={() => {
                setSaved(false)
                setError('')
              }}
            >
              <Pencil size={18} />
              Continuar editando
            </button>

            <Link to='/productos' className='btn btn-primary'>
              <Package size={18} />
              Ver productos
            </Link>
          </div>
        </section>
      ) : (
        /* FORMULARIO DE EDICIÓN */

        <>
          <div className='card product-edit-information'>
            <div>
              <span>Producto seleccionado</span>

              <strong>{originalForm.name || 'Producto sin nombre'}</strong>
            </div>

            <span
              className={
                product.is_active
                  ? 'badge badge-success'
                  : 'badge badge-neutral'
              }
            >
              {product.is_active ? 'Activo' : 'Inactivo'}
            </span>
          </div>

          {/* ADVERTENCIA DE PRODUCTO INACTIVO */}

          {!product.is_active && (
            <div className='alert alert-warning'>
              <AlertCircle size={20} />

              <span>
                Este producto está inactivo. Podés modificar su información
                general, pero deberás activarlo para modificar precios y stock.
              </span>
            </div>
          )}

          {/* ADVERTENCIAS */}

          {warning && (
            <div className='alert alert-warning'>
              <AlertCircle size={20} />

              <span>{warning}</span>
            </div>
          )}

          {/* FORMULARIO */}

          <ProductForm
            mode='edit'
            values={form}
            categories={categories}
            imageFile={imageFile}
            existingImageUrl={existingImageUrl}
            submitting={submitting}
            canViewCost={canViewCost && costLoaded}
            canEditPrices={canEditPrices && product.is_active}
            canEditStock={canEditStock && product.is_active}
            canEditImage={canEditImage}
            error={error}
            onChange={handleChange}
            onImageChange={setImageFile}
            onSubmit={handleSubmit}
            onCancel={handleCancel}
          />
        </>
      )}
    </section>
  )
}
