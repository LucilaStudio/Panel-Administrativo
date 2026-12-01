import { useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'

import { Menu, Sun, Moon, CalendarDays, Clock3 } from 'lucide-react'

import { useTheme } from '../hooks/useTheme'

/* ========================================
   TIPOS
======================================== */

interface HeaderProps {
  onOpenMobile: () => void
  mobileOpen: boolean
  userName?: string
  userRole?: string
}

/* ========================================
   TÍTULOS DE LAS PÁGINAS
======================================== */

const pageTitles: Record<string, string> = {
  '/': 'Inicio',
  '/ventas/nueva': 'Nueva venta',
  '/comprobantes': 'Comprobantes',
  '/productos/nuevo': 'Agregar producto',
  '/productos': 'Productos',
  '/categorias': 'Categorías',
  '/usuarios': 'Usuarios y permisos'
}

/* ========================================
   FORMATO DE FECHA Y HORA
======================================== */

const dateFormatter = new Intl.DateTimeFormat('es-AR', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  timeZone: 'America/Argentina/Buenos_Aires'
})

const timeFormatter = new Intl.DateTimeFormat('es-AR', {
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
  timeZone: 'America/Argentina/Buenos_Aires'
})

/* ========================================
   FUNCIONES AUXILIARES
======================================== */

function capitalize (text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1)
}

function getPageTitle (pathname: string): string {
  const cleanPath = pathname.replace(/\/+$/, '') || '/'

  if (/^\/productos\/[^/]+\/editar$/.test(cleanPath)) {
    return 'Editar producto'
  }

  return pageTitles[cleanPath] || 'Panel administrativo'
}

/* ========================================
   COMPONENTE HEADER
======================================== */

export default function Header ({
  onOpenMobile,
  mobileOpen,
  userName = 'Lucila',
  userRole = 'Administradora'
}: HeaderProps) {
  const location = useLocation()

  const { theme, toggleTheme } = useTheme()

  const [currentDate, setCurrentDate] = useState(() => new Date())

  /* ========================================
     ACTUALIZAR FECHA Y HORA
  ======================================== */

  useEffect(() => {
    const interval = window.setInterval(() => {
      setCurrentDate(new Date())
    }, 1000)

    return () => {
      window.clearInterval(interval)
    }
  }, [])

  /* ========================================
     DATOS DEL ENCABEZADO
  ======================================== */

  const pageTitle = getPageTitle(location.pathname)

  const initials =
    userName
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map(word => word.charAt(0))
      .join('')
      .toUpperCase() || 'U'

  const formattedDate = capitalize(dateFormatter.format(currentDate))

  const formattedTime = timeFormatter.format(currentDate)

  /* ========================================
     INTERFAZ
  ======================================== */

  return (
    <header className='admin-header'>
      {/* PARTE IZQUIERDA */}

      <div className='header-left'>
        <button
          type='button'
          className='header-menu-button btn-icon'
          onClick={onOpenMobile}
          aria-label='Abrir menú lateral'
          aria-expanded={mobileOpen}
          aria-controls='admin-sidebar'
        >
          <Menu size={24} />
        </button>

        <div className='header-page-info'>
          <span className='header-page-title'>{pageTitle}</span>

          <span className='header-page-subtitle'>Panel administrativo</span>
        </div>
      </div>

      {/* PARTE DERECHA */}

      <div className='header-right'>
        {/* FECHA Y HORA */}

        <div className='header-datetime'>
          <div className='header-date'>
            <CalendarDays size={16} />

            <span>{formattedDate}</span>
          </div>

          <div className='header-time'>
            <Clock3 size={15} />

            <span>{formattedTime} hs</span>
          </div>
        </div>

        <div className='header-divider' />

        {/* MODO CLARO Y OSCURO */}

        <button
          type='button'
          className='header-theme-button btn-icon'
          onClick={toggleTheme}
          title={
            theme === 'light' ? 'Activar modo oscuro' : 'Activar modo claro'
          }
          aria-label={
            theme === 'light' ? 'Activar modo oscuro' : 'Activar modo claro'
          }
        >
          {theme === 'light' ? (
            <Moon size={21} strokeWidth={1.8} />
          ) : (
            <Sun size={21} strokeWidth={1.8} />
          )}
        </button>

        <div className='header-divider' />

        {/* USUARIO ACTUAL */}

        <div className='header-user'>
          <div className='header-user-avatar'>{initials}</div>

          <div className='header-user-info'>
            <span className='header-user-name'>{userName}</span>

            <span className='header-user-role'>{userRole}</span>
          </div>
        </div>
      </div>
    </header>
  )
}
