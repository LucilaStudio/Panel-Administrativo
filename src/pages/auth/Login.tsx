import { useState } from 'react'
import type { FormEvent } from 'react'

import { Link, Navigate } from 'react-router-dom'

import {
  Store,
  Mail,
  LockKeyhole,
  Eye,
  EyeOff,
  LogIn,
  LoaderCircle,
  ShieldCheck,
  AlertCircle,
  Sun,
  Moon
} from 'lucide-react'

import { useAuth } from '../../hooks/useAuth'
import { useTheme } from '../../hooks/useTheme'

import '../../styles/auth.css'

// ==========================================
// PANTALLA DE INICIO DE SESIÓN
// ==========================================

export default function Login () {
  const {
    signIn,
    signOut,
    session,
    loading,
    isAuthenticated,
    isPasswordRecovery,
    profile
  } = useAuth()

  const { theme, toggleTheme } = useTheme()

  // ========================================
  // ESTADOS DEL FORMULARIO
  // ========================================

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')

  const [showPassword, setShowPassword] = useState(false)

  const [submitting, setSubmitting] = useState(false)

  const [error, setError] = useState('')

  // ========================================
  // INICIAR SESIÓN
  // ========================================

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    if (submitting) return

    setError('')

    if (!email.trim() || !password) {
      setError('Completá el correo electrónico y la contraseña.')
      return
    }

    setSubmitting(true)

    try {
      const result = await signIn(email, password)

      if (!result.success) {
        setError(result.error ?? 'No se pudo iniciar sesión.')
      }
    } catch {
      setError('Ocurrió un error. Intentá nuevamente.')
    } finally {
      setSubmitting(false)
    }
  }

  // ========================================
  // REDIRECCIONES
  // ========================================

  if (!loading && session && isPasswordRecovery) {
    return <Navigate to='/restablecer-contrasena' replace />
  }

  if (!loading && !submitting && isAuthenticated) {
    return <Navigate to='/' replace />
  }

  // ========================================
  // PANTALLA DE CARGA
  // ========================================

  if (loading && !submitting) {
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
  // INTERFAZ
  // ========================================

  return (
    <main className='auth-page'>
      {/* CAMBIAR TEMA */}

      <button
        type='button'
        className='auth-theme-toggle'
        onClick={toggleTheme}
        aria-label={
          theme === 'light' ? 'Activar modo oscuro' : 'Activar modo claro'
        }
      >
        {theme === 'light' ? <Moon size={21} /> : <Sun size={21} />}
      </button>

      <div className='auth-container'>
        {/* IDENTIDAD DEL NEGOCIO */}

        <div className='auth-brand'>
          <div className='auth-brand-logo'>
            <Store size={36} />
          </div>

          <h1>Kiosco Lucila</h1>

          <p>Sistema de gestión y administración</p>
        </div>

        {/* TARJETA DE ACCESO */}

        <section className='auth-card'>
          <div className='auth-card-heading'>
            <h2>Iniciar sesión</h2>

            <p>
              Ingresá tus credenciales para acceder al panel administrativo.
            </p>
          </div>

          {/* CUENTA INACTIVA */}

          {!loading && !submitting && session && !isAuthenticated && (
            <div className='auth-error' role='alert'>
              <AlertCircle size={20} />

              <div>
                <span>
                  {profile?.is_active === false
                    ? 'Tu cuenta está inactiva.'
                    : 'No se pudo verificar tu cuenta.'}
                </span>

                <button
                  type='button'
                  className='auth-link'
                  onClick={async () => {
                    const result = await signOut()

                    if (!result.success) {
                      setError(result.error ?? 'No se pudo cerrar la sesión.')
                    }
                  }}
                >
                  Cerrar sesión
                </button>
              </div>
            </div>
          )}

          {/* MENSAJE DE ERROR */}

          {error && (
            <div className='auth-error' role='alert'>
              <AlertCircle size={20} />
              <span>{error}</span>
            </div>
          )}

          {/* FORMULARIO */}

          <form className='auth-form' onSubmit={handleSubmit}>
            {/* CORREO ELECTRÓNICO */}

            <div className='auth-form-group'>
              <label htmlFor='login-email'>Correo electrónico</label>

              <div className='auth-input-wrapper'>
                <Mail size={20} className='auth-input-icon' />

                <input
                  id='login-email'
                  name='email'
                  type='email'
                  placeholder='nombre@correo.com'
                  autoComplete='username'
                  value={email}
                  onChange={event => setEmail(event.target.value)}
                  disabled={submitting}
                  required
                />
              </div>
            </div>

            {/* CONTRASEÑA */}

            <div className='auth-form-group'>
              <label htmlFor='login-password'>Contraseña</label>

              <div className='auth-input-wrapper'>
                <LockKeyhole size={20} className='auth-input-icon' />

                <input
                  id='login-password'
                  name='password'
                  type={showPassword ? 'text' : 'password'}
                  placeholder='Ingresá tu contraseña'
                  autoComplete='current-password'
                  value={password}
                  onChange={event => setPassword(event.target.value)}
                  disabled={submitting}
                  required
                />

                <button
                  type='button'
                  className='auth-password-toggle'
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={
                    showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'
                  }
                  aria-pressed={showPassword}
                >
                  {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                </button>
              </div>
            </div>

            {/* RECUPERAR CONTRASEÑA */}

            <div className='auth-form-options'>
              <Link to='/recuperar-contrasena' className='auth-link'>
                ¿Olvidaste tu contraseña?
              </Link>
            </div>

            {/* BOTÓN DE ACCESO */}

            <button
              type='submit'
              className='btn btn-primary auth-submit'
              disabled={submitting || loading}
            >
              {submitting ? (
                <>
                  <LoaderCircle size={20} className='auth-spinner' />
                  Iniciando sesión...
                </>
              ) : (
                <>
                  <LogIn size={20} />
                  Iniciar sesión
                </>
              )}
            </button>
          </form>

          {/* INFORMACIÓN DE SEGURIDAD */}

          <div className='auth-security'>
            <ShieldCheck size={18} />

            <span>Acceso privado y seguro</span>
          </div>
        </section>

        {/* PIE DE PÁGINA */}

        <footer className='auth-footer'>
          <p>© {new Date().getFullYear()} Kiosco Lucila</p>

          <span>Desarrollado por Lucila Studio</span>
        </footer>
      </div>
    </main>
  )
}
