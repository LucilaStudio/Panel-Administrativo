import { useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'

import {
  Users as UsersIcon,
  UserPlus,
  UserCheck,
  UserX,
  ShieldCheck,
  Search,
  RefreshCw,
  Pencil,
  X,
  CheckCircle2,
  AlertCircle,
  LoaderCircle,
  Eye,
  EyeOff,
  Info,
  LockKeyhole
} from 'lucide-react'

import { useAuth } from '../../hooks/useAuth'

import type {
  SystemUser,
  CreateUserFormData,
  EditUserFormData,
  UserFilters,
  UserConfirmation
} from '../../types/user'

import {
  EMPTY_CREATE_USER_FORM,
  EMPTY_USER_FILTERS,
  DEFAULT_EMPLOYEE_PERMISSIONS,
  PERMISSION_GROUPS,
  USER_ROLE_LABELS,
  MIN_USER_PASSWORD_LENGTH
} from '../../types/user'

import {
  getUsers,
  getUserPermissions,
  createEmployee,
  updateEmployee,
  setEmployeeStatus,
  filterUsers,
  calculateUserSummary,
  getUserInitials,
  formatUserDate,
  getUserError
} from '../../services/users.service'

import '../../styles/users.css'

type ModalMode = 'create' | 'edit' | null

export default function Users () {
  const { isAdmin, hasPermission } = useAuth()

  const canView = isAdmin || hasPermission('users.view')

  const canManage = isAdmin

  /* ========================================
     ESTADOS GENERALES
  ======================================== */

  const [users, setUsers] = useState<SystemUser[]>([])
  const [filters, setFilters] = useState<UserFilters>(EMPTY_USER_FILTERS)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

  /* ========================================
     ESTADOS DEL FORMULARIO
  ======================================== */

  const [modalMode, setModalMode] = useState<ModalMode>(null)

  const [selectedUser, setSelectedUser] = useState<SystemUser | null>(null)

  const [createForm, setCreateForm] = useState<CreateUserFormData>({
    ...EMPTY_CREATE_USER_FORM,
    permissions: [...DEFAULT_EMPLOYEE_PERMISSIONS]
  })

  const [editForm, setEditForm] = useState<EditUserFormData>({
    full_name: '',
    permissions: [],
    is_active: true
  })

  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)
  const [loadingPermissions, setLoadingPermissions] = useState(false)
  const [permissionsError, setPermissionsError] = useState('')
  const [showPassword, setShowPassword] = useState(false)

  /* ========================================
     CONFIRMACIONES
  ======================================== */

  const [confirmation, setConfirmation] = useState<UserConfirmation | null>(
    null
  )

  const [confirmationError, setConfirmationError] = useState('')
  const [processing, setProcessing] = useState(false)

  /* ========================================
     CARGAR USUARIOS
  ======================================== */

  useEffect(() => {
    let active = true

    async function loadUsers () {
      if (!canView) {
        setLoading(false)
        return
      }

      setLoading(true)
      setError('')

      try {
        const result = await getUsers()

        if (active) {
          setUsers(result)
        }
      } catch (err) {
        if (active) {
          setError(getUserError(err))
        }
      } finally {
        if (active) {
          setLoading(false)
        }
      }
    }

    void loadUsers()

    return () => {
      active = false
    }
  }, [canView, reloadKey])

  /* ========================================
     CARGAR PERMISOS PARA EDICIÓN
  ======================================== */

  useEffect(() => {
    if (modalMode !== 'edit' || !selectedUser || !canManage) {
      return
    }

    let active = true

    async function loadPermissions () {
      setLoadingPermissions(true)
      setPermissionsError('')

      try {
        if (!selectedUser) return

        const permissions = await getUserPermissions(selectedUser.user_id)

        if (active) {
          setEditForm(previous => ({
            ...previous,
            permissions: permissions
              .filter(permission => permission.is_granted)
              .map(permission => permission.code)
          }))
        }
      } catch (err) {
        if (active) {
          setPermissionsError(getUserError(err))
        }
      } finally {
        if (active) {
          setLoadingPermissions(false)
        }
      }
    }

    void loadPermissions()

    return () => {
      active = false
    }
  }, [modalMode, selectedUser, canManage])

  /* ========================================
     BLOQUEAR SCROLL CON MODAL ABIERTO
  ======================================== */

  useEffect(() => {
    if (!modalMode && !confirmation) return

    const previousOverflow = document.body.style.overflow

    document.body.style.overflow = 'hidden'

    return () => {
      document.body.style.overflow = previousOverflow
    }
  }, [modalMode, confirmation])

  /* ========================================
     CERRAR MODALES CON ESCAPE
  ======================================== */

  useEffect(() => {
    function handleEscape (event: KeyboardEvent) {
      if (event.key !== 'Escape') return

      if (saving || processing) return

      setModalMode(null)
      setSelectedUser(null)
      setConfirmation(null)
    }

    window.addEventListener('keydown', handleEscape)

    return () => {
      window.removeEventListener('keydown', handleEscape)
    }
  }, [saving, processing])

  /* ========================================
     USUARIOS FILTRADOS Y RESUMEN
  ======================================== */

  const filteredUsers = useMemo(
    () => filterUsers(users, filters),
    [users, filters]
  )

  const summary = useMemo(() => calculateUserSummary(users), [users])

  /* ========================================
     ACTUALIZAR LISTADO
  ======================================== */

  function refreshUsers () {
    setReloadKey(previous => previous + 1)
  }

  /* ========================================
     ABRIR FORMULARIO DE CREACIÓN
  ======================================== */

  function openCreateModal () {
    if (!canManage) return

    setCreateForm({
      ...EMPTY_CREATE_USER_FORM,
      permissions: [...DEFAULT_EMPLOYEE_PERMISSIONS]
    })

    setSelectedUser(null)
    setFormError('')
    setPermissionsError('')
    setShowPassword(false)
    setSuccess('')
    setModalMode('create')
  }

  /* ========================================
     ABRIR FORMULARIO DE EDICIÓN
  ======================================== */

  function openEditModal (user: SystemUser) {
    if (!canManage || user.role === 'admin') return

    setSelectedUser(user)

    setEditForm({
      full_name: user.full_name ?? '',
      permissions: [],
      is_active: user.is_active
    })

    setFormError('')
    setPermissionsError('')
    setLoadingPermissions(true)
    setSuccess('')
    setModalMode('edit')
  }

  /* ========================================
     CERRAR FORMULARIO
  ======================================== */

  function closeModal () {
    if (saving) return

    setModalMode(null)
    setSelectedUser(null)
    setFormError('')
    setPermissionsError('')
    setShowPassword(false)

    setCreateForm({
      ...EMPTY_CREATE_USER_FORM,
      permissions: []
    })
  }

  /* ========================================
     MODIFICAR PERMISOS
  ======================================== */

  function togglePermission (code: string) {
    if (saving || loadingPermissions || permissionsError) {
      return
    }

    function updatePermissions (current: string[]): string[] {
      if (current.includes(code)) {
        return current.filter(item => item !== code)
      }

      return [...current, code]
    }

    if (modalMode === 'create') {
      setCreateForm(previous => ({
        ...previous,
        permissions: updatePermissions(previous.permissions)
      }))
    }

    if (modalMode === 'edit') {
      setEditForm(previous => ({
        ...previous,
        permissions: updatePermissions(previous.permissions)
      }))
    }
  }

  /* ========================================
     PERMISOS RECOMENDADOS
  ======================================== */

  function applyDefaultPermissions () {
    if (saving || loadingPermissions || permissionsError) {
      return
    }

    const permissions = [...DEFAULT_EMPLOYEE_PERMISSIONS]

    if (modalMode === 'create') {
      setCreateForm(previous => ({
        ...previous,
        permissions
      }))
    }

    if (modalMode === 'edit') {
      setEditForm(previous => ({
        ...previous,
        permissions
      }))
    }
  }

  /* ========================================
     GUARDAR USUARIO
  ======================================== */

  async function handleSubmit (event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (!canManage || saving || loadingPermissions || permissionsError) {
      return
    }

    setSaving(true)
    setFormError('')
    setSuccess('')

    try {
      if (modalMode === 'create') {
        await createEmployee(createForm)

        setSuccess('El empleado fue creado correctamente.')
      } else if (
        modalMode === 'edit' &&
        selectedUser &&
        selectedUser.role === 'employee'
      ) {
        await updateEmployee(selectedUser.user_id, editForm)

        setSuccess('Los datos del empleado fueron actualizados.')
      } else {
        throw new Error('La operación no es válida.')
      }

      setModalMode(null)
      setSelectedUser(null)
      setShowPassword(false)

      setCreateForm({
        ...EMPTY_CREATE_USER_FORM,
        permissions: []
      })

      refreshUsers()
    } catch (err) {
      setFormError(getUserError(err))
      refreshUsers()
    } finally {
      setSaving(false)
    }
  }

  /* ========================================
     CONFIRMAR CAMBIO DE ESTADO
  ======================================== */

  function openStatusConfirmation (user: SystemUser) {
    if (!canManage || user.role === 'admin') return

    setConfirmationError('')
    setSuccess('')

    setConfirmation({
      action: user.is_active ? 'deactivate' : 'activate',
      user
    })
  }

  async function handleStatusChange () {
    if (
      !confirmation ||
      !canManage ||
      processing ||
      confirmation.user.role === 'admin'
    ) {
      return
    }

    setProcessing(true)
    setConfirmationError('')

    try {
      const isActive = confirmation.action === 'activate'

      await setEmployeeStatus(confirmation.user.user_id, isActive)

      setSuccess(
        isActive
          ? 'El empleado fue activado correctamente.'
          : 'El empleado fue desactivado correctamente.'
      )

      setConfirmation(null)
      refreshUsers()
    } catch (err) {
      setConfirmationError(getUserError(err))
      refreshUsers()
    } finally {
      setProcessing(false)
    }
  }

  /* ========================================
     VALORES DEL FORMULARIO
  ======================================== */

  const selectedPermissions =
    modalMode === 'create' ? createForm.permissions : editForm.permissions

  const formDisabled = saving || loadingPermissions || !!permissionsError

  /* ========================================
     ACCESO NO AUTORIZADO
  ======================================== */

  if (!canView) {
    return (
      <div className='users-page'>
        <div className='users-empty-state'>
          <LockKeyhole size={42} />

          <h2>Acceso restringido</h2>

          <p>No tenés permisos para consultar los usuarios.</p>
        </div>
      </div>
    )
  }

  /* ========================================
     INTERFAZ
  ======================================== */

  return (
    <div className='users-page'>
      {/* ENCABEZADO */}

      <div className='users-page-heading'>
        <div>
          <div className='users-breadcrumb'>Sistema / Usuarios y permisos</div>

          <h1>Usuarios y permisos</h1>

          <p>Administrá las cuentas y los accesos al sistema.</p>
        </div>

        <div className='users-heading-actions'>
          <button
            type='button'
            className='btn btn-secondary'
            onClick={refreshUsers}
            disabled={loading}
          >
            <RefreshCw size={18} />
            Actualizar
          </button>

          {canManage && (
            <button
              type='button'
              className='btn btn-primary'
              onClick={openCreateModal}
            >
              <UserPlus size={19} />
              Nuevo usuario
            </button>
          )}
        </div>
      </div>

      {/* MENSAJE DE ÉXITO */}

      {success && (
        <div className='users-alert users-alert-success' role='status'>
          <CheckCircle2 size={21} />

          <span>{success}</span>

          <button
            type='button'
            className='btn-icon'
            onClick={() => setSuccess('')}
            aria-label='Cerrar mensaje'
          >
            <X size={18} />
          </button>
        </div>
      )}

      {/* RESUMEN */}

      {!error && !loading && (
        <div className='users-summary-grid'>
          <article className='users-summary-card'>
            <div className='users-summary-icon users-icon-blue'>
              <UsersIcon size={23} />
            </div>

            <div>
              <span>Total de usuarios</span>
              <strong>{summary.total}</strong>
            </div>
          </article>

          <article className='users-summary-card'>
            <div className='users-summary-icon users-icon-green'>
              <UserCheck size={23} />
            </div>

            <div>
              <span>Usuarios activos</span>
              <strong>{summary.active}</strong>
            </div>
          </article>

          <article className='users-summary-card'>
            <div className='users-summary-icon users-icon-red'>
              <UserX size={23} />
            </div>

            <div>
              <span>Usuarios inactivos</span>
              <strong>{summary.inactive}</strong>
            </div>
          </article>

          <article className='users-summary-card'>
            <div className='users-summary-icon users-icon-blue'>
              <ShieldCheck size={23} />
            </div>

            <div>
              <span>Administradores</span>
              <strong>{summary.administrators}</strong>
            </div>
          </article>
        </div>
      )}

      {/* INFORMACIÓN */}

      <div className='users-information'>
        <Info size={21} />

        <div>
          <strong>Administración de accesos</strong>

          <p>
            Los administradores tienen acceso completo. Los empleados únicamente
            pueden utilizar las funciones que tengan autorizadas.
          </p>
        </div>
      </div>

      {/* ========================================
          LISTADO DE USUARIOS
      ======================================== */}

      <section className='users-list-card'>
        <div className='users-list-heading'>
          <div>
            <h2>Usuarios registrados</h2>

            <p>Consultá y administrá las cuentas del kiosco.</p>
          </div>

          <span className='users-count'>
            {loading || error ? '—' : `${filteredUsers.length} usuarios`}
          </span>
        </div>

        {/* FILTROS */}

        <div className='users-filters'>
          <div className='users-search'>
            <Search size={19} />

            <input
              type='search'
              placeholder='Buscar por nombre o correo...'
              aria-label='Buscar usuarios'
              value={filters.search}
              onChange={event =>
                setFilters(previous => ({
                  ...previous,
                  search: event.target.value
                }))
              }
            />
          </div>

          <select
            aria-label='Filtrar por estado'
            value={filters.status}
            onChange={event =>
              setFilters(previous => ({
                ...previous,
                status: event.target.value as UserFilters['status']
              }))
            }
          >
            <option value='all'>Todos los estados</option>
            <option value='active'>Activos</option>
            <option value='inactive'>Inactivos</option>
          </select>

          <select
            aria-label='Filtrar por rol'
            value={filters.role}
            onChange={event =>
              setFilters(previous => ({
                ...previous,
                role: event.target.value as UserFilters['role']
              }))
            }
          >
            <option value='all'>Todos los roles</option>
            <option value='admin'>Administradores</option>
            <option value='employee'>Empleados</option>
          </select>
        </div>

        {/* ESTADO DE CARGA */}

        {loading ? (
          <div className='users-empty-state'>
            <LoaderCircle size={34} className='users-spinner' />

            <h3>Cargando usuarios...</h3>
          </div>
        ) : error ? (
          <div className='users-empty-state'>
            <AlertCircle size={36} />

            <h3>No se pudieron cargar los usuarios</h3>

            <p>{error}</p>

            <button
              type='button'
              className='btn btn-primary'
              onClick={refreshUsers}
            >
              Reintentar
            </button>
          </div>
        ) : filteredUsers.length === 0 ? (
          <div className='users-empty-state'>
            <UsersIcon size={42} />

            <h3>No se encontraron usuarios</h3>

            <p>No hay usuarios que coincidan con la búsqueda.</p>

            <button
              type='button'
              className='btn btn-secondary'
              onClick={() => setFilters(EMPTY_USER_FILTERS)}
            >
              Limpiar filtros
            </button>
          </div>
        ) : (
          /* ========================================
             TABLA RESPONSIVE
          ======================================== */

          <div className='users-table-container'>
            <table className='users-table'>
              <thead>
                <tr>
                  <th>Usuario</th>
                  <th>Rol</th>
                  <th>Estado</th>
                  <th>Permisos</th>
                  <th>Último acceso</th>
                  <th>Acciones</th>
                </tr>
              </thead>

              <tbody>
                {filteredUsers.map(user => (
                  <tr key={user.user_id}>
                    {/* USUARIO */}

                    <td data-label='Usuario'>
                      <div className='users-person'>
                        <div className='users-avatar'>
                          {getUserInitials(user.full_name, user.email)}
                        </div>

                        <div className='users-person-info'>
                          <strong>{user.full_name || 'Sin nombre'}</strong>

                          <span>{user.email}</span>
                        </div>
                      </div>
                    </td>

                    {/* ROL */}

                    <td data-label='Rol'>
                      <span
                        className={
                          user.role === 'admin'
                            ? 'users-role users-role-admin'
                            : 'users-role users-role-employee'
                        }
                      >
                        {user.role === 'admin' && <ShieldCheck size={15} />}

                        {USER_ROLE_LABELS[user.role]}
                      </span>
                    </td>

                    {/* ESTADO */}

                    <td data-label='Estado'>
                      <span
                        className={
                          user.is_active
                            ? 'users-status users-status-active'
                            : 'users-status users-status-inactive'
                        }
                      >
                        <span className='users-status-dot' />

                        {user.is_active ? 'Activo' : 'Inactivo'}
                      </span>
                    </td>

                    {/* PERMISOS */}

                    <td data-label='Permisos'>
                      <span>
                        {user.role === 'admin'
                          ? 'Acceso completo'
                          : `${user.permissions_count} permisos`}
                      </span>
                    </td>

                    {/* ÚLTIMO ACCESO */}

                    <td data-label='Último acceso'>
                      <span>{formatUserDate(user.last_sign_in_at)}</span>
                    </td>

                    {/* ACCIONES */}

                    <td data-label='Acciones'>
                      {user.role === 'admin' ? (
                        <span className='users-protected'>
                          <LockKeyhole size={15} />
                          Protegido
                        </span>
                      ) : canManage ? (
                        <div className='users-table-actions'>
                          {/* EDITAR */}

                          <button
                            type='button'
                            className='users-action-button'
                            title='Editar usuario y permisos'
                            aria-label={`Editar ${
                              user.full_name || user.email
                            }`}
                            onClick={() => openEditModal(user)}
                          >
                            <Pencil size={18} />
                          </button>

                          {/* ACTIVAR O DESACTIVAR */}

                          <button
                            type='button'
                            className={
                              user.is_active
                                ? 'users-action-button users-action-danger'
                                : 'users-action-button users-action-success'
                            }
                            title={
                              user.is_active
                                ? 'Desactivar usuario'
                                : 'Activar usuario'
                            }
                            aria-label={
                              user.is_active
                                ? `Desactivar ${user.full_name || user.email}`
                                : `Activar ${user.full_name || user.email}`
                            }
                            onClick={() => openStatusConfirmation(user)}
                          >
                            {user.is_active ? (
                              <UserX size={18} />
                            ) : (
                              <UserCheck size={18} />
                            )}
                          </button>
                        </div>
                      ) : (
                        <span>—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* ========================================
          MODAL DE CREACIÓN Y EDICIÓN
      ======================================== */}

      {modalMode && canManage && (
        <div
          className='users-modal-overlay'
          onClick={event => {
            if (event.target === event.currentTarget) {
              closeModal()
            }
          }}
        >
          <section
            className='users-modal'
            role='dialog'
            aria-modal='true'
            aria-labelledby='users-modal-title'
          >
            {/* ENCABEZADO DEL MODAL */}

            <div className='users-modal-header'>
              <div className='users-modal-heading'>
                <div className='users-modal-icon'>
                  {modalMode === 'create' ? (
                    <UserPlus size={25} />
                  ) : (
                    <Pencil size={24} />
                  )}
                </div>

                <div>
                  <h2 id='users-modal-title'>
                    {modalMode === 'create'
                      ? 'Nuevo empleado'
                      : 'Editar empleado'}
                  </h2>

                  <p>
                    {modalMode === 'create'
                      ? 'Creá una cuenta para acceder al panel.'
                      : 'Modificá los datos y permisos de acceso.'}
                  </p>
                </div>
              </div>

              <button
                type='button'
                className='btn-icon'
                onClick={closeModal}
                disabled={saving}
                aria-label='Cerrar formulario'
              >
                <X size={23} />
              </button>
            </div>

            <form className='users-modal-form' onSubmit={handleSubmit}>
              <div className='users-modal-body'>
                {/* ERRORES */}

                {formError && (
                  <div className='users-alert users-alert-error' role='alert'>
                    <AlertCircle size={20} />

                    <span>{formError}</span>
                  </div>
                )}

                {/* DATOS PERSONALES */}

                <section className='users-form-section'>
                  <h3>Datos del empleado</h3>

                  <div className='users-form-grid'>
                    <div className='form-group'>
                      <label htmlFor='employee-name'>Nombre completo</label>

                      <input
                        id='employee-name'
                        type='text'
                        placeholder='Nombre y apellido'
                        maxLength={120}
                        required
                        disabled={saving}
                        value={
                          modalMode === 'create'
                            ? createForm.full_name
                            : editForm.full_name
                        }
                        onChange={event => {
                          const value = event.target.value

                          if (modalMode === 'create') {
                            setCreateForm(previous => ({
                              ...previous,
                              full_name: value
                            }))
                          } else {
                            setEditForm(previous => ({
                              ...previous,
                              full_name: value
                            }))
                          }
                        }}
                      />
                    </div>

                    <div className='form-group'>
                      <label htmlFor='employee-email'>Correo electrónico</label>

                      <input
                        id='employee-email'
                        type='email'
                        placeholder='empleado@correo.com'
                        required
                        disabled={saving || modalMode === 'edit'}
                        value={
                          modalMode === 'create'
                            ? createForm.email
                            : selectedUser?.email ?? ''
                        }
                        onChange={event =>
                          setCreateForm(previous => ({
                            ...previous,
                            email: event.target.value
                          }))
                        }
                      />

                      {modalMode === 'edit' && (
                        <span className='form-help'>
                          El correo no se modifica desde aquí.
                        </span>
                      )}
                    </div>

                    {/* CONTRASEÑA */}

                    {modalMode === 'create' && (
                      <div className='form-group users-full-width'>
                        <label htmlFor='employee-password'>
                          Contraseña inicial
                        </label>

                        <div className='users-password-field'>
                          <input
                            id='employee-password'
                            type={showPassword ? 'text' : 'password'}
                            autoComplete='new-password'
                            minLength={MIN_USER_PASSWORD_LENGTH}
                            required
                            disabled={saving}
                            value={createForm.password}
                            placeholder='Ingresá una contraseña segura'
                            onChange={event =>
                              setCreateForm(previous => ({
                                ...previous,
                                password: event.target.value
                              }))
                            }
                          />

                          <button
                            type='button'
                            className='btn-icon'
                            onClick={() =>
                              setShowPassword(previous => !previous)
                            }
                            aria-label={
                              showPassword
                                ? 'Ocultar contraseña'
                                : 'Mostrar contraseña'
                            }
                          >
                            {showPassword ? (
                              <EyeOff size={20} />
                            ) : (
                              <Eye size={20} />
                            )}
                          </button>
                        </div>

                        <span className='form-help'>
                          Mínimo {MIN_USER_PASSWORD_LENGTH} caracteres.
                        </span>
                      </div>
                    )}
                  </div>
                </section>

                {/* ESTADO DE LA CUENTA */}

                <section className='users-form-section'>
                  <h3>Estado de la cuenta</h3>

                  <label className='users-active-option'>
                    <input
                      type='checkbox'
                      disabled={saving}
                      checked={
                        modalMode === 'create'
                          ? createForm.is_active
                          : editForm.is_active
                      }
                      onChange={event => {
                        const checked = event.target.checked

                        if (modalMode === 'create') {
                          setCreateForm(previous => ({
                            ...previous,
                            is_active: checked
                          }))
                        } else {
                          setEditForm(previous => ({
                            ...previous,
                            is_active: checked
                          }))
                        }
                      }}
                    />

                    <div>
                      <strong>Cuenta activa</strong>

                      <span>
                        Habilitar el acceso al panel una vez completados los
                        requisitos de inicio de sesión.
                      </span>
                    </div>
                  </label>
                </section>

                {/* PERMISOS */}

                <section className='users-form-section'>
                  <div className='users-permissions-heading'>
                    <div>
                      <h3>Permisos de acceso</h3>

                      <p>
                        Seleccioná las funciones que podrá utilizar el empleado.
                      </p>
                    </div>

                    <button
                      type='button'
                      className='btn btn-secondary'
                      onClick={applyDefaultPermissions}
                      disabled={formDisabled}
                    >
                      Usar recomendados
                    </button>
                  </div>

                  {loadingPermissions ? (
                    <div className='users-empty-state'>
                      <LoaderCircle size={28} className='users-spinner' />

                      <p>Cargando permisos...</p>
                    </div>
                  ) : permissionsError ? (
                    <div className='users-alert users-alert-error' role='alert'>
                      <AlertCircle size={20} />

                      <span>
                        {permissionsError}. Cerrá el formulario y volvé a
                        abrirlo.
                      </span>
                    </div>
                  ) : (
                    <div className='users-permissions-grid'>
                      {PERMISSION_GROUPS.map(group => (
                        <div
                          className='users-permission-group'
                          key={group.title}
                        >
                          <h4>{group.title}</h4>

                          {group.permissions.map(permission => (
                            <label
                              className='users-permission-option'
                              key={permission.code}
                            >
                              <input
                                type='checkbox'
                                disabled={formDisabled}
                                checked={selectedPermissions.includes(
                                  permission.code
                                )}
                                onChange={() =>
                                  togglePermission(permission.code)
                                }
                              />

                              <div>
                                <strong>{permission.label}</strong>

                                <span>{permission.description}</span>
                              </div>
                            </label>
                          ))}
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </div>

              {/* PIE DEL FORMULARIO */}

              <div className='users-modal-footer'>
                <button
                  type='button'
                  className='btn btn-secondary'
                  onClick={closeModal}
                  disabled={saving}
                >
                  Cancelar
                </button>

                <button
                  type='submit'
                  className='btn btn-primary'
                  disabled={formDisabled}
                >
                  {saving ? (
                    <>
                      <LoaderCircle size={18} className='users-spinner' />
                      Guardando...
                    </>
                  ) : modalMode === 'create' ? (
                    <>
                      <UserPlus size={18} />
                      Crear empleado
                    </>
                  ) : (
                    <>
                      <CheckCircle2 size={18} />
                      Guardar cambios
                    </>
                  )}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {/* ========================================
          MODAL DE CONFIRMACIÓN
      ======================================== */}

      {confirmation && canManage && (
        <div
          className='users-modal-overlay'
          onClick={event => {
            if (event.target === event.currentTarget && !processing) {
              setConfirmation(null)
            }
          }}
        >
          <section
            className='users-confirmation-modal'
            role='dialog'
            aria-modal='true'
            aria-labelledby='users-confirmation-title'
          >
            <div
              className={
                confirmation.action === 'deactivate'
                  ? 'users-confirmation-icon users-icon-red'
                  : 'users-confirmation-icon users-icon-green'
              }
            >
              {confirmation.action === 'deactivate' ? (
                <UserX size={32} />
              ) : (
                <UserCheck size={32} />
              )}
            </div>

            <h2 id='users-confirmation-title'>
              {confirmation.action === 'deactivate'
                ? 'Desactivar empleado'
                : 'Activar empleado'}
            </h2>

            <p>
              {confirmation.action === 'deactivate'
                ? '¿Querés desactivar la cuenta de '
                : '¿Querés activar la cuenta de '}
              <strong>
                {confirmation.user.full_name || confirmation.user.email}
              </strong>
              ?
            </p>

            <div className='users-confirmation-information'>
              {confirmation.action === 'deactivate'
                ? 'El empleado perderá el acceso autorizado al sistema. Sus datos y ventas registradas se conservarán.'
                : 'El empleado podrá utilizar sus permisos asignados cuando cumpla los requisitos de autenticación.'}
            </div>

            {confirmationError && (
              <div className='users-alert users-alert-error' role='alert'>
                <AlertCircle size={20} />

                <span>{confirmationError}</span>
              </div>
            )}

            <div className='users-confirmation-actions'>
              <button
                type='button'
                className='btn btn-secondary'
                disabled={processing}
                onClick={() => setConfirmation(null)}
              >
                Cancelar
              </button>

              <button
                type='button'
                className={
                  confirmation.action === 'deactivate'
                    ? 'btn btn-danger'
                    : 'btn btn-primary'
                }
                disabled={processing}
                onClick={handleStatusChange}
              >
                {processing ? (
                  <>
                    <LoaderCircle size={18} className='users-spinner' />
                    Procesando...
                  </>
                ) : confirmation.action === 'deactivate' ? (
                  'Desactivar'
                ) : (
                  'Activar'
                )}
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  )
}
