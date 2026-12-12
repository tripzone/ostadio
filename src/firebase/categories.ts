import { collection, doc, onSnapshot, serverTimestamp, setDoc } from 'firebase/firestore'
import type { Category } from '../types'
import { db } from './config'

export function subscribeToCategories(callback: (categories: Category[]) => void) {
  return onSnapshot(collection(db, 'categories'), (snap) => {
    const categories = snap.docs.map((d) => ({ ...d.data(), id: d.id }) as Category)
    callback(categories.sort((a, b) => a.order - b.order || a.name.localeCompare(b.name)))
  })
}

/**
 * The doc id is derived from the name, so two editors adding "Rhythm" at once end up with
 * one category (rules allow create but not overwrite).
 */
export async function createCategory(name: string, order: number, uid: string) {
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
  const ref = slug ? doc(db, 'categories', slug) : doc(collection(db, 'categories'))
  await setDoc(ref, { name, order, createdBy: uid, createdAt: serverTimestamp() })
}
