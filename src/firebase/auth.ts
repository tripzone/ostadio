import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type User,
} from 'firebase/auth'
import { auth } from './config'

const googleProvider = new GoogleAuthProvider()

export function subscribeToAuthState(callback: (user: User | null) => void) {
  return onAuthStateChanged(auth, callback)
}

/** Popup sign-in, falling back to a full-page redirect where popups can't open (some
 * installed-app and in-app browsers). */
export async function signInWithGoogle() {
  try {
    const { user } = await signInWithPopup(auth, googleProvider)
    return user
  } catch (err) {
    const code = (err as { code?: string }).code
    if (
      code === 'auth/popup-blocked' ||
      code === 'auth/operation-not-supported-in-this-environment'
    ) {
      await signInWithRedirect(auth, googleProvider)
      return null
    }
    throw err
  }
}

export function signOutUser() {
  return signOut(auth)
}
