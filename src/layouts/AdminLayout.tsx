import { useEffect, useState } from 'react'

import { Outlet, useNavigate } from 'react-router-dom'

import Sidebar from '../components/Sidebar'
import Header from '../components/Header'

import { useAuth } from '../hooks/useAuth'

export default function AdminLayout () {
  const navigate = useNavigate()

  const { profile, user, signOut } = useAuth()

  // ========================================
  // ESTADO DEL MENÚ LATERAL
  // ========================================

  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    return localStorage.getItem('kiosco-lucila-sidebar-collapsed') === 'true'
  })

  const [mobileOpen, setMobileOpen] = useState(false)

  const [loggingOut, setLoggingOut] = useState(false)

  // ========================================
  // GUARDAR PREFERENCIA DEL MENÚ
  // ========================================

  useEffect(() => {
    localStorage.setItem(
      'kiosco-lucila-sidebar-collapsed',
      String(sidebarCollapsed)
    )
  }, [sidebarCollapsed])

  // ========================================
  // CERRAR MENÚ CON ESCAPE
  // ========================================

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMobileOpen(false)
      }
    }

    window.addEventListener('keydown', handleKeyDown)

    return () => {
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [])

  // ========================================
  // ADAPTACIÓN A PANTALLAS GRANDES
  // ========================================

  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth > 1024) {
        setMobileOpen(false)
      }
    }

    window.addEventListener('resize', handleResize)

    return () => {
      window.removeEventListener('resize', handleResize)
    }
  }, [])

  // ========================================
  // BLOQUEAR SCROLL DEL MENÚ MÓVIL
  // ========================================

  useEffect(() => {
    const previousOverflow = document.body.style.overflow

    if (mobileOpen) {
      document.body.style.overflow = 'hidden'
    }

    return () => {
      document.body.style.overflow = previousOverflow
    }
  }, [mobileOpen])

  // ========================================
  // FUNCIONES DEL MENÚ
  // ========================================

  const handleToggleCollapse = () => {
    setSidebarCollapsed(previous => !previous)
  }

  const handleOpenMobile = () => {
    setMobileOpen(true)
  }

  const handleCloseMobile = () => {
    setMobileOpen(false)
  }

  // ========================================
  // CERRAR SESIÓN
  // ========================================

  const handleLogout = async () => {
    if (loggingOut) return

    setLoggingOut(true)

    try {
      const result = await signOut()

      if (!result.success) {
        window.alert(result.error ?? 'No se pudo cerrar la sesión.')

        return
      }

      setMobileOpen(false)

      navigate('/login', {
        replace: true
      })
    } finally {
      setLoggingOut(false)
    }
  }

  // ========================================
  // INFORMACIÓN REAL DEL USUARIO
  // ========================================

  const userName = profile?.full_name?.trim() || user?.email || 'Usuario'

  const userRole = profile?.role === 'admin' ? 'Administración' : 'Empleado/a'

  // ========================================
  // ESTRUCTURA DEL PANEL
  // ========================================

  return (
    <div
      className={[
        'admin-layout',

        sidebarCollapsed ? 'admin-layout-collapsed' : '',

        mobileOpen ? 'admin-layout-mobile-open' : ''
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <Sidebar
        collapsed={sidebarCollapsed}
        mobileOpen={mobileOpen}
        onToggleCollapse={handleToggleCollapse}
        onCloseMobile={handleCloseMobile}
        onLogout={handleLogout}
      />

      <div className='admin-main'>
        <Header
          onOpenMobile={handleOpenMobile}
          mobileOpen={mobileOpen}
          userName={userName}
          userRole={userRole}
        />

        <main id='main-content' className='admin-content'>
          <Outlet />
        </main>

        <footer className='admin-footer'>
          <span>© {new Date().getFullYear()} Kiosco Lucila</span>

          <span>Desarrollado por Lucila Studio</span>
        </footer>
      </div>
    </div>
  )
}
