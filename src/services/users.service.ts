import { supabase } from '../lib/supabase'

import type {
  SystemUser,
  SystemPermission,
  UserPermission,
  CreateUserFormData,
  EditUserFormData,
  UserFilters,
  UserSummary
} from '../types/user'

import {
  AVAILABLE_PERMISSION_CODES,
  DEFAULT_EMPLOYEE_PERMISSIONS,
  MIN_USER_PASSWORD_LENGTH,
  MAX_USER_PASSWORD_BYTES
} from '../types/user'
/* ========================================
   TIPOS INTERNOS
======================================== */

interface CreateEmployeeResponse {
  success: boolean
  message?: string
  error?: string
  employee?: {
    id: string
    full_name: string
    email: string
    role: 'employee'
    is_active: boolean
  }
}

/* ========================================
   OBTENER USUARIOS
======================================== */

export async function getUsers (): Promise<SystemUser[]> {
  const { data, error } = await supabase.rpc('get_users')

  if (error) {
    throw error
  }

  return (data ?? []) as SystemUser[]
}

/* ========================================
   OBTENER PERMISOS DISPONIBLES
======================================== */

export async function getAvailablePermissions (): Promise<SystemPermission[]> {
  const { data, error } = await supabase.rpc('get_available_permissions')

  if (error) {
    throw error
  }

  return ((data ?? []) as SystemPermission[]).filter(permission =>
    AVAILABLE_PERMISSION_CODES.includes(permission.code)
  )
}

/* ========================================
   OBTENER PERMISOS DE UN USUARIO
======================================== */

export async function getUserPermissions (
  userId: string
): Promise<UserPermission[]> {
  if (!userId.trim()) {
    throw new Error('El usuario seleccionado no es válido.')
  }

  const { data, error } = await supabase.rpc('get_user_permissions', {
    p_user_id: userId
  })

  if (error) {
    throw error
  }

  return (data ?? []) as UserPermission[]
}

/* ========================================
   NORMALIZAR PERMISOS
======================================== */

export function normalizePermissions (permissions: string[]): string[] {
  return [
    ...new Set(
      permissions.filter(code => AVAILABLE_PERMISSION_CODES.includes(code))
    )
  ]
}

/* ========================================
   VALIDAR NUEVO USUARIO
======================================== */

export function validateCreateUser (form: CreateUserFormData): void {
  const fullName = form.full_name.trim()

  const email = form.email.trim().toLowerCase()

  const password = form.password

  if (!fullName) {
    throw new Error('Ingresá el nombre completo del empleado.')
  }

  if (fullName.length > 120) {
    throw new Error('El nombre no puede superar los 120 caracteres.')
  }

  if (!email) {
    throw new Error('Ingresá un correo electrónico.')
  }

  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

  if (!emailPattern.test(email)) {
    throw new Error('Ingresá un correo electrónico válido.')
  }

  if (password.length < MIN_USER_PASSWORD_LENGTH) {
    throw new Error(
      `La contraseña debe tener al menos ${MIN_USER_PASSWORD_LENGTH} caracteres.`
    )
  }

  const passwordBytes = new TextEncoder().encode(password).length

  if (passwordBytes > MAX_USER_PASSWORD_BYTES) {
    throw new Error('La contraseña es demasiado larga.')
  }
}

/* ========================================
   VALIDAR EDICIÓN DE USUARIO
======================================== */

export function validateEditUser (form: EditUserFormData): void {
  const fullName = form.full_name.trim()

  if (!fullName) {
    throw new Error('Ingresá el nombre completo del empleado.')
  }

  if (fullName.length > 120) {
    throw new Error('El nombre no puede superar los 120 caracteres.')
  }
}

/* ========================================
   ASIGNAR PERMISOS
======================================== */

export async function setUserPermissions (
  userId: string,
  permissions: string[]
): Promise<void> {
  if (!userId.trim()) {
    throw new Error('El usuario seleccionado no es válido.')
  }

  const selectedPermissions = normalizePermissions(permissions)

  /*
    Conservamos los permisos existentes que no aparecen
    en la interfaz actual.
  */

  const currentPermissions = await getUserPermissions(userId)

  const hiddenPermissions = currentPermissions
    .filter(
      permission =>
        permission.is_granted &&
        !AVAILABLE_PERMISSION_CODES.includes(permission.code)
    )
    .map(permission => permission.code)

  const finalPermissions = [
    ...new Set([...selectedPermissions, ...hiddenPermissions])
  ]

  const { error } = await supabase.rpc('set_user_permissions', {
    p_user_id: userId,
    p_permission_codes: finalPermissions
  })

  if (error) {
    throw error
  }
}

/* ========================================
   ACTIVAR O DESACTIVAR EMPLEADO
======================================== */

export async function setEmployeeStatus (
  userId: string,
  isActive: boolean
): Promise<void> {
  if (!userId.trim()) {
    throw new Error('El usuario seleccionado no es válido.')
  }

  const { error } = await supabase.rpc('set_employee_status', {
    p_user_id: userId,
    p_is_active: isActive
  })

  if (error) {
    throw error
  }
}

/* ========================================
   CREAR EMPLEADO
======================================== */

export async function createEmployee (
  form: CreateUserFormData
): Promise<string> {
  validateCreateUser(form)

  const {
    data: { session },
    error: sessionError
  } = await supabase.auth.getSession()

  if (sessionError) {
    throw sessionError
  }

  if (!session) {
    throw new Error('Tu sesión ha finalizado. Volvé a iniciar sesión.')
  }

  /*
    La cuenta se crea mediante la Edge Function.
    No utilizamos signUp para evitar reemplazar
    la sesión del administrador.
  */

  const { data, error } =
    await supabase.functions.invoke<CreateEmployeeResponse>('create-employee', {
      headers: {
        Authorization: `Bearer ${session.access_token}`
      },
      body: {
        full_name: form.full_name.trim(),
        email: form.email.trim().toLowerCase(),
        password: form.password
      }
    })

  if (error) {
    let serverMessage = ''

    if (error.context && typeof error.context.json === 'function') {
      try {
        const response = await error.context.json()

        if (typeof response?.error === 'string') {
          serverMessage = response.error
        }
      } catch {
        // Utilizamos el error original si no hay respuesta JSON.
      }
    }

    if (serverMessage) {
      throw new Error(serverMessage)
    }

    throw error
  }

  if (!data?.success || !data.employee?.id) {
    throw new Error(data?.error || 'No se pudo crear el empleado.')
  }

  const userId = data.employee.id

  /*
    La cuenta se crea inicialmente inactiva.
    Primero asignamos los permisos y después la activamos.
  */

  try {
    await setUserPermissions(userId, DEFAULT_EMPLOYEE_PERMISSIONS)

    await setEmployeeStatus(userId, true)
  } catch (error) {
    throw new Error(
      `La cuenta fue creada, pero no se pudo completar su configuración. ${getUserError(
        error
      )}`,
      { cause: error }
    )
  }

  return userId
}

/* ========================================
   ACTUALIZAR NOMBRE DEL EMPLEADO
======================================== */

export async function updateEmployeeProfile (
  userId: string,
  fullName: string
): Promise<void> {
  if (!userId.trim()) {
    throw new Error('El usuario seleccionado no es válido.')
  }

  const normalizedName = fullName.trim()

  if (!normalizedName) {
    throw new Error('El nombre del empleado es obligatorio.')
  }

  if (normalizedName.length > 120) {
    throw new Error('El nombre es demasiado largo.')
  }

  const { error } = await supabase.rpc('update_employee_profile', {
    p_user_id: userId,
    p_full_name: normalizedName
  })

  if (error) {
    throw error
  }
}

/* ========================================
   ACTUALIZAR EMPLEADO
======================================== */

export async function updateEmployee (
  userId: string,
  form: EditUserFormData
): Promise<void> {
  validateEditUser(form)

  if (!userId.trim()) {
    throw new Error('El usuario seleccionado no es válido.')
  }

  try {
    // ======================================
    // DESACTIVAR CUENTA SI CORRESPONDE
    // ======================================

    if (!form.is_active) {
      await setEmployeeStatus(userId, false)
    }

    // ======================================
    // ACTUALIZAR NOMBRE DEL USUARIO
    // ======================================

    await updateEmployeeProfile(userId, form.full_name)

    // ======================================
    // ASIGNAR TODOS LOS PERMISOS OPERATIVOS
    // ======================================

    await setUserPermissions(userId, DEFAULT_EMPLOYEE_PERMISSIONS)

    // ======================================
    // ACTIVAR CUENTA SI CORRESPONDE
    // ======================================

    if (form.is_active) {
      await setEmployeeStatus(userId, true)
    }
  } catch (error) {
    throw new Error(
      `${getUserError(
        error
      )} Algunos cambios podrían haberse guardado. Actualizá el listado antes de volver a editar.`,
      { cause: error }
    )
  }
}

/* ========================================
   FILTRAR USUARIOS
======================================== */

export function filterUsers (
  users: SystemUser[],
  filters: UserFilters
): SystemUser[] {
  const search = filters.search.trim().toLowerCase()

  return users.filter(user => {
    const matchesSearch =
      !search ||
      (user.full_name ?? '').toLowerCase().includes(search) ||
      (user.email ?? '').toLowerCase().includes(search)

    const matchesStatus =
      filters.status === 'all' ||
      (filters.status === 'active' && user.is_active) ||
      (filters.status === 'inactive' && !user.is_active)

    const matchesRole = filters.role === 'all' || user.role === filters.role

    return matchesSearch && matchesStatus && matchesRole
  })
}

/* ========================================
   RESUMEN DE USUARIOS
======================================== */

export function calculateUserSummary (users: SystemUser[]): UserSummary {
  return {
    total: users.length,

    active: users.filter(user => user.is_active).length,

    inactive: users.filter(user => !user.is_active).length,

    administrators: users.filter(user => user.role === 'admin').length,

    employees: users.filter(user => user.role === 'employee').length
  }
}

/* ========================================
   OBTENER INICIALES
======================================== */

export function getUserInitials (
  fullName: string | null,
  email?: string
): string {
  const name = fullName?.trim()

  if (name) {
    return name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map(part => part.charAt(0))
      .join('')
      .toUpperCase()
  }

  return email?.charAt(0).toUpperCase() || 'U'
}

/* ========================================
   FORMATEAR FECHAS
======================================== */

export function formatUserDate (date: string | null): string {
  if (!date) {
    return 'Sin registrar'
  }

  const parsedDate = new Date(date)

  if (Number.isNaN(parsedDate.getTime())) {
    return 'Fecha no disponible'
  }

  return new Intl.DateTimeFormat('es-AR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: 'America/Argentina/Buenos_Aires'
  }).format(parsedDate)
}

/* ========================================
   MENSAJES DE ERROR
======================================== */

export function getUserError (error: unknown): string {
  if (typeof error === 'object' && error !== null) {
    const code = 'code' in error ? String(error.code) : ''

    const message = 'message' in error ? String(error.message) : ''

    const normalizedMessage = message.toLowerCase()

    if (code === '42501') {
      return 'No tenés permisos para realizar esta acción.'
    }

    if (
      code === '23505' ||
      normalizedMessage.includes('already registered') ||
      normalizedMessage.includes('already exists') ||
      normalizedMessage.includes('email_exists')
    ) {
      return 'Ya existe un usuario registrado con esos datos.'
    }

    if (code === 'PGRST116') {
      return 'No se encontró el usuario seleccionado.'
    }

    if (
      normalizedMessage.includes('invalid jwt') ||
      normalizedMessage.includes('jwt expired')
    ) {
      return 'Tu sesión ha finalizado. Volvé a iniciar sesión.'
    }

    if (
      normalizedMessage.includes('failed to fetch') ||
      normalizedMessage.includes('network error')
    ) {
      return 'No se pudo conectar con el servidor. Revisá tu conexión a Internet.'
    }

    if (message) {
      return message
    }
  }

  if (typeof error === 'string') {
    return error
  }

  return 'Ocurrió un error al administrar los usuarios.'
}
