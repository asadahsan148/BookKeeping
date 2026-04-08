// src/store/authStore.ts
import { create } from 'zustand'
import { persist } from 'zustand/middleware'

interface User {
  id: string
  name: string
  email: string
  role: 'super_admin' | 'admin' | 'agent' | 'viewer'
}

interface AuthState {
  user: User | null
  accessToken: string | null
  refreshToken: string | null
  setAuth: (user: User, accessToken: string, refreshToken: string) => void
  clearAuth: () => void
  isAuthenticated: () => boolean
  hasRole: (...roles: string[]) => boolean
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      accessToken: null,
      refreshToken: null,

      setAuth: (user, accessToken, refreshToken) =>
        set({ user, accessToken, refreshToken }),

      clearAuth: () => set({ user: null, accessToken: null, refreshToken: null }),

      isAuthenticated: () => !!get().accessToken && !!get().user,

      hasRole: (...roles) => {
        const user = get().user
        if (!user) return false
        const hierarchy: Record<string, number> = {
          viewer: 0, agent: 1, admin: 2, super_admin: 3,
        }
        const userLevel = hierarchy[user.role] ?? -1
        const required = Math.min(...roles.map((r) => hierarchy[r] ?? 99))
        return userLevel >= required
      },
    }),
    {
      name: 'auth-storage',
      partialize: (s) => ({ user: s.user, refreshToken: s.refreshToken }),
    }
  )
)
