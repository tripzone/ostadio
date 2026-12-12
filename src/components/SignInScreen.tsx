import { useState } from 'react'
import type { User } from 'firebase/auth'
import { signInWithGoogle, signOutUser } from '../firebase/auth'
import { PickIcon } from './Icons'
import { Button } from './ui'

/**
 * The gate in front of the library: signing in, then waiting to be added as a member.
 * Everything else needs a membership, which the Firestore and Storage rules enforce too.
 */
export function SignInScreen({ user }: { user: User | null }) {
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function handleSignIn() {
    setError(null)
    setBusy(true)
    try {
      await signInWithGoogle()
    } catch (err) {
      const code = (err as { code?: string }).code
      if (code !== 'auth/popup-closed-by-user' && code !== 'auth/cancelled-popup-request') {
        setError('Sign-in didn’t work. Please try again.')
      }
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-6 px-6 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] text-center">
      <PickIcon className="h-16 w-16 text-accent" />
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold tracking-tight text-ink">Ostadio</h1>
        {user ? (
          <p className="max-w-sm text-sm text-muted">
            You’re signed in as <span className="font-medium text-ink">{user.email}</span>, but this
            account hasn’t been added yet. Ask the class owner to add it as a member, then come
            back.
          </p>
        ) : (
          <p className="max-w-sm text-base text-muted">Log in to view Ostad’s videos</p>
        )}
      </div>
      {user ? (
        <Button variant="ghost" onClick={() => signOutUser()}>
          Use a different account
        </Button>
      ) : (
        <Button variant="primary" className="px-5 py-2.5" disabled={busy} onClick={handleSignIn}>
          {busy ? 'Logging in…' : 'Log in with Google'}
        </Button>
      )}
      {error && <p className="text-sm text-danger">{error}</p>}
    </div>
  )
}
