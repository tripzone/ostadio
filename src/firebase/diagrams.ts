import { doc, serverTimestamp, updateDoc } from 'firebase/firestore'
import { diagramSetOrder } from '../lib/blocks'
import { pruneDiagram } from '../lib/fretboard'
import type { DiagramSet, Lesson } from '../types'
import { db } from './config'

/** Firestore rejects `undefined`, so optional fields are written out explicitly. */
function cleanSet({ order, ...set }: DiagramSet): DiagramSet {
  return {
    ...set,
    ...(order !== undefined && { order }),
    kind: set.items.length > 1 ? 'progression' : 'chord',
    description: set.description ?? '',
    items: set.items.map((item) => {
      const pruned = pruneDiagram(item)
      return {
        ...pruned,
        id: pruned.id ?? crypto.randomUUID(),
        open: pruned.open ?? [],
        barres: pruned.barres ?? [],
      }
    }),
  }
}

/** Adds the collection, or replaces the one with the same id. */
export function saveDiagramSet(lesson: Lesson, set: DiagramSet) {
  const cleaned = cleanSet(set)
  const exists = lesson.diagramSets.some((s) => s.id === set.id)
  return updateDoc(doc(db, 'lessons', lesson.id), {
    diagramSets: exists
      ? lesson.diagramSets.map((s) => (s.id === set.id ? cleaned : s))
      : [...lesson.diagramSets, cleaned],
    updatedAt: serverTimestamp(),
  })
}

export function deleteDiagramSet(lesson: Lesson, set: DiagramSet) {
  return updateDoc(doc(db, 'lessons', lesson.id), {
    diagramSets: lesson.diagramSets.filter((s) => s.id !== set.id),
    updatedAt: serverTimestamp(),
  })
}

/** Diagram sets live in an array on the lesson doc, so reordering rewrites it with explicit orders. */
export function diagramSetsWithOrders(sets: DiagramSet[], orders: Map<string, number>) {
  return sets.map((s, i) => ({ ...s, order: orders.get(s.id) ?? diagramSetOrder(s, i) }))
}
