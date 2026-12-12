/* Ostadio service worker: makes the app usable offline.
 *
 * - App shell: pages fall back to the cached index.html; built assets (hashed, immutable)
 *   are cache-first.
 * - Media: thumbnails, PDF previews and images from Cloud Storage are cached as they're seen.
 * - Videos: the page asks for each played video to be saved (`save-video` message); the
 *   last few are kept and, when offline, served from the cache with the byte ranges players
 *   request. Online, videos always come from the network.
 *
 * Lesson data itself comes from Firestore's own offline cache, not from here.
 */

const VERSION = 'v4'
const SHELL = `ostadio-shell-${VERSION}`
const MEDIA = 'ostadio-media'
const VIDEOS = 'ostadio-videos'
const MAX_ASSETS = 150
const MAX_MEDIA = 400
const MAX_VIDEOS = 7

const STORAGE_HOST = 'firebasestorage.googleapis.com'

self.addEventListener('install', (event) => {
  event.waitUntil(precache().then(() => self.skipWaiting()))
})

/** The page plus the scripts and styles it links, so the very first visit already works offline. */
async function precache() {
  const cache = await caches.open(SHELL)
  const response = await fetch('/', { cache: 'no-cache' })
  const html = await response.clone().text()
  await cache.put('/', response)
  const assets = [...html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map((m) => m[1])
  await cache.addAll([
    '/favicon.svg',
    '/manifest.webmanifest',
    '/icons/icon-192.png',
    ...new Set(assets),
  ])
}

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith('ostadio-shell-') && key !== SHELL)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (event) => {
  const request = event.request
  if (request.method !== 'GET') return
  const url = new URL(request.url)

  if (url.origin === self.location.origin) {
    if (request.mode === 'navigate') event.respondWith(page(request))
    else if (url.pathname.startsWith('/assets/')) event.respondWith(asset(request))
    else if (url.pathname !== '/sw.js') event.respondWith(staleWhileRevalidate(SHELL, request))
    return
  }

  // Only file downloads; the SDK's own API calls (metadata, uploads) go straight through.
  if (url.hostname === STORAGE_HOST && url.searchParams.get('alt') === 'media') {
    const path = decodeURIComponent(url.pathname.split('/o/')[1] ?? '')
    if (path.endsWith('/playback.mp4')) event.respondWith(video(request))
    // Originals are never fetched by viewers; everything else is small enough to keep.
    else if (!/\/original\.[^/]+$/.test(path)) event.respondWith(media(request))
  }
})

/** Network first so new deploys show up; the cached shell when offline. */
async function page(request) {
  const cache = await caches.open(SHELL)
  try {
    const response = await fetch(request)
    if (response.ok) cache.put('/', response.clone())
    return response
  } catch {
    return (await cache.match('/')) ?? Response.error()
  }
}

/** Hashed build files never change, so a cached copy is always right. */
async function asset(request) {
  const cache = await caches.open(SHELL)
  const cached = await cache.match(request)
  if (cached) return cached
  const response = await fetch(request)
  if (response.ok) {
    await cache.put(request, response.clone())
    trim(cache, MAX_ASSETS)
  }
  return response
}

async function staleWhileRevalidate(cacheName, request) {
  const cache = await caches.open(cacheName)
  const cached = await cache.match(request)
  const fresh = fetch(request)
    .then((response) => {
      if (response.ok) cache.put(request, response.clone())
      return response
    })
    .catch(() => cached ?? Response.error())
  return cached ?? fresh
}

/**
 * Storage files by URL. <img> requests are no-cors (opaque, and padded to megabytes in the
 * cache), so they're refetched with CORS, which the bucket allows for this site.
 */
async function media(request) {
  const cache = await caches.open(MEDIA)
  const cached = await cache.match(request.url)
  if (cached) return cached
  try {
    const response = await fetch(request.url, { mode: 'cors', credentials: 'omit' })
    if (response.ok) {
      await cache.put(request.url, response.clone())
      trim(cache, MAX_MEDIA)
    }
    return response
  } catch {
    return fetch(request)
  }
}

/**
 * Online, videos always stream from the network, so a saved copy can never get in the way.
 * The saved copy (served with byte ranges) is only for when the network isn't there.
 */
async function video(request) {
  if (self.navigator.onLine !== false) {
    try {
      return await fetch(request)
    } catch {
      // Fall through to the saved copy, if any.
    }
  }
  const cached = await (await caches.open(VIDEOS)).match(request.url)
  return cached ? rangeResponse(cached, request.headers.get('range')) : Response.error()
}

async function rangeResponse(cached, range) {
  const blob = await cached.blob()
  const size = blob.size
  const type = cached.headers.get('content-type') || 'video/mp4'
  if (!range) {
    return new Response(blob, {
      status: 200,
      headers: { 'content-type': type, 'content-length': String(size), 'accept-ranges': 'bytes' },
    })
  }
  const match = /bytes=(\d*)-(\d*)/.exec(range)
  let start = match?.[1] ? Number(match[1]) : NaN
  let end = match?.[2] ? Number(match[2]) : NaN
  if (Number.isNaN(start)) {
    // "bytes=-500": the last 500 bytes.
    start = size - (Number.isNaN(end) ? size : end)
    end = size - 1
  } else if (Number.isNaN(end) || end >= size) {
    end = size - 1
  }
  if (start >= size || start < 0) {
    return new Response(null, { status: 416, headers: { 'content-range': `bytes */${size}` } })
  }
  return new Response(blob.slice(start, end + 1), {
    status: 206,
    headers: {
      'content-type': type,
      'content-range': `bytes ${start}-${end}/${size}`,
      'content-length': String(end - start + 1),
      'accept-ranges': 'bytes',
    },
  })
}

self.addEventListener('message', (event) => {
  const data = event.data
  if (data?.type === 'save-video' && typeof data.url === 'string') {
    event.waitUntil(saveVideo(data.url))
  } else if (data?.type === 'saved-videos') {
    event.waitUntil(reportSaved())
  }
})

/** Keeps the most recently played videos; replaying one moves it to the front. */
async function saveVideo(url) {
  const cache = await caches.open(VIDEOS)
  let response = await cache.match(url)
  if (response) {
    await cache.delete(url)
  } else {
    // Only a complete download is kept: a cut-off copy would fail to play offline.
    try {
      const fetched = await fetch(url, { mode: 'cors', credentials: 'omit' })
      if (fetched.status !== 200) return
      const blob = await fetched.blob()
      const expected = Number(fetched.headers.get('content-length'))
      if (!blob.size || (expected && blob.size !== expected)) return
      response = new Response(blob, {
        headers: { 'content-type': fetched.headers.get('content-type') || 'video/mp4' },
      })
    } catch {
      return
    }
  }
  await cache.put(url, response)
  await trim(cache, MAX_VIDEOS)
  await reportSaved()
}

async function reportSaved() {
  const cache = await caches.open(VIDEOS)
  const urls = (await cache.keys()).map((request) => request.url)
  const clients = await self.clients.matchAll()
  clients.forEach((client) => client.postMessage({ type: 'saved-videos', urls }))
}

/** Drops the oldest entries (caches list keys in insertion order). */
async function trim(cache, max) {
  const keys = await cache.keys()
  await Promise.all(keys.slice(0, Math.max(0, keys.length - max)).map((key) => cache.delete(key)))
}
