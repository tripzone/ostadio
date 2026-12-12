import { useState, type ReactNode } from 'react'
import { BackIcon, ForwardIcon } from './Icons'
import { Button, inputClass } from './ui'

/**
 * Shared frame for every block in a lesson: preview on top, then date/duration-style details
 * and an optional description. File names carry no information here, so they aren't shown.
 */
export function BlockCard({
  preview,
  kind,
  meta,
  description,
  canEdit,
  onMoveUp,
  onMoveDown,
  onSave,
  onDelete,
  onEdit,
  editLabel = 'Edit',
  className = '',
}: {
  preview: ReactNode
  /** Used in prompts, e.g. "Delete this video?" */
  kind: string
  meta: string[]
  description: string
  canEdit: boolean
  onMoveUp?: () => void
  onMoveDown?: () => void
  onSave: (fields: { description: string }) => Promise<unknown>
  onDelete: () => void
  /** Extra action for blocks with their own editor, e.g. fretboards. */
  onEdit?: () => void
  editLabel?: string
  /** e.g. a column span for blocks wider than one grid cell. */
  className?: string
}) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(description)

  async function handleSave() {
    await onSave({ description: draft.trim() })
    setEditing(false)
  }

  return (
    <article
      className={`flex flex-col overflow-hidden rounded-xl border border-hairline bg-surface ${className}`}
    >
      {preview}
      <div className="flex flex-1 flex-col gap-2 p-3 sm:p-4">
        {meta.length > 0 && <p className="text-sm font-medium text-ink">{meta.join(' · ')}</p>}
        {editing ? (
          <div className="flex flex-col gap-2">
            <textarea
              autoFocus
              rows={3}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={`Notes about this ${kind}`}
              className={inputClass}
            />
            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setEditing(false)}>
                Cancel
              </Button>
              <Button variant="primary" onClick={handleSave}>
                Save
              </Button>
            </div>
          </div>
        ) : (
          <>
            {description && (
              <p className="text-sm whitespace-pre-line text-ink/90">{description}</p>
            )}
            {canEdit && (
              <div className="mt-auto -mb-1 flex flex-wrap items-center gap-1 border-t border-hairline pt-2">
                <Button
                  variant="ghost"
                  className="px-1.5"
                  disabled={!onMoveUp}
                  onClick={onMoveUp}
                  aria-label="Move earlier"
                  title="Move earlier"
                >
                  <BackIcon className="h-4 w-4" />
                </Button>
                <Button
                  variant="ghost"
                  className="px-1.5"
                  disabled={!onMoveDown}
                  onClick={onMoveDown}
                  aria-label="Move later"
                  title="Move later"
                >
                  <ForwardIcon className="h-4 w-4" />
                </Button>
                {/* Kept together so narrow (portrait video) cards wrap them as one row. */}
                <div className="ml-auto flex items-center gap-1">
                  {onEdit && (
                    <Button variant="ghost" onClick={onEdit}>
                      {editLabel}
                    </Button>
                  )}
                  <Button
                    variant="ghost"
                    onClick={() => {
                      setDraft(description)
                      setEditing(true)
                    }}
                  >
                    {description ? 'Edit note' : 'Add note'}
                  </Button>
                  <Button
                    variant="danger"
                    onClick={() =>
                      window.confirm(`Delete this ${kind}? This can’t be undone.`) && onDelete()
                    }
                  >
                    Delete
                  </Button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </article>
  )
}
