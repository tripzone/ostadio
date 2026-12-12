import type { DiagramSet, Lesson, Note, Video } from '../types'

/** A lesson's videos, notes (PDFs, images) and fretboards share one ordered list of blocks. */
export type Block =
  | { kind: 'video'; id: string; order: number; video: Video }
  | { kind: 'note'; id: string; order: number; note: Note }
  | { kind: 'diagram'; id: string; order: number; set: DiagramSet }

/** Notes uploaded before blocks were ordered together go after the videos, in upload order. */
export function noteOrder(note: Note, index: number) {
  return note.order ?? 1_000_000 + index
}

/** Fretboards saved without an order (none yet) go last, in saved order. */
export function diagramSetOrder(set: DiagramSet, index: number) {
  return set.order ?? 2_000_000 + index
}

export function lessonBlocks(lesson: Lesson, videos: Video[]): Block[] {
  const blocks: Block[] = [
    ...videos.map((video) => ({ kind: 'video' as const, id: video.id, order: video.order, video })),
    ...lesson.notes.map((note, i) => ({
      kind: 'note' as const,
      id: note.id,
      order: noteOrder(note, i),
      note,
    })),
    ...lesson.diagramSets.map((set, i) => ({
      kind: 'diagram' as const,
      id: set.id,
      order: diagramSetOrder(set, i),
      set,
    })),
  ]
  return blocks.sort((a, b) => a.order - b.order)
}

export function nextBlockOrder(blocks: Block[]) {
  return Math.max(-1, ...blocks.map((b) => b.order)) + 1
}
