import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { createCategory } from '../firebase/categories'
import { createLesson, updateLesson } from '../firebase/lessons'
import { useLibrary } from '../hooks/useLibrary'
import { fromDateInput, toDateInput } from '../lib/format'
import type { Lesson } from '../types'
import { DifficultyPicker } from './Difficulty'
import { Button, Field, inputClass, Modal } from './ui'

const NEW_CATEGORY = '__new__'

/** Creates a lesson, or edits one when `lesson` is given. */
export function LessonForm({
  uid,
  lesson,
  onClose,
}: {
  uid: string
  lesson?: Lesson
  onClose: () => void
}) {
  const navigate = useNavigate()
  const { categories } = useLibrary()
  const [title, setTitle] = useState(lesson?.title ?? '')
  const [description, setDescription] = useState(lesson?.description ?? '')
  const [category, setCategory] = useState(lesson?.category ?? '')
  /** Non-null while the "new category" input is open. */
  const [newCategory, setNewCategory] = useState<string | null>(null)
  const [difficulty, setDifficulty] = useState(lesson?.difficulty ?? null)
  const [date, setDate] = useState(toDateInput(lesson?.lessonDate ?? null))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Keep a lesson's current category selectable even if it's no longer in the list.
  const orphaned = lesson?.category && !categories.some((c) => c.name === lesson.category)

  /** Adds the typed category (or reuses an existing one with the same name) and selects it. */
  async function addCategory() {
    const name = newCategory?.trim()
    if (!name) return null
    const existing = categories.find((c) => c.name.toLowerCase() === name.toLowerCase())
    if (existing) {
      setCategory(existing.name)
    } else {
      await createCategory(name, Math.max(-1, ...categories.map((c) => c.order)) + 1, uid)
      setCategory(name)
    }
    setNewCategory(null)
    return existing?.name ?? name
  }

  async function handleAddCategory() {
    setError(null)
    try {
      await addCategory()
    } catch {
      setError('Couldn’t add that category.')
    }
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setSaving(true)
    setError(null)
    try {
      // A typed-but-not-added category is almost certainly meant to be used.
      const added = newCategory?.trim() ? await addCategory() : null
      const input = {
        title: title.trim(),
        description: description.trim(),
        category: added ?? (category || null),
        difficulty,
        lessonDate: fromDateInput(date),
      }
      if (lesson) {
        await updateLesson(lesson.id, input)
        onClose()
      } else {
        const id = await createLesson(input, uid)
        onClose()
        navigate(`/lessons/${id}`)
      }
    } catch {
      setError('Couldn’t save the lesson. Please try again.')
      setSaving(false)
    }
  }

  return (
    <Modal title={lesson ? 'Edit lesson' : 'New lesson'} onClose={onClose}>
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <Field label="Title" required>
          <input
            autoFocus
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Lesson 12 — ii-V-I in G"
            className={inputClass}
          />
        </Field>
        <div className="flex flex-col gap-2">
          <Field label="Category" required>
            <select
              required
              value={newCategory !== null ? NEW_CATEGORY : category}
              onChange={(e) => {
                if (e.target.value === NEW_CATEGORY) {
                  setNewCategory('')
                } else {
                  setNewCategory(null)
                  setCategory(e.target.value)
                }
              }}
              className={inputClass}
            >
              <option value="" disabled>
                Choose a category…
              </option>
              {categories.map((c) => (
                <option key={c.id} value={c.name}>
                  {c.name}
                </option>
              ))}
              {orphaned && <option value={lesson.category!}>{lesson.category}</option>}
              <option value={NEW_CATEGORY}>+ New category…</option>
            </select>
          </Field>
          {newCategory !== null && (
            <div className="flex gap-2">
              <input
                autoFocus
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    handleAddCategory()
                  }
                }}
                placeholder="New category name"
                maxLength={40}
                className={inputClass}
              />
              <Button onClick={handleAddCategory} disabled={!newCategory.trim()}>
                Add
              </Button>
              <Button variant="ghost" onClick={() => setNewCategory(null)}>
                Cancel
              </Button>
            </div>
          )}
        </div>
        <div className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-ink">Difficulty</span>
          <DifficultyPicker value={difficulty} onChange={setDifficulty} />
        </div>
        <Field label="Description">
          <textarea
            rows={4}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="What did Ostad ask you to practice?"
            className={inputClass}
          />
        </Field>
        <Field label="Lesson date" hint="Leave empty to use the first video’s recording date.">
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className={inputClass}
          />
        </Field>
        {error && <p className="text-sm text-danger">{error}</p>}
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="submit"
            variant="primary"
            disabled={saving || !title.trim() || !(category || newCategory?.trim())}
          >
            {saving ? 'Saving…' : lesson ? 'Save' : 'Create lesson'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}
