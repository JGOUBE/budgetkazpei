import { useEffect } from 'react'
import { Capacitor } from '@capacitor/core'
import { fetchVerifiedManifest, scheduleVerifiedUpdate } from '../../services/androidOtaProtocol.mjs'

const config = {
  nativeVersion: import.meta.env.VITE_ANDROID_OTA_NATIVE_VERSION,
  nativeCode: Number(import.meta.env.VITE_ANDROID_OTA_NATIVE_CODE),
  publicSpki: import.meta.env.VITE_ANDROID_OTA_PUBLIC_KEY,
}
let checking = false
let lastCheck = 0

// Mounted below the error boundary: a failed React boot is not acknowledged.
export default function AndroidLiveUpdate() {
  useEffect(() => {
    if (!Capacitor.isNativePlatform() || Capacitor.getPlatform() !== 'android' ||
        !Capacitor.isPluginAvailable('CapacitorUpdater')) return
    let disposed = false
    let plugin
    const check = async () => {
      if (disposed || !plugin || document.visibilityState === 'hidden' || !navigator.onLine ||
          !config.publicSpki || !Number.isSafeInteger(config.nativeCode) || config.nativeCode < 1 ||
          checking || Date.now() - lastCheck < 15 * 60 * 1000) return
      checking = true
      lastCheck = Date.now()
      try {
        const builtin = await plugin.getBuiltinVersion()
        if (builtin.version !== config.nativeVersion) return
        const m = await fetchVerifiedManifest(config)
        if (!disposed && m) await scheduleVerifiedUpdate(plugin, m, localStorage)
      } catch {
        // Offline, invalid releases or failed downloads must never block the app.
      } finally { checking = false }
    }
    const timer = setTimeout(async () => {
      try {
        const { CapacitorUpdater } = await import('@capgo/capacitor-updater')
        if (disposed) return
        plugin = CapacitorUpdater
        // Capgo's native watchdog rolls back if the new bundle fails to boot.
        await plugin.notifyAppReady()
        if (!disposed) await check()
      } catch { /* The locally installed application remains usable. */ }
    }, 3000)
    document.addEventListener('visibilitychange', check)
    window.addEventListener('online', check)
    const interval = setInterval(check, 15 * 60 * 1000)
    return () => {
      disposed = true
      clearTimeout(timer)
      clearInterval(interval)
      document.removeEventListener('visibilitychange', check)
      window.removeEventListener('online', check)
    }
  }, [])
  return null
}
