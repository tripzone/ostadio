import { useEffect, useState } from 'react'
import { getDownloadURL, ref } from 'firebase/storage'
import { storage } from '../firebase/config'

// Download URLs are stable for a file's lifetime, so resolve each path only once.
const cache = new Map<string, Promise<string>>()

/** Resolved URLs are also kept in localStorage, so files saved for offline use (thumbnails,
 * recent videos) can still be found without asking Storage for their URL. */
const STORAGE_KEY = 'ostadio-urls'
function loadResolved() {
  try {
    return new Map<string, string>(
      Object.entries(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}')),
    )
  } catch {
    return new Map<string, string>()
  }
}
function persistResolved() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(Object.fromEntries(resolvedUrls)))
  } catch {
    // Full or blocked storage: URLs are just resolved again next time (online).
  }
}

/** URLs already resolved, so a newly mounted player gets its src in its first render. That
 * keeps playback inside the tap/keypress that opened it, which iOS needs to allow sound. */
const resolvedUrls = loadResolved()

export function useStorageUrl(path: string | undefined) {
  const [resolved, setResolved] = useState<{ path: string; url: string } | null>(null)

  useEffect(() => {
    if (!path || resolvedUrls.has(path)) return
    let promise = cache.get(path)
    if (!promise) {
      promise = getDownloadURL(ref(storage, path))
      promise.then(
        (url) => {
          resolvedUrls.set(path, url)
          persistResolved()
        },
        () => cache.delete(path),
      )
      cache.set(path, promise)
    }
    let active = true
    promise.then(
      (url) => active && setResolved({ path, url }),
      () => {},
    )
    return () => {
      active = false
    }
  }, [path])

  if (resolved && resolved.path === path) return resolved.url
  return (path && resolvedUrls.get(path)) || null
}
