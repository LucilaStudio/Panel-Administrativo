import { useEffect, useRef, useState } from 'react'

import { Link, useNavigate } from 'react-router-dom'

import {
  PackagePlus,
  ChevronRight,
  CheckCircle2,
  LoaderCircle,
  AlertCircle,
  Plus,
  Package
} from 'lucide-react'

import ProductForm from '../../components/ProductForm'
import { useAuth } from '../../hooks/useAuth'

import { EMPTY_PRODUCT_FORM } from '../../types/product'

import type { ProductFormData, Category } from '../../types/product'

import {
  createProduct,
  updateProduct,
  getProductCategories,
  uploadProductImage,
  getProductError
} from '../../services/products.service'

import '../../styles/products.css'

// ==========================================
// AGREGAR PRODUCTO
// ==========================================

export default function AddProduct () {
  const navigate = useNavigate()

  const { hasPermission } = useAuth()

  const canViewCost = hasPermission('profits.view')

  const canEditProduct = hasPermission('products.edit')

  const canViewProducts = hasPermission('products.view')

  // ========================================
  // ESTADOS
  // ========================================

  const [form, setForm] = useState<ProductFormData>({
    ...EMPTY_PRODUCT_FORM
  })

  const [categories, setCategories] = useState<Category[]>([])

  const [imageFile, setImageFile] = useState<File | null>(null)

  const [loading, setLoading] = useState(true)

  const [submitting, setSubmitting] = useState(false)

  const [error, setError] = useState('')

  const [warning, setWarning] = useState('')

  const [createdId, setCreatedId] = useState<string | null>(null)

  const [createdName, setCreatedName] = useState('')

  const submittingRef = useRef(false)

  // ========================================
  // CARGAR CATEGORÍAS
  // ========================================

  useEffect(() => {
    let cancelled = false

    const loadData = async () => {
      try {
        const categoryData = await getProductCategories()

        if (cancelled) return

        setCategories(categoryData)
      } catch {
        if (!cancelled) {
          setWarning(
            'No se pudieron cargar las categorías. Podés guardar el producto igualmente.'
          )
        }
      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    }

    void loadData()

    return () => {
      cancelled = true
    }
  }, [])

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
  // GUARDAR PRODUCTO
  // ========================================

  const handleSubmit = async () => {
    if (submittingRef.current || createdId) return

    submittingRef.current = true

    setSubmitting(true)
    setError('')
    setWarning('')

    try {
      const productData: ProductFormData = {
        ...form,

        cost_price: canViewCost ? form.cost_price : '',

        supplier_id: '',

        image_url: ''
      }

      // Crear primero el producto para
      // obtener su identificador automático.

      const productId = await createProduct(productData)

      setCreatedId(productId)

      setCreatedName(form.name.trim() || 'Producto sin nombre')

      // Subir y asociar la imagen.

      if (imageFile && canEditProduct) {
        try {
          const imagePath = await uploadProductImage(productId, imageFile)

          await updateProduct(productId, {
            ...productData,
            image_url: imagePath
          })
        } catch {
          setWarning(
            'El producto se guardó correctamente, pero no se pudo asociar la imagen. Podés agregarla desde la edición del producto.'
          )
        }
      }
    } catch (submitError) {
      setError(getProductError(submitError))
    } finally {
      submittingRef.current = false
      setSubmitting(false)
    }
  }

  // ========================================
  // AGREGAR OTRO PRODUCTO
  // ========================================

  const handleAddAnother = () => {
    setForm({
      ...EMPTY_PRODUCT_FORM
    })

    setImageFile(null)
    setCreatedId(null)
    setCreatedName('')
    setError('')
    setWarning('')

    window.scrollTo({
      top: 0,
      behavior: 'smooth'
    })
  }

  // ========================================
  // CANCELAR
  // ========================================

  const handleCancel = () => {
    navigate(canViewProducts ? '/productos' : '/')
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

        {canViewProducts && (
          <>
            <Link to='/productos'>Productos</Link>

            <ChevronRight size={15} />
          </>
        )}

        <span aria-current='page'>Agregar producto</span>
      </nav>

      {/* ENCABEZADO */}

      <div className='products-page-heading'>
        <div className='products-heading-icon'>
          <PackagePlus size={28} />
        </div>

        <div className='page-heading'>
          <h1>Agregar producto</h1>

          <p>Incorporá nuevos productos al sistema de gestión.</p>
        </div>
      </div>

      {/* ESTADO DE CARGA */}

      {loading ? (
        <div className='card products-loading'>
          <LoaderCircle size={30} className='auth-spinner' />

          <p>Cargando formulario...</p>
        </div>
      ) : submitting && createdId ? (
        <div className='card products-loading'>
          <LoaderCircle size={30} className='auth-spinner' />

          <p>Finalizando la carga...</p>
        </div>
      ) : createdId ? (
        /* PRODUCTO GUARDADO */

        <section className='card product-created-card'>
          <div className='product-created-icon'>
            <CheckCircle2 size={48} />
          </div>

          <h2>Producto guardado</h2>

          <p>El producto fue incorporado correctamente al sistema.</p>

          <div className='product-created-details'>
            <Package size={24} />

            <div>
              <strong>{createdName}</strong>

              <span>ID: {createdId}</span>
            </div>
          </div>

          {warning && (
            <div className='alert alert-warning'>
              <AlertCircle size={20} />

              <span>{warning}</span>
            </div>
          )}

          <div className='product-created-actions'>
            {canViewProducts && (
              <Link to='/productos' className='btn btn-secondary'>
                <Package size={18} />
                Ver productos
              </Link>
            )}

            <button
              type='button'
              className='btn btn-primary'
              onClick={handleAddAnother}
            >
              <Plus size={20} />
              Agregar otro producto
            </button>
          </div>
        </section>
      ) : (
        /* FORMULARIO DE PRODUCTO */

        <>
          {warning && (
            <div className='alert alert-warning'>
              <AlertCircle size={20} />

              <span>{warning}</span>
            </div>
          )}

          <ProductForm
            mode='create'
            values={form}
            categories={categories}
            imageFile={imageFile}
            submitting={submitting}
            canViewCost={canViewCost}
            canEditPrices={true}
            canEditStock={true}
            canEditImage={canEditProduct}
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
