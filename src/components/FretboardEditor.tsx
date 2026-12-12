import { useState, type FormEvent, type ReactNode } from 'react'
import { saveDiagramSet } from '../firebase/diagrams'
import {
  diagramSize,
  geometry,
  MAX_BASE_FRET,
  MAX_FRET_SPAN,
  MIN_FRET_SPAN,
  newDiagram,
  newDiagramSet,
} from '../lib/fretboard'
import type { Diagram, DiagramSet, Lesson } from '../types'
import { Fretboard } from './Fretboard'
import { BackIcon, ForwardIcon, MinusIcon, PlusIcon } from './Icons'
import { Button, Field, inputClass, Modal } from './ui'

/** Small round +/- style button for the board's fret and height steppers. */
function StepButton({
  label,
  disabled,
  onClick,
  children,
}: {
  label: string
  disabled: boolean
  onClick: () => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className="flex h-6 w-6 items-center justify-center rounded-full border border-hairline bg-surface text-muted transition hover:border-accent hover:text-ink disabled:pointer-events-none disabled:opacity-30"
    >
      {children}
    </button>
  )
}

/** Creates a fretboard collection, or edits one when `set` is given. */
export function FretboardEditor({
  lesson,
  set,
  order,
  onClose,
}: {
  lesson: Lesson
  set?: DiagramSet
  /** Block position for a new collection. */
  order: number
  onClose: () => void
}) {
  const [draft, setDraft] = useState<DiagramSet>(() =>
    set
      ? {
          ...set,
          items: set.items.map((item) => ({ ...item, id: item.id ?? crypto.randomUUID() })),
        }
      : { ...newDiagramSet(), order },
  )
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const setItems = (items: Diagram[]) => setDraft((d) => ({ ...d, items }))
  const updateItem = (index: number, item: Diagram) =>
    setItems(draft.items.map((x, i) => (i === index ? item : x)))

  function moveItem(index: number, to: number) {
    const items = [...draft.items]
    ;[items[index], items[to]] = [items[to], items[index]]
    setItems(items)
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setSaving(true)
    setError(null)
    try {
      await saveDiagramSet(lesson, { ...draft, name: draft.name.trim() })
      onClose()
    } catch {
      setError('Couldn’t save the fretboards. Please try again.')
      setSaving(false)
    }
  }

  return (
    <Modal title={set ? 'Edit fretboards' : 'New fretboards'} size="lg" onClose={onClose}>
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <Field label="Title">
          <input
            value={draft.name}
            onChange={(e) => setDraft({ ...draft, name: e.target.value })}
            placeholder="e.g. Rumba progression, A minor pentatonic"
            className={inputClass}
          />
        </Field>

        <p className="text-xs text-muted">
          Tap a fret to add a note, drag across strings for a barre, tap above the nut for open (O)
          or muted (X).
        </p>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3">
          {draft.items.map((item, i) => (
            <div
              key={item.id}
              className="flex flex-col gap-2 rounded-xl border border-hairline bg-canvas p-3"
            >
              <input
                value={item.name}
                onChange={(e) => updateItem(i, { ...item, name: e.target.value })}
                placeholder={`Board ${i + 1} name`}
                aria-label={`Board ${i + 1} name`}
                className="w-full rounded-md border border-transparent bg-transparent px-1 py-0.5 text-center text-sm font-semibold text-ink placeholder:font-normal placeholder:text-muted hover:border-hairline focus:border-accent focus:outline-none"
              />
              {/* Starting-fret stepper sits beside the nut line; height stepper below. */}
              <div className="relative mx-auto w-full max-w-64 sm:max-w-44">
                <Fretboard diagram={item} onChange={(next) => updateItem(i, next)} />
                <div
                  className="absolute -right-8 flex -translate-y-1/2 flex-col gap-1"
                  style={{ top: `${(geometry.top / diagramSize(item).height) * 100}%` }}
                >
                  <StepButton
                    label="Move toward the nut"
                    disabled={item.baseFret === 1}
                    onClick={() => updateItem(i, { ...item, baseFret: item.baseFret - 1 })}
                  >
                    <BackIcon className="h-3.5 w-3.5 rotate-90" />
                  </StepButton>
                  <StepButton
                    label="Move up the neck"
                    disabled={item.baseFret === MAX_BASE_FRET}
                    onClick={() => updateItem(i, { ...item, baseFret: item.baseFret + 1 })}
                  >
                    <ForwardIcon className="h-3.5 w-3.5 rotate-90" />
                  </StepButton>
                </div>
              </div>
              <div className="flex items-center justify-center gap-3">
                <StepButton
                  label="Show one fret fewer"
                  disabled={item.fretSpan === MIN_FRET_SPAN}
                  onClick={() => updateItem(i, { ...item, fretSpan: item.fretSpan - 1 })}
                >
                  <MinusIcon className="h-3.5 w-3.5" />
                </StepButton>
                <StepButton
                  label="Show one fret more"
                  disabled={item.fretSpan === MAX_FRET_SPAN}
                  onClick={() => updateItem(i, { ...item, fretSpan: item.fretSpan + 1 })}
                >
                  <PlusIcon className="h-3.5 w-3.5" />
                </StepButton>
              </div>
              <div className="-mb-1 flex items-center border-t border-hairline pt-1.5">
                <Button
                  variant="ghost"
                  className="px-1.5"
                  disabled={i === 0}
                  onClick={() => moveItem(i, i - 1)}
                  aria-label="Move earlier"
                  title="Move earlier"
                >
                  <BackIcon className="h-4 w-4" />
                </Button>
                <Button
                  variant="ghost"
                  className="px-1.5"
                  disabled={i === draft.items.length - 1}
                  onClick={() => moveItem(i, i + 1)}
                  aria-label="Move later"
                  title="Move later"
                >
                  <ForwardIcon className="h-4 w-4" />
                </Button>
                <div className="flex-1" />
                <Button
                  variant="ghost"
                  className="px-1.5"
                  onClick={() =>
                    updateItem(i, { ...item, dots: [], barres: [], muted: [], open: [] })
                  }
                >
                  Clear
                </Button>
                <Button
                  variant="danger"
                  className="px-1.5"
                  disabled={draft.items.length === 1}
                  onClick={() => setItems(draft.items.filter((_, n) => n !== i))}
                >
                  Remove
                </Button>
              </div>
            </div>
          ))}
          <button
            type="button"
            onClick={() => setItems([...draft.items, newDiagram(draft.items.at(-1))])}
            className="flex min-h-48 flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-hairline text-sm font-medium text-ink transition hover:border-accent"
          >
            <PlusIcon className="h-5 w-5 text-accent" />
            Add board
          </button>
        </div>

        {error && <p className="text-sm text-danger">{error}</p>}
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" disabled={saving}>
            {saving ? 'Saving…' : 'Save'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}
