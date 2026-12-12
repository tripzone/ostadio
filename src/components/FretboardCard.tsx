import { useState } from 'react'
import { deleteDiagramSet, saveDiagramSet } from '../firebase/diagrams'
import type { DiagramSet, Lesson } from '../types'
import { BlockCard } from './BlockCard'
import { Fretboard } from './Fretboard'
import { FretboardEditor } from './FretboardEditor'
import { Modal } from './ui'

/** A fretboard collection as a lesson block: its title over a strip of boards. */
export function FretboardCard({
  lesson,
  set,
  canEdit,
  onMoveUp,
  onMoveDown,
}: {
  lesson: Lesson
  set: DiagramSet
  canEdit: boolean
  onMoveUp?: () => void
  onMoveDown?: () => void
}) {
  const [editing, setEditing] = useState(false)
  const [viewing, setViewing] = useState(false)
  const count = set.items.length
  // Phones: the card is full width and boards grow to fill it. Larger screens: boards are
  // capped, and a long progression takes a whole row so it sits below the (tall, portrait)
  // video cards instead of beside them. `self-start` keeps the card at its own height rather
  // than stretching to match the videos in its row.
  const span = `self-start ${count > 3 ? 'col-span-2 sm:col-span-4 lg:col-span-full' : 'col-span-2'}`

  return (
    <>
      <BlockCard
        preview={
          <button
            type="button"
            onClick={() => setViewing(true)}
            title="Show larger"
            className="flex w-full flex-col gap-2 bg-canvas px-4 pt-3 pb-3 text-left"
          >
            {set.name && <h3 className="truncate text-base font-semibold text-ink">{set.name}</h3>}
            {/* Boards share the width equally and shrink to fit, so the whole progression is
                visible at once; the cap stops a lone board from growing huge. */}
            <div className="flex items-end justify-center gap-2">
              {set.items.map((item, i) => (
                <figure
                  key={item.id ?? i}
                  className="flex max-w-56 min-w-0 flex-1 basis-0 flex-col items-center gap-0.5 sm:max-w-28"
                >
                  <figcaption className="w-full truncate text-center text-xs leading-4 font-medium text-ink">
                    {item.name || '\u00a0'}
                  </figcaption>
                  <Fretboard diagram={item} className="h-auto max-h-[60vh] w-full sm:max-h-40" />
                </figure>
              ))}
            </div>
          </button>
        }
        className={span}
        kind="fretboard"
        meta={[]}
        description={set.description ?? ''}
        canEdit={canEdit}
        onMoveUp={onMoveUp}
        onMoveDown={onMoveDown}
        onEdit={() => setEditing(true)}
        editLabel="Edit"
        onSave={(fields) => saveDiagramSet(lesson, { ...set, ...fields })}
        onDelete={() => deleteDiagramSet(lesson, set)}
      />
      {editing && (
        <FretboardEditor
          lesson={lesson}
          set={set}
          order={set.order ?? 0}
          onClose={() => setEditing(false)}
        />
      )}
      {viewing && (
        <Modal title={set.name || 'Fretboard'} size="lg" onClose={() => setViewing(false)}>
          <div className="flex flex-wrap justify-center gap-6">
            {set.items.map((item, i) => (
              <figure key={item.id ?? i} className="flex w-44 flex-col items-center gap-1 sm:w-52">
                <figcaption className="text-sm font-semibold text-ink">{item.name}</figcaption>
                <Fretboard diagram={item} className="w-full" />
              </figure>
            ))}
          </div>
          {set.description && (
            <p className="mt-4 text-sm whitespace-pre-line text-ink/90">{set.description}</p>
          )}
        </Modal>
      )}
    </>
  )
}
