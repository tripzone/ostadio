import { useEffect, useState } from 'react'
import type { User } from 'firebase/auth'
import { subscribeToMember } from '../firebase/members'
import type { Member } from '../types'

export function useMembership(user: User | null) {
  const [member, setMember] = useState<Member | null>(null)
  const [loadedFor, setLoadedFor] = useState<string | null>(null)

  useEffect(() => {
    const email = user?.email
    if (!email) return
    return subscribeToMember(
      email,
      (next) => {
        setMember(next)
        setLoadedFor(email)
      },
      () => {
        setMember(null)
        setLoadedFor(email)
      },
    )
  }, [user?.email])

  return { member, loading: Boolean(user?.email) && loadedFor !== user?.email }
}
