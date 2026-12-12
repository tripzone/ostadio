import { useSyncExternalStore } from 'react'

export type Theme = 'light' | 'dark'

/** Same key as the pre-paint script in index.html. */
const STORAGE_KEY = 'ostadio-theme'

const listeners = new Set<() => void>()

function current(): Theme {
  return document.documentElement.classList.contains('dark') ? 'dark' : 'light'
}

export function setTheme(theme: Theme) {
  document.documentElement.classList.toggle('dark', theme === 'dark')
  try {
    localStorage.setItem(STORAGE_KEY, theme)
  } catch {
    // Private mode etc.: the choice just won't survive a reload.
  }
  listeners.forEach((listener) => listener())
}

export function useTheme() {
  return useSyncExternalStore((listener) => {
    listeners.add(listener)
    return () => listeners.delete(listener)
  }, current)
}
