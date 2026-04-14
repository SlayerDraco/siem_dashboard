import axios from 'axios'

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'

const api = axios.create({
  baseURL: API_BASE,
  timeout: 30000,
})

// Attach JWT token to every request
api.interceptors.request.use((config) => {
  if (typeof window !== 'undefined') {
    const token = localStorage.getItem('siem_token')
    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    }
  }
  return config
})

// Redirect to login on 401
api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401 && typeof window !== 'undefined') {
      localStorage.removeItem('siem_token')
      localStorage.removeItem('siem_user')
      window.location.href = '/login'
    }
    return Promise.reject(err)
  }
)

export default api

// --- Auth ---
export const login = (username: string, password: string) =>
  api.post('/api/auth/login', { username, password })

export const getMe = () => api.get('/api/auth/me')

// --- Logs ---
export const queryLogs = (params: Record<string, unknown>) =>
  api.get('/api/logs/', { params })

export const ingestLog = (payload: Record<string, unknown>) =>
  api.post('/api/logs/ingest', payload)

export const getLog = (id: string) =>
  api.get(`/api/logs/${id}`)

// --- Alerts ---
export const listAlerts = (params?: Record<string, unknown>) =>
  api.get('/api/alerts/', { params })

export const getAlert = (id: string) =>
  api.get(`/api/alerts/${id}`)

export const updateAlert = (id: string, data: Record<string, unknown>) =>
  api.patch(`/api/alerts/${id}`, data)

export const getAlertStats = () =>
  api.get('/api/alerts/stats')

// --- Stats ---
export const getOverview = () =>
  api.get('/api/stats/overview')

export const getTimeline = (params?: Record<string, unknown>) =>
  api.get('/api/stats/timeline', { params })

export const getGeoData = (params?: Record<string, unknown>) =>
  api.get('/api/stats/geo', { params })

export const getTopIPs = (params?: Record<string, unknown>) =>
  api.get('/api/stats/top-ips', { params })

export const getMitreCoverage = () =>
  api.get('/api/stats/mitre')

// --- Search ---
export const runSearch = (payload: Record<string, unknown>) =>
  api.post('/api/search/', payload)

export const pivotInvestigation = (params: Record<string, unknown>) =>
  api.get('/api/search/pivot', { params })

export const getSavedSearches = () =>
  api.get('/api/search/saved')

export const saveSearch = (data: Record<string, unknown>) =>
  api.post('/api/search/saved', data)

export const deleteSavedSearch = (id: string) =>
  api.delete(`/api/search/saved/${id}`)

// --- Simulation ---
export const getScenarios = () =>
  api.get('/api/simulation/scenarios')

export const runSimulation = (scenario: string, options?: Record<string, unknown>) =>
  api.post('/api/simulation/run', { scenario, ...options })

export const runFullAttack = () =>
  api.post('/api/simulation/full-attack')

// --- WebSocket ---
export const createEventSocket = (): WebSocket => {
  const wsBase = (process.env.NEXT_PUBLIC_WS_URL || 'ws://localhost:8000').replace(/^http/, 'ws')
  return new WebSocket(`${wsBase}/ws/events`)
}

export const createLogStreamSocket = (): WebSocket => {
  const wsBase = (process.env.NEXT_PUBLIC_WS_URL || 'ws://localhost:8000').replace(/^http/, 'ws')
  return new WebSocket(`${wsBase}/ws/logs/stream`)
}
