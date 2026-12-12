import { useEffect, useState } from 'react'
import { Navigate, Route, Routes, useLocation, useNavigationType } from 'react-router-dom'
import { Header } from './components/Header'
import { SignInScreen } from './components/SignInScreen'
import { LessonGrid } from './components/LessonGrid'
import { LessonPage } from './components/LessonPage'
import { MembersPage } from './components/MembersPage'
import { firebaseConfigured } from './firebase/config'
import { useAuth } from './hooks/useAuth'
import { LibraryProvider } from './hooks/useLibrary'
import { useMembership } from './hooks/useMembership'
import type { Role } from './types'

function SetupNotice() {
  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center gap-3 px-6 text-center">
      <h1 className="text-xl font-semibold text-ink">Connect Firebase to continue</h1>
      <p className="text-sm text-muted">
        Copy <code className="rounded bg-surface px-1">.env.example</code> to{' '}
        <code className="rounded bg-surface px-1">.env</code> and fill in your Firebase web app
        config.
      </p>
    </div>
  )
}

/**
 * Client-side navigation keeps the previous page's scroll, so opening a lesson from far down the
 * grid landed near its bottom. New pages start at the top; Back/Forward keep their position.
 */
function ScrollToTop() {
  const { pathname } = useLocation()
  const navigationType = useNavigationType()
  useEffect(() => {
    if (navigationType !== 'POP') window.scrollTo(0, 0)
  }, [pathname, navigationType])
  return null
}

/** Key for an editor's "see it as a viewer" toggle; kept for this tab only. */
const PREVIEW_KEY = 'ostadio-preview'

function readPreview() {
  try {
    return sessionStorage.getItem(PREVIEW_KEY) === '1'
  } catch {
    return false
  }
}

function Loading() {
  return (
    <div className="flex min-h-screen items-center justify-center text-sm text-muted">Loading…</div>
  )
}

export default function App() {
  const { user, loading } = useAuth()
  const { member, loading: memberLoading } = useMembership(user)
  const [previewing, setPreviewing] = useState(readPreview)

  function togglePreview() {
    setPreviewing((on) => {
      try {
        sessionStorage.setItem(PREVIEW_KEY, on ? '0' : '1')
      } catch {
        // Private mode etc.: preview just won't survive a reload.
      }
      return !on
    })
  }

  if (!firebaseConfigured) return <SetupNotice />
  if (loading || memberLoading) return <Loading />

  // Only members get in: signed-out visitors sign in, and accounts not on the list wait to be
  // added (the Firestore and Storage rules enforce the same).
  if (!user || !member) return <SignInScreen user={user} />

  // The members list decides who can edit. Previewing shows an
  // editor exactly what viewer members see by acting as a viewer everywhere.
  const realRole: Role = member.role
  const isPreviewing = previewing && realRole !== 'viewer'
  const role: Role = isPreviewing ? 'viewer' : realRole

  return (
    <LibraryProvider>
      <ScrollToTop />
      <div className="min-h-screen">
        <Header
          user={user}
          role={role}
          realRole={realRole}
          previewing={isPreviewing}
          onTogglePreview={togglePreview}
        />
        <main className="mx-auto max-w-6xl px-4 py-6">
          <Routes>
            <Route path="/" element={<LessonGrid />} />
            <Route
              path="/lessons/:lessonId"
              element={<LessonPage uid={user?.uid ?? null} role={role} />}
            />
            {role === 'owner' && member && (
              <Route path="/members" element={<MembersPage currentEmail={member.email} />} />
            )}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
      </div>
    </LibraryProvider>
  )
}
