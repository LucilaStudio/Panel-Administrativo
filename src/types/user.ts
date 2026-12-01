/* ========================================
   ROLES DE USUARIO
======================================== */

export type UserRole = 'admin' | 'employee'

export const USER_ROLE_LABELS: Record<UserRole, string> = {
  admin: 'Administrador',
  employee: 'Empleado'
}

/* ========================================
   USUARIOS DEL SISTEMA
======================================== */

export interface SystemUser {
  user_id: string
  full_name: string | null
  email: string
  role: UserRole
  is_active: boolean
  permissions_count: number
  last_sign_in_at: string | null
  created_at: string
}

/* ========================================
   PERMISOS
======================================== */

export interface SystemPermission {
  permission_id: string
  code: string
  name: string
  description: string | null
  module: string
}

export interface UserPermission extends SystemPermission {
  is_granted: boolean
}

export interface PermissionOption {
  code: string
  label: string
  description: string
}

export interface PermissionGroup {
  title: string
  permissions: PermissionOption[]
}

/* ========================================
   FORMULARIO DE NUEVO USUARIO
======================================== */

export interface CreateUserFormData {
  full_name: string
  email: string
  password: string
  permissions: string[]
  is_active: boolean
}

export const EMPTY_CREATE_USER_FORM: CreateUserFormData = {
  full_name: '',
  email: '',
  password: '',
  permissions: [],
  is_active: true
}

/* ========================================
   FORMULARIO DE EDICIÓN
======================================== */

export interface EditUserFormData {
  full_name: string
  permissions: string[]
  is_active: boolean
}

/* ========================================
   FILTROS
======================================== */

export type UserStatusFilter = 'all' | 'active' | 'inactive'

export type UserRoleFilter = 'all' | UserRole

export interface UserFilters {
  search: string
  status: UserStatusFilter
  role: UserRoleFilter
}

export const EMPTY_USER_FILTERS: UserFilters = {
  search: '',
  status: 'all',
  role: 'all'
}

/* ========================================
   RESUMEN DE USUARIOS
======================================== */

export interface UserSummary {
  total: number
  active: number
  inactive: number
  administrators: number
  employees: number
}

/* ========================================
   PERMISOS DISPONIBLES EN EL PANEL
======================================== */

export const PERMISSION_GROUPS: PermissionGroup[] = [
  {
    title: 'Inicio',
    permissions: [
      {
        code: 'dashboard.view',
        label: 'Acceder al inicio',
        description: 'Permite acceder a la pantalla principal.'
      },
      {
        code: 'prices.lookup',
        label: 'Consultar precios',
        description:
          'Permite consultar precios mediante nombre o código de barras.'
      }
    ]
  },

  {
    title: 'Ventas',
    permissions: [
      {
        code: 'sales.create',
        label: 'Realizar ventas',
        description: 'Permite registrar nuevas ventas.'
      },
      {
        code: 'sales.discount',
        label: 'Aplicar descuentos',
        description: 'Permite aplicar descuentos durante una venta.'
      },
      {
        code: 'sales.manual_price',
        label: 'Modificar precios durante una venta',
        description:
          'Permite ingresar o modificar el precio de un producto durante una venta.'
      },
      {
        code: 'sales.cancel',
        label: 'Anular ventas',
        description: 'Permite anular ventas registradas.'
      },
      {
        code: 'sales.delete',
        label: 'Eliminar ventas',
        description: 'Permite eliminar definitivamente ventas registradas.'
      }
    ]
  },

  {
    title: 'Comprobantes',
    permissions: [
      {
        code: 'receipts.view',
        label: 'Ver comprobantes',
        description: 'Permite consultar los comprobantes de ventas.'
      },
      {
        code: 'receipts.download',
        label: 'Descargar comprobantes',
        description: 'Permite descargar comprobantes en PDF.'
      },
      {
        code: 'receipts.print',
        label: 'Imprimir comprobantes',
        description: 'Permite imprimir comprobantes.'
      },
      {
        code: 'receipts.share',
        label: 'Compartir comprobantes',
        description: 'Permite compartir comprobantes de ventas.'
      }
    ]
  },

  {
    title: 'Productos',
    permissions: [
      {
        code: 'products.view',
        label: 'Ver productos',
        description: 'Permite consultar los productos registrados.'
      },
      {
        code: 'products.create',
        label: 'Agregar productos',
        description: 'Permite registrar nuevos productos.'
      },
      {
        code: 'products.edit',
        label: 'Editar productos',
        description: 'Permite modificar la información de los productos.'
      },
      {
        code: 'products.delete',
        label: 'Eliminar productos',
        description: 'Permite eliminar productos cuando el sistema lo autorice.'
      },
      {
        code: 'prices.edit',
        label: 'Modificar precios',
        description:
          'Permite modificar los precios desde la edición de productos.'
      },
      {
        code: 'inventory.edit',
        label: 'Modificar cantidades',
        description:
          'Permite actualizar el stock desde la edición de productos.'
      }
    ]
  },

  {
    title: 'Categorías',
    permissions: [
      {
        code: 'categories.view',
        label: 'Ver categorías',
        description: 'Permite consultar las categorías.'
      },
      {
        code: 'categories.create',
        label: 'Crear categorías',
        description: 'Permite agregar nuevas categorías.'
      },
      {
        code: 'categories.edit',
        label: 'Editar categorías',
        description: 'Permite modificar las categorías existentes.'
      },
      {
        code: 'categories.delete',
        label: 'Eliminar categorías',
        description: 'Permite eliminar categorías.'
      }
    ]
  }
]

/* ========================================
   CÓDIGOS DE PERMISOS VISIBLES
======================================== */

export const AVAILABLE_PERMISSION_CODES = PERMISSION_GROUPS.flatMap(group =>
  group.permissions.map(permission => permission.code)
)

/* ========================================
   PERMISOS RECOMENDADOS PARA EMPLEADOS
======================================== */

export const DEFAULT_EMPLOYEE_PERMISSIONS: string[] = [
  'dashboard.view',
  'prices.lookup',
  'sales.create',
  'receipts.view',
  'receipts.download',
  'receipts.print',
  'receipts.share',
  'products.view'
]

/* ========================================
   ACCIONES SOBRE USUARIOS
======================================== */

export type UserAction = 'edit' | 'permissions' | 'activate' | 'deactivate'

export interface UserConfirmation {
  action: 'activate' | 'deactivate'
  user: SystemUser
}

/* ========================================
   CONFIGURACIÓN
======================================== */

export const MIN_USER_PASSWORD_LENGTH = 12

export const MAX_USER_PASSWORD_BYTES = 72
