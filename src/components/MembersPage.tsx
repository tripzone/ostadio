import { useEffect, useState, type FormEvent } from 'react'
import { addMember, removeMember, setMemberRole, subscribeToMembers } from '../firebase/members'
import type { Member, Role } from '../types'
import { Button, inputClass } from './ui'

const ROLES: { value: Role; label: string }[] = [
  { value: 'editor', label: 'Editor — can upload and edit' },
  { value: 'viewer', label: 'Viewer — can watch only' },
  { value: 'owner', label: 'Owner — can also manage members' },
]

export function MembersPage({ currentEmail }: { currentEmail: string }) {
  const [members, setMembers] = useState<Member[]>([])
  const [email, setEmail] = useState('')
  const [role, setRole] = useState<Role>('editor')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => subscribeToMembers(setMembers), [])

  async function handleAdd(event: FormEvent) {
    event.preventDefault()
    setError(null)
    try {
      await addMember(email, role, currentEmail)
      setEmail('')
    } catch {
      setError('Couldn’t add that member.')
    }
  }

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-ink">Members</h1>
        <p className="mt-1 text-sm text-muted">
          People sign in with Google. Only emails listed here can see the lessons.
        </p>
      </div>

      <form onSubmit={handleAdd} className="flex flex-col gap-2 sm:flex-row">
        <input
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="classmate@gmail.com"
          className={inputClass}
        />
        <select
          value={role}
          onChange={(e) => setRole(e.target.value as Role)}
          className={`${inputClass} sm:w-auto`}
        >
          {ROLES.map((r) => (
            <option key={r.value} value={r.value}>
              {r.label}
            </option>
          ))}
        </select>
        <Button type="submit" variant="primary" className="shrink-0">
          Add
        </Button>
      </form>
      {error && <p className="text-sm text-danger">{error}</p>}

      <ul className="divide-y divide-hairline rounded-xl border border-hairline bg-surface">
        {members.map((member) => {
          const isSelf = member.email === currentEmail
          return (
            <li key={member.email} className="flex items-center gap-3 px-4 py-3">
              <span className="min-w-0 flex-1 truncate text-sm text-ink">
                {member.email}
                {isSelf && <span className="text-muted"> (you)</span>}
              </span>
              <select
                value={member.role}
                disabled={isSelf}
                onChange={(e) => setMemberRole(member.email, e.target.value as Role)}
                className="rounded-md border border-hairline bg-surface px-2 py-1 text-sm text-ink disabled:opacity-60"
              >
                <option value="owner">Owner</option>
                <option value="editor">Editor</option>
                <option value="viewer">Viewer</option>
              </select>
              {!isSelf && (
                <Button
                  variant="danger"
                  onClick={() =>
                    window.confirm(`Remove ${member.email}?`) && removeMember(member.email)
                  }
                >
                  Remove
                </Button>
              )}
            </li>
          )
        })}
      </ul>
    </div>
  )
}
