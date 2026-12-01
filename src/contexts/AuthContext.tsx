import { useCallback, useEffect, useRef, useState } from 'react'

import type { ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'

import { supabase } from '../lib/supabase'
import { AuthContext } from './auth-context'

import type { AuthResult, UserProfile, UserPermission } from './auth-context'

// ==========================================
// PROPIEDADES DEL PROVIDER
// ==========================================

interface AuthProviderProps {
  children: ReactNode
}

// ==========================================
// PROVIDER DE AUTENTICACIÓN
// ==========================================

export function AuthProvider ({ children }: AuthProviderProps) {
  const [session, setSession] = useState<Session | null>(null)

  const [profile, setProfile] = useState<UserProfile | null>(null)

  const [permissions, setPermissions] = useState<UserPermission[]>([])

  const [loading, setLoading] = useState(true)

  const [isPasswordRecovery, setIsPasswordRecovery] = useState(false)

  const requestId = useRef(0)

  // ========================================
  // LIMPIAR INFORMACIÓN DEL USUARIO
  // ========================================

  const clearProfile = useCallback(() => {
    setProfile(null)
    setPermissions([])
  }, [])

  // ========================================
  // CARGAR PERFIL Y PERMISOS
  // ========================================

  const loadProfile = useCallback(
    async (currentSession: Session | null) => {
      const currentRequest = ++requestId.current

      setLoading(true)
      clearProfile()

      try {
        if (!currentSession?.user) {
          return
        }

        const { data: account, error: accountError } = await supabase.rpc(
          'get_my_account_status'
        )

        if (currentRequest !== requestId.current) {
          return
        }

        if (accountError) {
          throw accountError
        }

        if (
          !account ||
          account.has_profile === false ||
          account.id !== currentSession.user.id
        ) {
          return
        }

        if (account.role !== 'admin' && account.role !== 'employee') {
          return
        }

        const userProfile: UserProfile = {
          id: account.id,
          full_name: account.full_name ?? null,
          email: account.email ?? null,
          role: account.role,
          is_active: account.is_active === true,
          created_at: account.created_at
        }

        // Las cuentas inactivas no reciben permisos.

        if (!userProfile.is_active) {
          setProfile(userProfile)
          return
        }

        const { data: userPermissions, error: permissionsError } =
          await supabase.rpc('get_my_permissions')

        if (currentRequest !== requestId.current) {
          return
        }

        if (permissionsError) {
          throw permissionsError
        }

        setProfile(userProfile)

        setPermissions((userPermissions ?? []) as UserPermission[])
      } catch {
        if (currentRequest === requestId.current) {
          clearProfile()

          console.error('No se pudo cargar el perfil del usuario.')
        }
      } finally {
        if (currentRequest === requestId.current) {
          setLoading(false)
        }
      }
    },
    [clearProfile]
  )

  // ========================================
  // ESCUCHAR CAMBIOS DE AUTENTICACIÓN
  // ========================================

  useEffect(() => {
    let mounted = true

    let pendingTask: ReturnType<typeof setTimeout> | undefined

    const {
      data: { subscription }
    } = supabase.auth.onAuthStateChange((event, currentSession) => {
      if (!mounted) return

      requestId.current += 1

      if (pendingTask !== undefined) {
        clearTimeout(pendingTask)
      }

      setSession(currentSession)

      if (event === 'PASSWORD_RECOVERY') {
        setIsPasswordRecovery(true)
      }

      if (event === 'SIGNED_OUT') {
        setIsPasswordRecovery(false)
      }

      if (!currentSession) {
        clearProfile()
        setLoading(false)
        return
      }

      setLoading(true)

      // Ejecutar consultas fuera del callback
      // de autenticación de Supabase.

      pendingTask = setTimeout(() => {
        if (mounted) {
          void loadProfile(currentSession)
        }
      }, 0)
    })

    return () => {
      mounted = false
      requestId.current += 1

      if (pendingTask !== undefined) {
        clearTimeout(pendingTask)
      }

      subscription.unsubscribe()
    }
  }, [loadProfile, clearProfile])

  // ========================================
  // INICIAR SESIÓN
  // ========================================

  const signIn = async (
    email: string,
    password: string
  ): Promise<AuthResult> => {
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim().toLowerCase(),
        password
      })

      if (error || !data.session) {
        return {
          success: false,
          error: 'No se pudo iniciar sesión. Verificá tus credenciales.'
        }
      }

      const { data: account, error: accountError } = await supabase.rpc(
        'get_my_account_status'
      )

      if (
        accountError ||
        !account ||
        account.has_profile === false ||
        account.id !== data.user?.id ||
        account.is_active !== true
      ) {
        await supabase.auth.signOut({
          scope: 'local'
        })

        return {
          success: false,
          error: accountError
            ? 'No se pudo verificar tu cuenta.'
            : 'Tu cuenta está inactiva. Contactá a la administradora.'
        }
      }

      return {
        success: true
      }
    } catch {
      return {
        success: false,
        error: 'Ocurrió un error al iniciar sesión.'
      }
    }
  }

  // ========================================
  // CERRAR SESIÓN
  // ========================================

  const signOut = async (): Promise<AuthResult> => {
    try {
      const { error } = await supabase.auth.signOut({
        scope: 'local'
      })

      if (error) {
        return {
          success: false,
          error: 'No se pudo cerrar la sesión.'
        }
      }

      requestId.current += 1

      setSession(null)
      setIsPasswordRecovery(false)
      clearProfile()
      setLoading(false)

      return {
        success: true
      }
    } catch {
      return {
        success: false,
        error: 'Ocurrió un error al cerrar sesión.'
      }
    }
  }

  // ========================================
  // RECUPERAR CONTRASEÑA
  // ========================================

  const resetPassword = async (email: string): Promise<AuthResult> => {
    try {
      const redirectTo = `${window.location.origin}/restablecer-contrasena`

      const { error } = await supabase.auth.resetPasswordForEmail(
        email.trim().toLowerCase(),
        {
          redirectTo
        }
      )

      if (error) {
        return {
          success: false,
          error: 'No se pudo procesar la solicitud. Intentá nuevamente.'
        }
      }

      return {
        success: true
      }
    } catch {
      return {
        success: false,
        error: 'Ocurrió un error al solicitar la recuperación.'
      }
    }
  }

  // ========================================
  // ACTUALIZAR CONTRASEÑA
  // ========================================

  const updatePassword = async (password: string): Promise<AuthResult> => {
    if (!session) {
      return {
        success: false,
        error: 'La sesión de recuperación no es válida.'
      }
    }

    if (
      password.length < 12 ||
      new TextEncoder().encode(password).length > 72
    ) {
      return {
        success: false,
        error:
          'La contraseña debe tener al menos 12 caracteres y no superar los 72 bytes.'
      }
    }

    try {
      const { error } = await supabase.auth.updateUser({
        password
      })

      if (error) {
        return {
          success: false,
          error: 'No se pudo actualizar la contraseña.'
        }
      }

      setIsPasswordRecovery(false)

      return {
        success: true
      }
    } catch {
      return {
        success: false,
        error: 'Ocurrió un error al actualizar la contraseña.'
      }
    }
  }

  // ========================================
  // ACTUALIZAR PERFIL Y PERMISOS
  // ========================================

  const refreshProfile = async () => {
    await loadProfile(session)
  }

  // ========================================
  // ESTADO DEL USUARIO
  // ========================================

  const isActive = profile?.is_active === true

  const isAuthenticated = Boolean(
    session && profile && isActive && session.user.id === profile.id
  )

  const isAdmin = isAuthenticated && profile?.role === 'admin'

  // ========================================
  // VERIFICACIÓN DE PERMISOS
  // ========================================

  const hasPermission = (permission: string): boolean => {
    if (!isAuthenticated || isPasswordRecovery) return false

    if (isAdmin) return true

    return permissions.some(item => item.code === permission)
  }

  const hasAnyPermission = (permissionList: string[]): boolean => {
    return permissionList.some(permission => hasPermission(permission))
  }

  const hasAllPermissions = (permissionList: string[]): boolean => {
    if (!isAuthenticated || isPasswordRecovery) return false

    return permissionList.every(permission => hasPermission(permission))
  }

  // ========================================
  // PROVEER CONTEXTO
  // ========================================

  return (
    <AuthContext.Provider
      value={{
        user: session?.user ?? null,
        session,
        profile,
        permissions,

        loading,
        isAuthenticated,
        isAdmin,
        isActive,
        isPasswordRecovery,

        signIn,
        signOut,
        resetPassword,
        updatePassword,
        refreshProfile,

        hasPermission,
        hasAnyPermission,
        hasAllPermissions
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}
