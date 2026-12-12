import { useState } from 'react'
import type { User } from 'firebase/auth'
import { Link } from 'react-router-dom'
import { useOnline } from '../lib/offline'
import type { Role } from '../types'
import { AccountMenu } from './AccountMenu'
import { EyeIcon, PickIcon, PlusIcon } from './Icons'
import { LessonForm } from './LessonForm'
import { Button } from './ui'

export function Header({
  user,
  role,
  realRole,
  previewing,
  onTogglePreview,
}: {
  /** Only signed-in members reach the app (see SignInScreen). */
  user: User
  /** The role the app is acting as: `viewer` while previewing. */
  role: Role
  /** The signed-in member's actual role, which decides whether preview is offered. */
  realRole: Role
  previewing: boolean
  onTogglePreview: () => void
}) {
  const [creating, setCreating] = useState(false)
  const online = useOnline()

  return (
    <header className="sticky top-0 z-40 border-b border-hairline bg-surface/95 pt-[env(safe-area-inset-top)] backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3">
        <Link to="/" className="flex items-center gap-2 text-ink">
          <PickIcon className="h-7 w-7 text-accent" />
          <span className="text-lg font-semibold tracking-tight">Ostadio</span>
        </Link>
        {!online && (
          <span className="rounded-full bg-canvas px-2 py-0.5 text-xs font-medium text-muted ring-1 ring-hairline">
            Offline
          </span>
        )}
        <div className="flex-1" />
        {role === 'owner' && (
          <Link to="/members" className="text-sm text-muted hover:text-ink">
            Members
          </Link>
        )}
        {role !== 'viewer' && (
          <Button variant="primary" onClick={() => setCreating(true)}>
            <PlusIcon className="h-4 w-4" />
            <span className="hidden sm:inline">New lesson</span>
          </Button>
        )}
        {realRole !== 'viewer' && (
          <button
            type="button"
            onClick={onTogglePreview}
            aria-pressed={previewing}
            aria-label={previewing ? 'Exit viewer preview' : 'Preview as a viewer'}
            title={previewing ? 'Exit viewer preview' : 'Preview as a viewer'}
            className={`rounded-lg p-2 transition ${
              previewing
                ? 'bg-accent-soft text-accent'
                : 'text-muted hover:bg-canvas hover:text-ink'
            }`}
          >
            <EyeIcon className="h-5 w-5" />
          </button>
        )}
        <AccountMenu user={user} role={realRole} />
      </div>
      {creating && <LessonForm uid={user.uid} onClose={() => setCreating(false)} />}
    </header>
  )
}
