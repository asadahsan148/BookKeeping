// src/api/client.ts — Full API client with all endpoints
import axios from 'axios'
import { useAuthStore } from '@/store/authStore'

const api = axios.create({
  baseURL: '/api',
  headers: { 'Content-Type': 'application/json' },
})

api.interceptors.request.use((config) => {
  const token = useAuthStore.getState().accessToken
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

api.interceptors.response.use(
  (res) => res,
  async (err) => {
    const original = err.config
    if (err.response?.status === 401 && !original._retry) {
      original._retry = true
      const store = useAuthStore.getState()
      try {
        const { data } = await axios.post('/api/auth/refresh', { refreshToken: store.refreshToken })
        useAuthStore.setState({ accessToken: data.accessToken })
        original.headers.Authorization = `Bearer ${data.accessToken}`
        return api(original)
      } catch {
        store.clearAuth()
        window.location.href = '/login'
      }
    }
    return Promise.reject(err)
  }
)

export default api

export const authApi = {
  login:   (email: string, password: string) => api.post('/auth/login', { email, password }),
  logout:  () => api.post('/auth/logout'),
  refresh: (refreshToken: string) => api.post('/auth/refresh', { refreshToken }),
  me:      () => api.get('/auth/me'),
}

export const salesApi = {
  list:              (params?: Record<string, unknown>) => api.get('/sales', { params }),
  get:               (id: string) => api.get(`/sales/${id}`),
  create:            (data: unknown) => api.post('/sales', data),
  update:            (id: string, data: unknown) => api.put(`/sales/${id}`, data),
  delete:            (id: string) => api.delete(`/sales/${id}`),
  submitEditRequest: (id: string, data: unknown) => api.post(`/sales/${id}/edit-request`, data),
  getHistory:        (id: string) => api.get(`/sales/${id}/history`),
}

export const dashboardApi = {
  kpis:            (params?: Record<string, unknown>) => api.get('/dashboard/kpis', { params }),
  statusBreakdown: (params?: Record<string, unknown>) => api.get('/dashboard/status-breakdown', { params }),
  paymentBreakdown:(params?: Record<string, unknown>) => api.get('/dashboard/payment-breakdown', { params }),
}

export const reportsApi = {
  commissions: (params?: Record<string, unknown>) => api.get('/reports/commissions', { params }),
  chargebacks: (params?: Record<string, unknown>) => api.get('/reports/chargebacks', { params }),
  export:      (params?: Record<string, unknown>) => api.get('/reports/export', { params, responseType: 'blob' }),
}

export const editRequestsApi = {
  list:    (params?: Record<string, unknown>) => api.get('/edit-requests', { params }),
  approve: (id: string, comment?: string) => api.post(`/edit-requests/${id}/approve`, { comment }),
  reject:  (id: string, comment?: string) => api.post(`/edit-requests/${id}/reject`, { comment }),
}

export const auditApi = {
  list:      (params?: Record<string, unknown>) => api.get('/audit-logs', { params }),
  forSale:   (saleId: string) => api.get(`/audit-logs/${saleId}`),
}

export const providersApi = {
  list:   () => api.get('/providers'),
  create: (data: unknown) => api.post('/providers', data),
  update: (id: string, data: unknown) => api.put(`/providers/${id}`, data),
  delete: (id: string) => api.delete(`/providers/${id}`),
}

export const usersApi = {
  list:   () => api.get('/users'),
  create: (data: unknown) => api.post('/users', data),
  update: (id: string, data: unknown) => api.put(`/users/${id}`, data),
  delete: (id: string) => api.delete(`/users/${id}`),
}

export const notificationsApi = {
  list:       (params?: Record<string, unknown>) => api.get('/notifications', { params }),
  markRead:   (id: string) => api.put(`/notifications/${id}/read`),
  markAllRead:() => api.put('/notifications/read-all'),
}
