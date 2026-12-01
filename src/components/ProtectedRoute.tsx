import type { ReactNode } from 'react'

import { Navigate, Outlet, useLocation } from 'react-router-dom'

import { LoaderCircle, ShieldAlert, Store, LogOut } from 'lucide-react'

import { useAuth } from '../hooks/useAuth'

import '../styles/auth.css'

// ==========================================
// PROPIEDADES
// ==========================================

interface ProtectedRouteProps {
  children?: ReactNode
  permission?: string
  permissions?: string[]
  requireAll?: boolean
  adminOnly?: boolean
}

// ==========================================
// PROTECCIÓN DE RUTAS
// ==========================================

export default function ProtectedRoute ({
  children,
  permission,
  permissions = [],
  requireAll = false,
  adminOnly = false
}: ProtectedRouteProps) {
  const location = useLocation()

  const {
    session,
    loading,
    isAuthenticated,
    isAdmin,
    isPasswordRecovery,
    hasPermission,
    hasAnyPermission,
    hasAllPermissions,
    signOut
  } = useAuth()

  // ========================================
  // PANTALLA DE CARGA
  // ========================================

  if (loading) {
    return (
      <div className='auth-loading-screen'>
        <div className='auth-loading-logo'>
          <Store size={32} />
        </div>

        <h2>Kiosco Lucila</h2>

        <LoaderCircle size={28} className='auth-spinner' />

        <p>Verificando sesión...</p>
      </div>
    )
  }

  // ========================================
  // RECUPERACIÓN DE CONTRASEÑA
  // ========================================

  if (session && isPasswordRecovery) {
    return <Navigate to='/restablecer-contrasena' replace />
  }

  // ========================================
  // USUARIO SIN SESIÓN
  // ========================================

  if (!isAuthenticated) {
    return <Navigate to='/login' replace state={{ from: location }} />
  }

  // ========================================
  // VERIFICAR PERMISOS
  // ========================================

  let authorized = true

  if (adminOnly && !isAdmin) {
    authorized = false
  }

  if (permission && !hasPermission(permission)) {
    authorized = false
  }

  if (permissions.length > 0) {
    const validPermissions = requireAll
      ? hasAllPermissions(permissions)
      : hasAnyPermission(permissions)

    if (!validPermissions) {
      authorized = false
    }
  }

  // ========================================
  // ACCESO DENEGADO
  // ========================================

  if (!authorized) {
    return (
      <section className='auth-access-denied'>
        <div className='auth-denied-card'>
          <div className='auth-denied-icon'>
            <ShieldAlert size={40} />
          </div>

          <h1>Acceso restringido</h1>

          <p>No tenés los permisos necesarios para acceder a esta sección.</p>

          <p>Si necesitás acceder, contactá a la administradora del sistema.</p>

          <div className='auth-denied-actions'>
            {location.pathname !== '/' && <NavigateHomeButton />}

            <button
              type='button'
              className='btn btn-secondary'
              onClick={async () => {
                const result = await signOut()

                if (!result.success) {
                  window.alert(result.error ?? 'No se pudo cerrar la sesión.')
                }
              }}
            >
              <LogOut size={18} />
              Cerrar sesión
            </button>
          </div>
        </div>
      </section>
    )
  }

  // ========================================
  // ACCESO AUTORIZADO
  // ========================================

  return children ?? <Outlet />
}

// ==========================================
// BOTÓN PARA VOLVER AL INICIO
// ==========================================

function NavigateHomeButton () {
  return (
    <a href='/' className='btn btn-primary'>
      Volver al inicio
    </a>
  )
}
