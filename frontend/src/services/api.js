import axios from 'axios'
import { Capacitor } from '@capacitor/core'
import { getAuthToken, setAuthToken } from './authStorage'

const configuredApiBaseUrl = import.meta.env.VITE_API_BASE_URL?.trim()
const nativeRuntime = Capacitor.isNativePlatform()
const defaultApiBaseUrl = import.meta.env.PROD ? '/api/v1' : 'http://localhost:8000/api/v1'
const apiBaseUrl = configuredApiBaseUrl || (nativeRuntime ? '' : defaultApiBaseUrl)
export const API_ORIGIN = apiBaseUrl
  ? (/^https?:\/\//i.test(apiBaseUrl) ? new URL(apiBaseUrl).origin : globalThis.location?.origin || '')
  : ''

const api = axios.create({
  timeout: 20000,
  baseURL: apiBaseUrl || undefined,
  headers: { 'Content-Type': 'application/json' },
})

api.interceptors.request.use(async (config) => {
  if (nativeRuntime && !configuredApiBaseUrl) throw new Error('Set VITE_API_BASE_URL to the Django API before building the Android app.')
  const token = await getAuthToken('sm_access')
  if (token) config.headers.Authorization = `Bearer ${token}`
  if (typeof FormData !== 'undefined' && config.data instanceof FormData) config.headers.delete('Content-Type')
  return config
})

let refreshRequest = null
api.interceptors.response.use((response) => {
  if (typeof response.data === 'string' && /^\s*(<!doctype html|<html)/i.test(response.data)) {
    throw new Error('The shop is temporarily unavailable. Please try again shortly.')
  }
  return response
}, async (error) => {
  const config = error.config
  const refresh = await getAuthToken('sm_refresh')
  if (error.response?.status !== 401 || !config || config._retried || !refresh || /\/auth\/(login|register|refresh|logout)\//.test(config.url || '')) throw error
  config._retried = true
  if (!refreshRequest) {
    refreshRequest = api.post('/auth/refresh/', { refresh }).then(({ data }) => {
      return getAuthToken('sm_refresh').then(async (currentRefresh) => {
        if (currentRefresh !== refresh) throw new Error('Session changed. Please sign in again.')
        await setAuthToken('sm_access', data.access)
        if (data.refresh) await setAuthToken('sm_refresh', data.refresh)
        return data.access
      })
    }).finally(() => { refreshRequest = null })
  }
  const access = await refreshRequest
  config.headers.Authorization = `Bearer ${access}`
  return api(config)
})

export function errorMessage(error) {
  const data = error?.response?.data
  if (typeof data === 'string') return data
  if (data?.detail) return data.detail
  if (data && typeof data === 'object') {
    const first = Object.values(data)[0]
    if (Array.isArray(first)) return first[0]
    if (typeof first === 'string') return first
  }
  return error?.message || 'Something went wrong. Please try again.'
}

export default api
