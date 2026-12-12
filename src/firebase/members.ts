import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore'
import type { Member, Role } from '../types'
import { db } from './config'

function memberRef(email: string) {
  return doc(db, 'members', email.trim().toLowerCase())
}

export function subscribeToMember(
  email: string,
  callback: (member: Member | null) => void,
  onError: (error: Error) => void,
) {
  return onSnapshot(
    memberRef(email),
    (snap) => callback(snap.exists() ? ({ email: snap.id, ...snap.data() } as Member) : null),
    onError,
  )
}

export function subscribeToMembers(callback: (members: Member[]) => void) {
  return onSnapshot(collection(db, 'members'), (snap) => {
    const members = snap.docs.map((d) => ({ email: d.id, ...d.data() }) as Member)
    callback(members.sort((a, b) => a.email.localeCompare(b.email)))
  })
}

export function addMember(email: string, role: Role, addedBy: string) {
  return setDoc(memberRef(email), { role, addedBy, addedAt: serverTimestamp() })
}

export function setMemberRole(email: string, role: Role) {
  return updateDoc(memberRef(email), { role })
}

export function removeMember(email: string) {
  return deleteDoc(memberRef(email))
}
