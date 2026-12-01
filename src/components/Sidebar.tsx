import { NavLink } from 'react-router-dom'

import {
  Store,
  House,
  ShoppingCart,
  Receipt,
  PackagePlus,
  Package,
  Tags,
  Users,
  PanelLeftClose,
  PanelLeftOpen,
  LogOut,
  X
} from 'lucide-react'

import type { LucideIcon } from 'lucide-react'

/* ========================================
   TIPOS
======================================== */

interface SidebarProps {
  collapsed: boolean
  mobileOpen: boolean
  onToggleCollapse: () => void
  onCloseMobile: () => void
  onLogout: () => void
}

interface MenuItem {
  label: string
  path: string
  icon: LucideIcon
}

interface MenuGroup {
  title: string
  items: MenuItem[]
}

/* ========================================
   SECCIONES DEL MENÚ
======================================== */

const menuGroups: MenuGroup[] = [
  {
    title: 'Principal',
    items: [
      {
        label: 'Inicio',
        path: '/',
        icon: House
      }
    ]
  },

  {
    title: 'Ventas',
    items: [
      {
        label: 'Nueva venta',
        path: '/ventas/nueva',
        icon: ShoppingCart
      },
      {
        label: 'Comprobantes',
        path: '/comprobantes',
        icon: Receipt
      }
    ]
  },

  {
    title: 'Productos',
    items: [
      {
        label: 'Agregar producto',
        path: '/productos/nuevo',
        icon: PackagePlus
      },
      {
        label: 'Productos',
        path: '/productos',
        icon: Package
      },
      {
        label: 'Categorías',
        path: '/categorias',
        icon: Tags
      }
    ]
  },

  {
    title: 'Sistema',
    items: [
      {
        label: 'Usuarios y permisos',
        path: '/usuarios',
        icon: Users
      }
    ]
  }
]

/* ========================================
   COMPONENTE SIDEBAR
======================================== */

export default function Sidebar ({
  collapsed,
  mobileOpen,
  onToggleCollapse,
  onCloseMobile,
  onLogout
}: SidebarProps) {
  return (
    <>
      {/* Fondo del menú en dispositivos móviles */}

      {mobileOpen && (
        <button
          type='button'
          className='sidebar-overlay'
          onClick={onCloseMobile}
          aria-label='Cerrar menú lateral'
        />
      )}

      {/* Menú lateral */}

      <aside
        id='admin-sidebar'
        className={[
          'sidebar',
          collapsed ? 'sidebar-collapsed' : '',
          mobileOpen ? 'sidebar-mobile-open' : ''
        ]
          .filter(Boolean)
          .join(' ')}
      >
        {/* Identidad del sistema */}

        <div className='sidebar-brand'>
          <NavLink
            to='/'
            className='sidebar-brand-link'
            onClick={onCloseMobile}
            aria-label='Kiosco Lucila - Inicio'
          >
            <div className='sidebar-logo'>
              <Store size={26} strokeWidth={2} />
            </div>

            <div className='sidebar-brand-text'>
              <span className='sidebar-brand-name'>Kiosco Lucila</span>

              <span className='sidebar-brand-subtitle'>Admin Panel</span>
            </div>
          </NavLink>

          <button
            type='button'
            className='sidebar-mobile-close'
            onClick={onCloseMobile}
            aria-label='Cerrar menú'
          >
            <X size={22} />
          </button>
        </div>

        {/* Expandir y contraer */}

        <div className='sidebar-toggle-container'>
          <button
            type='button'
            className='sidebar-toggle'
            onClick={onToggleCollapse}
            title={collapsed ? 'Expandir menú' : 'Contraer menú'}
            aria-label={collapsed ? 'Expandir menú' : 'Contraer menú'}
            aria-expanded={!collapsed}
            aria-controls='sidebar-navigation'
          >
            {collapsed ? (
              <PanelLeftOpen size={21} />
            ) : (
              <PanelLeftClose size={21} />
            )}

            <span className='sidebar-link-text'>
              {collapsed ? 'Expandir menú' : 'Contraer menú'}
            </span>
          </button>
        </div>

        {/* Navegación principal */}

        <nav
          id='sidebar-navigation'
          className='sidebar-navigation'
          aria-label='Menú principal'
        >
          {menuGroups.map(group => (
            <div className='sidebar-group' key={group.title}>
              <div className='sidebar-group-title'>{group.title}</div>

              <ul className='sidebar-group-items'>
                {group.items.map(item => {
                  const Icon = item.icon

                  return (
                    <li key={item.path}>
                      <NavLink
                        to={item.path}
                        end
                        title={item.label}
                        aria-label={item.label}
                        onClick={onCloseMobile}
                        className={({ isActive }) =>
                          [
                            'sidebar-link',
                            isActive ? 'sidebar-link-active' : ''
                          ]
                            .filter(Boolean)
                            .join(' ')
                        }
                      >
                        <Icon
                          size={21}
                          strokeWidth={1.8}
                          className='sidebar-link-icon'
                        />

                        <span className='sidebar-link-text'>{item.label}</span>
                      </NavLink>
                    </li>
                  )
                })}
              </ul>
            </div>
          ))}
        </nav>

        {/* Parte inferior del menú */}

        <div className='sidebar-footer'>
          <button
            type='button'
            className='sidebar-logout'
            onClick={onLogout}
            title='Cerrar sesión'
            aria-label='Cerrar sesión'
          >
            <LogOut size={21} strokeWidth={1.8} />

            <span className='sidebar-link-text'>Cerrar sesión</span>
          </button>

          <div className='sidebar-version'>
            <span>Admin Panel</span>
            <span>Versión 1.0.0</span>
          </div>
        </div>
      </aside>
    </>
  )
}
