import type { Timestamp } from 'firebase/firestore'

export type Role = 'owner' | 'editor' | 'viewer'

export interface Member {
  /** Lowercased email; also the doc id. */
  email: string
  role: Role
  addedBy?: string
  addedAt?: Timestamp
}

/** One dot on the fretboard. Strings count from 1 (high E) to 6 (low E). */
export interface FretDot {
  string: number
  fret: number
  finger?: number
  label?: string
}

/** One fretboard snapshot: a chord shape, scale position or any set of notes. */
export interface Diagram {
  /** Missing on diagrams saved before boards had ids. */
  id?: string
  name: string
  /** First fret shown, for shapes played up the neck. */
  baseFret: number
  /** Frets shown (the board's height): ~4–5 for a chord, 12+ for a scale. */
  fretSpan: number
  dots: FretDot[]
  muted: number[]
  /** Strings marked "O" above the nut. */
  open?: number[]
  barres?: { fret: number; fromString: number; toString: number }[]
}

/**
 * A titled collection of boards shown as one block in a lesson: a single chord, a progression,
 * a scale. Stored in the lesson doc's `diagramSets` array.
 */
export interface DiagramSet {
  id: string
  name: string
  kind: 'chord' | 'progression' | 'scale' | 'notes'
  tuning: string[]
  items: Diagram[]
  description?: string
  /** Position among the lesson's blocks (shared with videos' and notes' `order`). */
  order?: number
}

export interface Category {
  id: string
  name: string
  /** Position in the dropdown and filter row. */
  order: number
  createdBy: string
}

/** A PDF or image attached to a lesson, e.g. the teacher's notes or a photo of the board. */
export interface Note {
  id: string
  /** Missing on notes from before images were supported, which are all PDFs. */
  kind?: 'pdf' | 'image'
  name: string
  description?: string
  path: string
  thumbPath: string | null
  sizeBytes: number
  pageCount: number | null
  uploadedBy: string
  uploadedAt: Timestamp
  /** Position among the lesson's blocks (shared with videos' `order`). */
  order?: number
}

export interface Lesson {
  id: string
  title: string
  description: string
  /** A category's name, or null when uncategorized. */
  category: string | null
  /** 1 (easiest) to 5, or null when not rated. */
  difficulty: number | null
  /** Null means "use the earliest video's recording date". */
  lessonDate: Timestamp | null
  diagramSets: DiagramSet[]
  notes: Note[]
  createdBy: string
  createdAt: Timestamp | null
  updatedAt: Timestamp | null
}

export type VideoStatus = 'uploading' | 'processing' | 'ready' | 'error'

export interface Video {
  id: string
  lessonId: string
  title: string
  description: string
  storagePath: string
  playbackPath?: string
  thumbPath?: string
  recordedAt: Timestamp | null
  durationSec: number | null
  sizeBytes: number
  playbackSizeBytes?: number
  mimeType: string
  status: VideoStatus
  error?: string
  order: number
  createdBy: string
  createdAt: Timestamp | null
}
