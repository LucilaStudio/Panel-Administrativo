import { createContext } from 'react'
import type { Session, User } from '@supabase/supabase-js'

// ==========================================
// TIPOS DE USUARIOS
// ==========================================

export type UserRole = 'admin' | 'employee'

export interface UserProfile {
  id: string
  full_name: string | null
  email: string | null
  role: UserRole
  is_active: boolean
  created_at: string
}

export interface UserPermission {
  code: string
  name: string
  module: string
}

// ==========================================
// RESULTADO DE AUTENTICACIÓN
// ==========================================

export interface AuthResult {
  success: boolean
  error?: string
}

// ==========================================
// CONTEXTO DE AUTENTICACIÓN
// ==========================================

export interface AuthContextType {
  user: User | null
  session: Session | null
  profile: UserProfile | null
  permissions: UserPermission[]

  loading: boolean
  isAuthenticated: boolean
  isAdmin: boolean
  isActive: boolean
  isPasswordRecovery: boolean

  signIn: (email: string, password: string) => Promise<AuthResult>

  signOut: () => Promise<AuthResult>

  resetPassword: (email: string) => Promise<AuthResult>

  updatePassword: (password: string) => Promise<AuthResult>

  refreshProfile: () => Promise<void>

  hasPermission: (permission: string) => boolean

  hasAnyPermission: (permissions: string[]) => boolean

  hasAllPermissions: (permissions: string[]) => boolean
}

// ==========================================
// CREACIÓN DEL CONTEXTO
// ==========================================

export const AuthContext = createContext<AuthContextType | undefined>(undefined)
