import { Link } from 'react-router-dom'

import { ArrowLeft, Construction, ChevronRight } from 'lucide-react'

import type { LucideIcon } from 'lucide-react'

/* ========================================
   TIPOS
======================================== */

interface PlaceholderPageProps {
  title: string
  description: string
  icon?: LucideIcon
}

/* ========================================
   PÁGINA PROVISIONAL
======================================== */

export default function PlaceholderPage ({
  title,
  description,
  icon: Icon = Construction
}: PlaceholderPageProps) {
  return (
    <section className='placeholder-page'>
      {/* Ruta de navegación */}

      <nav className='page-breadcrumb' aria-label='Ruta de navegación'>
        <Link to='/'>Inicio</Link>

        <ChevronRight size={15} />

        <span aria-current='page'>{title}</span>
      </nav>

      {/* Encabezado de la página */}

      <div className='page-heading'>
        <h1>{title}</h1>

        <p>{description}</p>
      </div>

      {/* Contenido provisional */}

      <div className='card placeholder-card'>
        <div className='placeholder-icon'>
          <Icon size={42} strokeWidth={1.6} />
        </div>

        <h2>{title}</h2>

        <span className='badge badge-warning'>
          <Construction size={14} />
          En desarrollo
        </span>

        <p className='placeholder-description'>
          Estamos preparando las funcionalidades de esta sección. Próximamente
          estará disponible.
        </p>

        <Link to='/' className='btn btn-primary'>
          <ArrowLeft size={18} />
          Volver al inicio
        </Link>
      </div>
    </section>
  )
}
