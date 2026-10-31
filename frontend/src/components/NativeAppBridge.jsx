import { App } from '@capacitor/app'
import { Browser } from '@capacitor/browser'
import { Capacitor } from '@capacitor/core'
import { StatusBar, Style } from '@capacitor/status-bar'
import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'

export default function NativeAppBridge() {
  const navigate = useNavigate()

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return undefined

    let disposed = false
    let backListener
    App.addListener('backButton', () => {
      if (Number.isInteger(window.history.state?.idx) && window.history.state.idx > 0) navigate(-1)
      else App.exitApp()
    }).then((listener) => {
      if (disposed) listener.remove()
      else backListener = listener
    }).catch(() => undefined)

    const openExternalLink = (event) => {
      const anchor = event.target.closest?.('a[href]')
      if (!anchor || anchor.hasAttribute('download')) return

      let url
      try { url = new URL(anchor.href) } catch { return }
      if (!['http:', 'https:'].includes(url.protocol) || url.origin === window.location.origin) return

      event.preventDefault()
      void Browser.open({ url: url.href }).catch(() => { window.location.href = url.href })
    }
    document.addEventListener('click', openExternalLink)

    void Promise.all([
      StatusBar.setOverlaysWebView({ overlay: false }),
      StatusBar.setBackgroundColor({ color: '#f7f9f7' }),
      StatusBar.setStyle({ style: Style.Dark }),
    ]).catch(() => undefined)

    return () => {
      disposed = true
      backListener?.remove()
      document.removeEventListener('click', openExternalLink)
    }
  }, [navigate])

  return null
}