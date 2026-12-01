import { useState } from 'react'
import type { FormEvent } from 'react'

import { Link } from 'react-router-dom'

import {
  Store,
  LockKeyhole,
  KeyRound,
  Eye,
  EyeOff,
  LoaderCircle,
  AlertCircle,
  CheckCircle2,
  ArrowLeft,
  Save,
  Sun,
  Moon
} from 'lucide-react'

import { useAuth } from '../../hooks/useAuth'
import { useTheme } from '../../hooks/useTheme'

import '../../styles/auth.css'

// ==========================================
// RESTABLECER CONTRASEÑA
// ==========================================

export default function ResetPassword () {
  const { session, loading, isPasswordRecovery, updatePassword, signOut } =
    useAuth()

  const { theme, toggleTheme } = useTheme()

  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')

  const [showPassword, setShowPassword] = useState(false)

  const [showConfirmPassword, setShowConfirmPassword] = useState(false)

  const [submitting, setSubmitting] = useState(false)

  const [success, setSuccess] = useState(false)
  const [error, setError] = useState('')

  // ========================================
  // GUARDAR NUEVA CONTRASEÑA
  // ========================================

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    if (submitting) return

    setError('')

    if (!session || !isPasswordRecovery) {
      setError('La sesión de recuperación no es válida.')
      return
    }

    if (password.length < 12) {
      setError('La contraseña debe tener al menos 12 caracteres.')
      return
    }

    if (new TextEncoder().encode(password).length > 72) {
      setError('La contraseña supera la longitud permitida.')
      return
    }

    if (password !== confirmPassword) {
      setError('Las contraseñas no coinciden.')
      return
    }

    setSubmitting(true)

    try {
      const result = await updatePassword(password)

      if (!result.success) {
        setError(result.error ?? 'No se pudo actualizar la contraseña.')

        return
      }

      setSuccess(true)
      setPassword('')
      setConfirmPassword('')

      const logoutResult = await signOut()

      if (!logoutResult.success) {
        setError(
          'La contraseña se actualizó, pero no se pudo cerrar la sesión.'
        )
      }
    } catch {
      setError('Ocurrió un error. Intentá nuevamente.')
    } finally {
      setSubmitting(false)
    }
  }

  // ========================================
  // PANTALLA DE CARGA
  // ========================================

  if (loading && !submitting && !success) {
    return (
      <div className='auth-loading-screen'>
        <div className='auth-loading-logo'>
          <Store size={32} />
        </div>

        <h2>Kiosco Lucila</h2>

        <LoaderCircle size={28} className='auth-spinner' />

        <p>Verificando enlace de recuperación...</p>
      </div>
    )
  }

  const validRecovery = Boolean(session && isPasswordRecovery)

  // ========================================
  // INTERFAZ
  // ========================================

  return (
    <main className='auth-page'>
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
        <div className='auth-brand'>
          <div className='auth-brand-logo'>
            <Store size={36} />
          </div>

          <h1>Kiosco Lucila</h1>

          <p>Sistema de gestión y administración</p>
        </div>

        <section className='auth-card'>
          {/* MENSAJES DE ERROR */}

          {error && (
            <div className='auth-error' role='alert'>
              <AlertCircle size={20} />
              <span>{error}</span>
            </div>
          )}

          {success ? (
            /* CONTRASEÑA ACTUALIZADA */

            <div className='auth-success-state' role='status'>
              <div className='auth-success-icon'>
                <CheckCircle2 size={42} />
              </div>

              <h2>Contraseña actualizada</h2>

              <p>
                Tu contraseña se modificó correctamente. Ya podés ingresar con
                tus nuevas credenciales.
              </p>

              <Link to='/login' className='btn btn-primary auth-submit'>
                Iniciar sesión
              </Link>
            </div>
          ) : !validRecovery && !submitting ? (
            /* ENLACE INVÁLIDO O VENCIDO */

            <div className='auth-success-state'>
              <div className='auth-denied-icon'>
                <AlertCircle size={40} />
              </div>

              <h2>Enlace no válido</h2>

              <p>
                El enlace de recuperación es inválido o ha vencido. Solicitá uno
                nuevo para continuar.
              </p>

              <Link
                to='/recuperar-contrasena'
                className='btn btn-primary auth-submit'
              >
                Solicitar un nuevo enlace
              </Link>
            </div>
          ) : (
            <>
              <div className='auth-card-heading'>
                <div className='auth-feature-icon'>
                  <KeyRound size={28} />
                </div>

                <h2>Nueva contraseña</h2>

                <p>Creá una nueva contraseña para acceder a tu cuenta.</p>
              </div>

              <form className='auth-form' onSubmit={handleSubmit}>
                {/* NUEVA CONTRASEÑA */}

                <div className='auth-form-group'>
                  <label htmlFor='new-password'>Nueva contraseña</label>

                  <div className='auth-input-wrapper'>
                    <LockKeyhole size={20} className='auth-input-icon' />

                    <input
                      id='new-password'
                      type={showPassword ? 'text' : 'password'}
                      placeholder='Nueva contraseña'
                      autoComplete='new-password'
                      value={password}
                      onChange={event => setPassword(event.target.value)}
                      disabled={submitting}
                      minLength={12}
                      required
                    />

                    <button
                      type='button'
                      className='auth-password-toggle'
                      onClick={() => setShowPassword(!showPassword)}
                      aria-label={
                        showPassword
                          ? 'Ocultar contraseña'
                          : 'Mostrar contraseña'
                      }
                      aria-pressed={showPassword}
                    >
                      {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                    </button>
                  </div>

                  <span className='auth-help-text'>Mínimo 12 caracteres.</span>
                </div>

                {/* CONFIRMAR CONTRASEÑA */}

                <div className='auth-form-group'>
                  <label htmlFor='confirm-password'>Confirmar contraseña</label>

                  <div className='auth-input-wrapper'>
                    <LockKeyhole size={20} className='auth-input-icon' />

                    <input
                      id='confirm-password'
                      type={showConfirmPassword ? 'text' : 'password'}
                      placeholder='Repetí la contraseña'
                      autoComplete='new-password'
                      value={confirmPassword}
                      onChange={event => setConfirmPassword(event.target.value)}
                      disabled={submitting}
                      required
                    />

                    <button
                      type='button'
                      className='auth-password-toggle'
                      onClick={() =>
                        setShowConfirmPassword(!showConfirmPassword)
                      }
                      aria-label={
                        showConfirmPassword
                          ? 'Ocultar contraseña'
                          : 'Mostrar contraseña'
                      }
                      aria-pressed={showConfirmPassword}
                    >
                      {showConfirmPassword ? (
                        <EyeOff size={20} />
                      ) : (
                        <Eye size={20} />
                      )}
                    </button>
                  </div>
                </div>

                {/* BOTÓN GUARDAR */}

                <button
                  type='submit'
                  className='btn btn-primary auth-submit'
                  disabled={submitting}
                >
                  {submitting ? (
                    <>
                      <LoaderCircle size={20} className='auth-spinner' />
                      Guardando contraseña...
                    </>
                  ) : (
                    <>
                      <Save size={20} />
                      Guardar contraseña
                    </>
                  )}
                </button>
              </form>
            </>
          )}

          {!success && !submitting && (
            <div className='auth-back'>
              <Link to='/login' className='auth-link'>
                <ArrowLeft size={18} />
                Volver al inicio de sesión
              </Link>
            </div>
          )}
        </section>

        <footer className='auth-footer'>
          <p>© {new Date().getFullYear()} Kiosco Lucila</p>

          <span>Desarrollado por Lucila Studio</span>
        </footer>
      </div>
    </main>
  )
}
