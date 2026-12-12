import { Timestamp } from 'firebase/firestore'
import type { Lesson, Video } from '../types'

const dateFormat = new Intl.DateTimeFormat(undefined, {
  year: 'numeric',
  month: 'short',
  day: 'numeric',
})

export function formatDate(date: Date | null) {
  return date ? dateFormat.format(date) : ''
}

export function formatDuration(seconds: number | null) {
  if (seconds == null || !Number.isFinite(seconds)) return ''
  const total = Math.round(seconds)
  const m = Math.floor(total / 60)
  const s = total % 60
  return `${m}:${String(s).padStart(2, '0')}`
}

export function formatBytes(bytes: number) {
  if (bytes >= 1e9) return `${(bytes / 1e9).toFixed(1)} GB`
  if (bytes >= 1e6) return `${Math.round(bytes / 1e6)} MB`
  return `${Math.max(1, Math.round(bytes / 1e3))} KB`
}

/** The lesson's own date, else its earliest video's recording date, else when it was created. */
export function lessonDate(lesson: Lesson, videos: Video[]): Date | null {
  if (lesson.lessonDate) return lesson.lessonDate.toDate()
  const recorded = videos.map((v) => v.recordedAt?.toMillis()).filter((t): t is number => t != null)
  if (recorded.length) return new Date(Math.min(...recorded))
  return lesson.createdAt?.toDate() ?? null
}

export function chordNames(lesson: Lesson) {
  return lesson.diagramSets
    .flatMap((set) =>
      set.kind === 'chord' || !set.name ? set.items.map((item) => item.name) : [set.name],
    )
    .filter(Boolean)
}

/** `<input type="date">` value for a Timestamp, in local time. */
export function toDateInput(timestamp: Timestamp | null) {
  if (!timestamp) return ''
  const d = timestamp.toDate()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/** Noon local time, so the date can't shift a day when viewed from another time zone. */
export function fromDateInput(value: string) {
  if (!value) return null
  const [y, m, d] = value.split('-').map(Number)
  return Timestamp.fromDate(new Date(y, m - 1, d, 12))
}

const monthYearFormat = new Intl.DateTimeFormat(undefined, { month: 'short', year: 'numeric' })

/** "Nov 2026": the day only matters inside a lesson. */
export function formatMonthYear(date: Date | null) {
  return date ? monthYearFormat.format(date) : ''
}
