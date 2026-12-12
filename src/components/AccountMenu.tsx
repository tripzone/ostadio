import { useEffect, useRef, useState } from 'react'
import type { User } from 'firebase/auth'
import { signOutUser } from '../firebase/auth'
import { setTheme, useTheme } from '../lib/theme'
import type { Role } from '../types'

const ROLE_LABELS: Record<Role, string> = {
  owner: 'Owner',
  editor: 'Editor',
  viewer: 'Viewer',
}

export function AccountMenu({ user, role }: { user: User; role: Role }) {
  const [open, setOpen] = useState(false)
  const theme = useTheme()
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onPointerDown = (event: PointerEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false)
    }
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && setOpen(false)
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Account menu"
        className="h-8 w-8 overflow-hidden rounded-full border border-hairline bg-canvas text-xs font-medium text-muted focus:ring-2 focus:ring-accent focus:outline-none"
      >
        {user.photoURL ? (
          <img src={user.photoURL} alt="" referrerPolicy="no-referrer" className="h-full w-full" />
        ) : (
          user.email?.[0]?.toUpperCase()
        )}
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 mt-2 w-64 overflow-hidden rounded-xl border border-hairline bg-surface shadow-lg"
        >
          <div className="border-b border-hairline px-4 py-3">
            {user.displayName && (
              <p className="truncate text-sm font-medium text-ink">{user.displayName}</p>
            )}
            <p className="truncate text-xs text-muted">{user.email}</p>
            <p className="mt-1 text-xs text-muted">{ROLE_LABELS[role]}</p>
          </div>
          <button
            type="button"
            role="menuitemcheckbox"
            aria-checked={theme === 'dark'}
            onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
            className="flex w-full items-center justify-between px-4 py-2.5 text-left text-sm text-ink hover:bg-canvas"
          >
            Dark mode
            <span
              className={`relative h-5 w-9 rounded-full transition-colors ${
                theme === 'dark' ? 'bg-accent' : 'bg-hairline'
              }`}
            >
              <span
                className={`absolute top-0.5 left-0.5 h-4 w-4 rounded-full bg-white shadow transition-transform ${
                  theme === 'dark' ? 'translate-x-4' : ''
                }`}
              />
            </span>
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false)
              signOutUser()
            }}
            className="w-full border-t border-hairline px-4 py-2.5 text-left text-sm text-ink hover:bg-canvas"
          >
            Sign out
          </button>
        </div>
      )}
    </div>
  )
}
