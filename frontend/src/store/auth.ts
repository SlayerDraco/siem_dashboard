import { create } from 'zustand'
import { User } from '@/types'

interface AuthState {
  user: User | null
  token: string | null
  isAuthenticated: boolean
  setAuth: (user: User, token: string) => void
  logout: () => void
  loadFromStorage: () => void
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  token: null,
  isAuthenticated: false,

  setAuth: (user, token) => {
    if (typeof window !== 'undefined') {
      localStorage.setItem('siem_token', token)
      localStorage.setItem('siem_user', JSON.stringify(user))
    }
    set({ user, token, isAuthenticated: true })
  },

  logout: () => {
    if (typeof window !== 'undefined') {
      localStorage.removeItem('siem_token')
      localStorage.removeItem('siem_user')
    }
    set({ user: null, token: null, isAuthenticated: false })
  },

  loadFromStorage: () => {
    if (typeof window !== 'undefined') {
      const token = localStorage.getItem('siem_token')
      const userStr = localStorage.getItem('siem_user')
      if (token && userStr) {
        try {
          const user = JSON.parse(userStr) as User
          set({ user, token, isAuthenticated: true })
        } catch {
          localStorage.removeItem('siem_token')
          localStorage.removeItem('siem_user')
        }
      }
    }
  },
}))
