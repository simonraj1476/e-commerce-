import { Capacitor } from '@capacitor/core'
import { SecureStoragePlugin } from 'capacitor-secure-storage-plugin'

const nativeRuntime = Capacitor.isNativePlatform()
export const isNativeAuthStorage = nativeRuntime
const tokenKeys = ['sm_access', 'sm_refresh']
let legacyTokensRemoved = false

function clearLegacyTokens() {
  if (!nativeRuntime || legacyTokensRemoved) return
  try {
    tokenKeys.forEach((key) => localStorage.removeItem(key))
    localStorage.removeItem('sm_user')
  } catch {
    // Secure storage remains authoritative when WebView storage is unavailable.
  }
  legacyTokensRemoved = true
}

export async function getAuthToken(key) {
  if (!tokenKeys.includes(key)) throw new Error('Unsupported authentication token.')
  if (!nativeRuntime) {
    try { return localStorage.getItem(key) } catch { return null }
  }

  clearLegacyTokens()
  try {
    const result = await SecureStoragePlugin.get({ key })
    return result.value || null
  } catch (error) {
    if (/not found|does not exist|no value/i.test(error?.message || '')) return null
    throw error
  }
}

export async function setAuthToken(key, value) {
  if (!tokenKeys.includes(key)) throw new Error('Unsupported authentication token.')
  if (!nativeRuntime) {
    localStorage.setItem(key, value)
    return
  }

  clearLegacyTokens()
  await SecureStoragePlugin.set({ key, value })
}

export async function setAuthTokens(access, refresh) {
  try {
    await setAuthToken('sm_access', access)
    await setAuthToken('sm_refresh', refresh)
  } catch (error) {
    await clearAuthTokens()
    throw error
  }
}

export async function clearAuthTokens() {
  if (!nativeRuntime) {
    try { tokenKeys.forEach((key) => localStorage.removeItem(key)) } catch { /* Storage is optional on the web. */ }
    return
  }

  clearLegacyTokens()
  await Promise.all(tokenKeys.map((key) => SecureStoragePlugin.remove({ key }).catch(() => undefined)))
  try { localStorage.removeItem('sm_user') } catch { /* Cached profile data is optional. */ }
}