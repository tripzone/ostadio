import { useEffect } from 'react'
import { addNoteThumbnail, deleteNote, updateNote } from '../firebase/notes'
import { useStorageUrl } from '../hooks/useStorageUrl'
import { formatDate } from '../lib/format'
import type { Lesson, Note } from '../types'
import { BlockCard } from './BlockCard'
import { FileIcon, ImageIcon } from './Icons'

/** Notes whose missing preview this tab has already tried to create. */
const thumbnailAttempts = new Set<string>()

export function NoteCard({
  lesson,
  note,
  canEdit,
  onMoveUp,
  onMoveDown,
}: {
  lesson: Lesson
  note: Note
  canEdit: boolean
  onMoveUp?: () => void
  onMoveDown?: () => void
}) {
  const url = useStorageUrl(note.path)
  const thumbUrl = useStorageUrl(note.thumbPath ?? undefined)

  // Self-heal: an editor viewing a note without a preview creates it (once per tab).
  useEffect(() => {
    if (!canEdit || note.thumbPath || thumbnailAttempts.has(note.id)) return
    thumbnailAttempts.add(note.id)
    addNoteThumbnail(lesson.id, note).catch(() => {})
  }, [canEdit, lesson.id, note])
  const isImage = note.kind === 'image'
  const meta = [
    isImage ? 'Image' : 'PDF',
    note.pageCount ? `${note.pageCount} ${note.pageCount === 1 ? 'page' : 'pages'}` : '',
    formatDate(note.uploadedAt?.toDate() ?? null),
  ].filter(Boolean)

  return (
    <BlockCard
      preview={
        <a
          href={url ?? undefined}
          target="_blank"
          rel="noopener noreferrer"
          title={`Open ${note.name}`}
          className="relative block aspect-video w-full overflow-hidden bg-white"
        >
          {thumbUrl ? (
            <img
              src={thumbUrl}
              alt=""
              className={`h-full w-full object-cover ${isImage ? '' : 'object-top'}`}
            />
          ) : (
            <div className="flex h-full items-center justify-center bg-canvas text-muted">
              {isImage ? <ImageIcon className="h-8 w-8" /> : <FileIcon className="h-8 w-8" />}
            </div>
          )}
          <span className="absolute right-2 bottom-2 rounded-md bg-black/70 px-1.5 py-0.5 text-xs font-medium text-white">
            {isImage ? 'Open image' : 'Open PDF'}
          </span>
        </a>
      }
      className="col-span-2"
      kind={isImage ? 'image' : 'PDF'}
      meta={meta}
      description={note.description ?? ''}
      canEdit={canEdit}
      onMoveUp={onMoveUp}
      onMoveDown={onMoveDown}
      onSave={(fields) => updateNote(lesson, note, fields)}
      onDelete={() => deleteNote(lesson.id, lesson.notes, note)}
    />
  )
}
