// src/App.tsx
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { useAuthStore } from '@/store/authStore'
import Layout from '@/components/Layout'
import LoginPage from '@/pages/LoginPage'
import DashboardPage from '@/pages/DashboardPage'
import SalesPage from '@/pages/SalesPage'
import ReportsPage from '@/pages/ReportsPage'
import AuditLogPage from '@/pages/AuditLogPage'
import EditRequestsPage from '@/pages/EditRequestsPage'
import UsersPage from '@/pages/UsersPage'
import ProvidersPage from '@/pages/ProvidersPage'

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)
  return isAuthenticated() ? <>{children}</> : <Navigate to="/login" replace />
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route
          path="/"
          element={
            <ProtectedRoute>
              <Layout />
            </ProtectedRoute>
          }
        >
          <Route index element={<Navigate to="/dashboard" replace />} />
          <Route path="dashboard"     element={<DashboardPage />} />
          <Route path="sales"         element={<SalesPage />} />
          <Route path="reports"       element={<ReportsPage />} />
          <Route path="audit-log"     element={<AuditLogPage />} />
          <Route path="edit-requests" element={<EditRequestsPage />} />
          <Route path="users"         element={<UsersPage />} />
          <Route path="providers"     element={<ProvidersPage />} />
        </Route>
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </BrowserRouter>
  )
}
