import { useSyncExternalStore } from 'react'

/** Registers the service worker (public/sw.js) that keeps the app usable offline. */
export function registerServiceWorker() {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' }).catch(() => {})
  })
}

/** Asks the service worker to keep this video for offline viewing (the last few are kept). */
export function saveVideoOffline(url: string) {
  navigator.serviceWorker?.controller?.postMessage({ type: 'save-video', url })
}

function subscribeOnline(callback: () => void) {
  window.addEventListener('online', callback)
  window.addEventListener('offline', callback)
  return () => {
    window.removeEventListener('online', callback)
    window.removeEventListener('offline', callback)
  }
}

export function useOnline() {
  return useSyncExternalStore(subscribeOnline, () => navigator.onLine)
}

/** URLs of the videos saved for offline viewing, as last reported by the service worker. */
let savedVideos: string[] = []
const savedListeners = new Set<() => void>()
let listening = false

function subscribeSaved(callback: () => void) {
  savedListeners.add(callback)
  const sw = navigator.serviceWorker
  if (sw && !listening) {
    listening = true
    sw.addEventListener('message', (event: MessageEvent) => {
      if (event.data?.type !== 'saved-videos') return
      savedVideos = event.data.urls
      savedListeners.forEach((listener) => listener())
    })
    sw.ready.then((registration) => registration.active?.postMessage({ type: 'saved-videos' }))
  }
  return () => savedListeners.delete(callback)
}

export function useSavedVideos() {
  return useSyncExternalStore(subscribeSaved, () => savedVideos)
}
