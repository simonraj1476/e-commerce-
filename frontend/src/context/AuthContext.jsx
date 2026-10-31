import { createContext, useContext, useEffect, useState } from 'react'
import api from '../services/api'
import { clearAuthTokens, getAuthToken, isNativeAuthStorage, setAuthTokens } from '../services/authStorage'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    if (isNativeAuthStorage) return null
    try { return JSON.parse(localStorage.getItem('sm_user')) } catch { return null }
  })
  const [ready, setReady] = useState(false)

  useEffect(() => {
    let active = true
    const restoreSession = async () => {
      try {
        if (!await getAuthToken('sm_access')) return
        const { data } = await api.get('/auth/me/')
        if (!active) return
        setUser(data)
        if (!isNativeAuthStorage) {
          try { localStorage.setItem('sm_user', JSON.stringify(data)) } catch { /* Cached profile data is optional. */ }
        }
      } catch (error) {
        if (active && error.response?.status === 401) {
          await clearAuthTokens()
          try { localStorage.removeItem('sm_user') } catch { /* Cached profile data is optional. */ }
          setUser(null)
        }
      } finally {
        if (active) setReady(true)
      }
    }
    void restoreSession()
    return () => { active = false }
  }, [])

  const acceptSession = async (payload) => {
    await setAuthTokens(payload.access, payload.refresh)
    if (!isNativeAuthStorage) {
      try { localStorage.setItem('sm_user', JSON.stringify(payload.user)) } catch { /* Cached profile data is optional. */ }
    }
    setUser(payload.user)
  }

  const logout = async () => {
    const refresh = await getAuthToken('sm_refresh')
    try { if (refresh) await api.post('/auth/logout/', { refresh }) }
    finally {
      try { await clearAuthTokens() }
      finally {
        try { localStorage.removeItem('sm_user') } catch { /* Cached profile data is optional. */ }
        setUser(null)
      }
    }
  }

  return <AuthContext.Provider value={{ user, ready, acceptSession, logout }}>{children}</AuthContext.Provider>
}

export const useAuth = () => useContext(AuthContext)
