import { Navigate, Outlet, useLocation } from 'react-router'
import { useAuth } from '@/lib/auth'

export function RequireAuth() {
  const { token } = useAuth()
  const location = useLocation()
  if (!token) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />
  return <Outlet />
}
