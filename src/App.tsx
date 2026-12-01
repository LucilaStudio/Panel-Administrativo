import { Routes, Route } from 'react-router-dom'

import { CircleAlert } from 'lucide-react'

import AdminLayout from './layouts/AdminLayout'
import Dashboard from './pages/dashboard/Dashboard'
import PlaceholderPage from './components/PlaceholderPage'
import ProtectedRoute from './components/ProtectedRoute'

import Login from './pages/auth/Login'
import ForgotPassword from './pages/auth/ForgotPassword'
import ResetPassword from './pages/auth/ResetPassword'

import AddProduct from './pages/products/AddProduct'
import Products from './pages/products/Products'
import EditProduct from './pages/products/EditProduct'

import Categories from './pages/categories/Categories'

import NewSale from './pages/sales/NewSale'
import Receipts from './pages/receipts/Receipts'

import Users from './pages/users/Users'

import './App.css'

export default function App () {
  return (
    <Routes>
      {/* =====================================
          RUTAS PÚBLICAS
      ===================================== */}

      <Route path='/login' element={<Login />} />

      <Route path='/recuperar-contrasena' element={<ForgotPassword />} />

      <Route path='/restablecer-contrasena' element={<ResetPassword />} />

      {/* =====================================
          PANEL ADMINISTRATIVO PRIVADO
      ===================================== */}

      <Route element={<ProtectedRoute />}>
        <Route path='/' element={<AdminLayout />}>
          {/* INICIO */}

          <Route
            index
            element={
              <ProtectedRoute permissions={['dashboard.view', 'prices.lookup']}>
                <Dashboard />
              </ProtectedRoute>
            }
          />

          {/* VENTAS */}

          <Route
            path='ventas/nueva'
            element={
              <ProtectedRoute permission='sales.create'>
                <NewSale />
              </ProtectedRoute>
            }
          />

          {/* COMPROBANTES */}

          <Route
            path='comprobantes'
            element={
              <ProtectedRoute permissions={['receipts.view', 'sales.view']}>
                <Receipts />
              </ProtectedRoute>
            }
          />

          {/* AGREGAR PRODUCTO */}

          <Route
            path='productos/nuevo'
            element={
              <ProtectedRoute permission='products.create'>
                <AddProduct />
              </ProtectedRoute>
            }
          />

          {/* LISTADO DE PRODUCTOS */}

          <Route
            path='productos'
            element={
              <ProtectedRoute permission='products.view'>
                <Products />
              </ProtectedRoute>
            }
          />

          {/* EDITAR PRODUCTO */}

          <Route
            path='productos/:id/editar'
            element={
              <ProtectedRoute
                permissions={['products.view', 'products.edit']}
                requireAll
              >
                <EditProduct />
              </ProtectedRoute>
            }
          />

          {/* CATEGORÍAS */}

          <Route
            path='categorias'
            element={
              <ProtectedRoute
                permissions={[
                  'categories.view',
                  'categories.create',
                  'categories.edit',
                  'categories.delete'
                ]}
              >
                <Categories />
              </ProtectedRoute>
            }
          />

          {/* USUARIOS Y PERMISOS */}

          <Route
            path='usuarios'
            element={
              <ProtectedRoute adminOnly>
                <Users />
              </ProtectedRoute>
            }
          />

          {/* PÁGINA NO ENCONTRADA */}

          <Route
            path='*'
            element={
              <PlaceholderPage
                title='Página no encontrada'
                description='La sección solicitada no existe.'
                icon={CircleAlert}
              />
            }
          />
        </Route>
      </Route>
    </Routes>
  )
}
