import { useRef, useState, type DragEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { deleteLesson, swapBlocks } from '../firebase/lessons'
import { UPLOAD_ACCEPT, useBlockUploads } from '../hooks/useBlockUploads'
import { useLibrary } from '../hooks/useLibrary'
import { lessonBlocks, nextBlockOrder } from '../lib/blocks'
import { formatDate, lessonDate } from '../lib/format'
import type { Role } from '../types'
import { DifficultyDots } from './Difficulty'
import { FretboardCard } from './FretboardCard'
import { FretboardEditor } from './FretboardEditor'
import { BackIcon, ChordIcon, UploadIcon } from './Icons'
import { LessonForm } from './LessonForm'
import { NoteCard } from './NoteCard'
import { Button, Chip } from './ui'
import { VideoCard } from './VideoCard'
import { VideoViewer } from './VideoViewer'
import { PendingUploads } from './BlockUploader'

export function LessonPage({ uid, role }: { uid: string | null; role: Role }) {
  const { lessonId } = useParams()
  const navigate = useNavigate()
  const { lessons, videosByLesson, loading } = useLibrary()
  const [editing, setEditing] = useState(false)
  const [addingFretboard, setAddingFretboard] = useState(false)
  /** Id of the video open in the viewer; an id rather than an index survives reorders. */
  const [viewing, setViewing] = useState<string | null>(null)
  const { pending, error: uploadError, handleFiles } = useBlockUploads(lessonId, uid)
  const fileInput = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)

  const lesson = lessons.find((l) => l.id === lessonId)
  if (loading) return <p className="text-sm text-muted">Loading…</p>
  if (!lesson) {
    return (
      <div className="py-16 text-center">
        <p className="font-medium text-ink">Lesson not found</p>
        <Link to="/" className="mt-2 inline-block text-sm text-accent">
          Back to all lessons
        </Link>
      </div>
    )
  }

  const videos = videosByLesson.get(lesson.id) ?? []
  const blocks = lessonBlocks(lesson, videos)
  const canEdit = role !== 'viewer' && uid !== null
  // The viewer steps through playable videos in the same order as the page.
  const playable = blocks.flatMap((block) =>
    block.kind === 'video' && block.video.status === 'ready' && block.video.playbackPath
      ? [block.video]
      : [],
  )
  const viewingIndex = playable.findIndex((video) => video.id === viewing)

  async function handleDelete() {
    const count = blocks.length
    const message = count
      ? `Delete “${lesson!.title}” and its ${count} ${count === 1 ? 'item' : 'items'}? This can’t be undone.`
      : `Delete “${lesson!.title}”?`
    if (!window.confirm(message)) return
    await deleteLesson(lesson!.id)
    navigate('/')
  }

  return (
    <div className="flex flex-col gap-6">
      <Link
        to="/"
        className="inline-flex items-center gap-1 self-start text-sm text-muted hover:text-ink"
      >
        <BackIcon className="h-4 w-4" />
        All lessons
      </Link>

      <section className="flex max-w-3xl flex-col gap-2">
        {/* Actions sit on their own line under the title so neither gets squeezed. */}
        <div className="flex flex-col gap-3">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-ink">{lesson.title}</h1>
            <p className="mt-1 flex items-center gap-3 text-sm text-muted">
              <span className="whitespace-nowrap">{formatDate(lessonDate(lesson, videos))}</span>
              {lesson.difficulty != null && <DifficultyDots level={lesson.difficulty} size="md" />}
            </p>
          </div>
          {canEdit && (
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => fileInput.current?.click()}
                aria-label="Add videos, PDFs or images"
                title="Add videos, PDFs or images"
                className="flex h-10 w-10 items-center justify-center rounded-full bg-accent text-ink-inverse shadow-sm transition hover:opacity-90"
              >
                <UploadIcon className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={() => setAddingFretboard(true)}
                aria-label="Add fretboard"
                title="Add fretboard"
                className="flex h-10 w-10 items-center justify-center rounded-full border border-hairline bg-surface text-ink shadow-sm transition hover:border-accent hover:text-accent"
              >
                <ChordIcon className="h-5 w-5" />
              </button>
              <input
                ref={fileInput}
                type="file"
                accept={UPLOAD_ACCEPT}
                multiple
                hidden
                onChange={(e) => {
                  void handleFiles(e.target.files, nextBlockOrder(blocks))
                  e.target.value = ''
                }}
              />
              <Button onClick={() => setEditing(true)}>Edit</Button>
              <Button variant="danger" onClick={handleDelete}>
                Delete
              </Button>
            </div>
          )}
        </div>
        {lesson.description && (
          <p className="whitespace-pre-line text-ink/90">{lesson.description}</p>
        )}
        {lesson.category && (
          <div>
            <Chip>{lesson.category}</Chip>
          </div>
        )}
      </section>

      {/* Portrait videos take one cell; PDFs, images and fretboards take two. Editors can also
          drop files anywhere on the grid. */}
      <section
        className={`grid grid-cols-2 gap-3 rounded-xl transition sm:grid-cols-4 sm:gap-4 lg:grid-cols-6 ${
          dragging ? 'ring-2 ring-accent ring-offset-4 ring-offset-canvas' : ''
        }`}
        {...(canEdit && {
          onDragOver: (event: DragEvent) => {
            event.preventDefault()
            setDragging(true)
          },
          onDragLeave: (event: DragEvent) => {
            if (!event.currentTarget.contains(event.relatedTarget as Node)) setDragging(false)
          },
          onDrop: (event: DragEvent) => {
            event.preventDefault()
            setDragging(false)
            void handleFiles(event.dataTransfer.files, nextBlockOrder(blocks))
          },
        })}
      >
        {blocks.map((block, i) => {
          const move = (to: number) =>
            to >= 0 && to < blocks.length ? () => swapBlocks(lesson, block, blocks[to]) : undefined
          if (block.kind === 'diagram') {
            return (
              <FretboardCard
                key={block.id}
                lesson={lesson}
                set={block.set}
                canEdit={canEdit}
                onMoveUp={move(i - 1)}
                onMoveDown={move(i + 1)}
              />
            )
          }
          return block.kind === 'video' ? (
            <VideoCard
              key={block.id}
              video={block.video}
              canEdit={canEdit}
              onMoveUp={move(i - 1)}
              onMoveDown={move(i + 1)}
              onOpen={() => setViewing(block.video.id)}
            />
          ) : (
            <NoteCard
              key={block.id}
              lesson={lesson}
              note={block.note}
              canEdit={canEdit}
              onMoveUp={move(i - 1)}
              onMoveDown={move(i + 1)}
            />
          )
        })}
        <PendingUploads pending={pending} />
        {canEdit && blocks.length === 0 && !pending.length && (
          <p className="col-span-full rounded-xl border-2 border-dashed border-hairline px-6 py-12 text-center text-sm text-muted">
            Add videos, PDFs or images with the buttons above, or drop files here.
          </p>
        )}
        {uploadError && <p className="col-span-full text-sm text-danger">{uploadError}</p>}
        {!canEdit && blocks.length === 0 && (
          <p className="col-span-full text-sm text-muted">Nothing in this lesson yet.</p>
        )}
      </section>

      {viewingIndex >= 0 && (
        <VideoViewer
          videos={playable}
          index={viewingIndex}
          onIndex={(index) => setViewing(playable[index].id)}
          onClose={() => setViewing(null)}
        />
      )}
      {addingFretboard && (
        <FretboardEditor
          lesson={lesson}
          order={nextBlockOrder(blocks)}
          onClose={() => setAddingFretboard(false)}
        />
      )}
      {editing && uid && <LessonForm uid={uid} lesson={lesson} onClose={() => setEditing(false)} />}
    </div>
  )
}
