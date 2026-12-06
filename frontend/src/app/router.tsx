import { createBrowserRouter, Navigate } from 'react-router'
import { AppShell } from '@/components/layout/AppShell'
import { LoginPage } from '@/features/auth/LoginPage'
import { RequireAuth } from './RequireAuth'

// Each page loads on demand so the first screen stays light
export const router = createBrowserRouter([
  { path: '/login', element: <LoginPage /> },
  {
    element: <RequireAuth />,
    children: [
      {
        element: <AppShell />,
        children: [
          {
            index: true,
            lazy: () => import('@/features/dashboard/DashboardPage').then((m) => ({ Component: m.DashboardPage })),
          },
          {
            path: 'products',
            lazy: () => import('@/features/products/ProductsPage').then((m) => ({ Component: m.ProductsPage })),
          },
          {
            path: 'products/new',
            lazy: () => import('@/features/products/ProductFormPage').then((m) => ({ Component: m.ProductFormPage })),
          },
          {
            path: 'products/:id',
            lazy: () => import('@/features/products/ProductFormPage').then((m) => ({ Component: m.ProductFormPage })),
          },
          {
            path: 'sales',
            lazy: () => import('@/features/sales/SalesPage').then((m) => ({ Component: m.SalesPage })),
          },
          {
            path: 'reports',
            lazy: () => import('@/features/reports/ReportsPage').then((m) => ({ Component: m.ReportsPage })),
          },
          {
            path: 'customers',
            lazy: () => import('@/features/customers/CustomersPage').then((m) => ({ Component: m.CustomersPage })),
          },
          { path: '*', element: <Navigate to="/" replace /> },
        ],
      },
    ],
  },
])
