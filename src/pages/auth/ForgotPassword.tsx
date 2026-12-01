import { useState } from 'react'
import type { FormEvent } from 'react'

import { Link } from 'react-router-dom'

import {
  Store,
  Mail,
  ArrowLeft,
  Send,
  LoaderCircle,
  AlertCircle,
  CheckCircle2,
  KeyRound,
  Sun,
  Moon
} from 'lucide-react'

import { useAuth } from '../../hooks/useAuth'
import { useTheme } from '../../hooks/useTheme'

import '../../styles/auth.css'

// ==========================================
// RECUPERAR CONTRASEÑA
// ==========================================

export default function ForgotPassword () {
  const { resetPassword } = useAuth()
  const { theme, toggleTheme } = useTheme()

  const [email, setEmail] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [success, setSuccess] = useState(false)
  const [error, setError] = useState('')

  // ========================================
  // ENVIAR SOLICITUD
  // ========================================

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    if (submitting) return

    setError('')

    if (!email.trim()) {
      setError('Ingresá tu correo electrónico.')
      return
    }

    setSubmitting(true)

    try {
      const result = await resetPassword(email)

      if (!result.success) {
        setError(result.error ?? 'No se pudo procesar la solicitud.')

        return
      }

      setSuccess(true)
    } catch {
      setError('Ocurrió un error. Intentá nuevamente.')
    } finally {
      setSubmitting(false)
    }
  }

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
        {/* IDENTIDAD DEL NEGOCIO */}

        <div className='auth-brand'>
          <div className='auth-brand-logo'>
            <Store size={36} />
          </div>

          <h1>Kiosco Lucila</h1>

          <p>Sistema de gestión y administración</p>
        </div>

        <section className='auth-card'>
          {!success ? (
            <>
              {/* ENCABEZADO */}

              <div className='auth-card-heading'>
                <div className='auth-feature-icon'>
                  <KeyRound size={28} />
                </div>

                <h2>Recuperar contraseña</h2>

                <p>
                  Ingresá el correo electrónico asociado a tu cuenta para
                  recibir las instrucciones de recuperación.
                </p>
              </div>

              {/* MENSAJE DE ERROR */}

              {error && (
                <div className='auth-error' role='alert'>
                  <AlertCircle size={20} />
                  <span>{error}</span>
                </div>
              )}

              {/* FORMULARIO */}

              <form className='auth-form' onSubmit={handleSubmit}>
                <div className='auth-form-group'>
                  <label htmlFor='recovery-email'>Correo electrónico</label>

                  <div className='auth-input-wrapper'>
                    <Mail size={20} className='auth-input-icon' />

                    <input
                      id='recovery-email'
                      name='email'
                      type='email'
                      placeholder='nombre@correo.com'
                      autoComplete='email'
                      value={email}
                      onChange={event => setEmail(event.target.value)}
                      disabled={submitting}
                      required
                    />
                  </div>
                </div>

                <button
                  type='submit'
                  className='btn btn-primary auth-submit'
                  disabled={submitting}
                >
                  {submitting ? (
                    <>
                      <LoaderCircle size={20} className='auth-spinner' />
                      Enviando solicitud...
                    </>
                  ) : (
                    <>
                      <Send size={20} />
                      Enviar instrucciones
                    </>
                  )}
                </button>
              </form>
            </>
          ) : (
            /* CONFIRMACIÓN DE SOLICITUD */

            <div className='auth-success-state' role='status'>
              <div className='auth-success-icon'>
                <CheckCircle2 size={42} />
              </div>

              <h2>Solicitud enviada</h2>

              <p>
                Si el correo electrónico está asociado a una cuenta, recibirás
                un enlace para restablecer tu contraseña.
              </p>

              <div className='auth-email-display'>
                <Mail size={18} />
                <span>{email}</span>
              </div>

              <p className='auth-help-text'>
                Revisá también la carpeta de correo no deseado o spam.
              </p>

              <button
                type='button'
                className='btn btn-secondary btn-block'
                onClick={() => {
                  setSuccess(false)
                  setError('')
                }}
              >
                Cambiar correo electrónico
              </button>
            </div>
          )}

          {/* VOLVER AL INICIO DE SESIÓN */}

          <div className='auth-back'>
            <Link to='/login' className='auth-link'>
              <ArrowLeft size={18} />
              Volver al inicio de sesión
            </Link>
          </div>
        </section>

        <footer className='auth-footer'>
          <p>© {new Date().getFullYear()} Kiosco Lucila</p>

          <span>Desarrollado por Lucila Studio</span>
        </footer>
      </div>
    </main>
  )
}
