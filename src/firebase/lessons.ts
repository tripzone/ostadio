import {
  addDoc,
  collection,
  collectionGroup,
  deleteDoc,
  doc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
  type Timestamp,
} from 'firebase/firestore'
import { ref, uploadBytesResumable } from 'firebase/storage'
import type { Block } from '../lib/blocks'
import { readVideoMetadata } from '../lib/videoMetadata'
import { cancelUpload, finishUpload, trackUpload } from '../lib/uploads'
import type { Lesson, Video } from '../types'
import { db, storage } from './config'
import { diagramSetsWithOrders } from './diagrams'
import { notesWithOrders } from './notes'

export interface LessonInput {
  title: string
  description: string
  category: string | null
  difficulty: number | null
  lessonDate: Timestamp | null
}

export function subscribeToLessons(callback: (lessons: Lesson[]) => void) {
  return onSnapshot(collection(db, 'lessons'), (snap) => {
    callback(
      snap.docs.map(
        (d) =>
          ({
            diagramSets: [],
            notes: [],
            category: null,
            difficulty: null,
            ...d.data(),
            id: d.id,
          }) as unknown as Lesson,
      ),
    )
  })
}

/** Every lesson's videos in one query — the whole library is small enough to keep in memory. */
export function subscribeToVideos(callback: (videos: Video[]) => void) {
  return onSnapshot(collectionGroup(db, 'videos'), (snap) => {
    callback(snap.docs.map((d) => ({ ...d.data(), id: d.id }) as Video))
  })
}

export async function createLesson(input: LessonInput, uid: string) {
  const created = await addDoc(collection(db, 'lessons'), {
    ...input,
    diagramSets: [],
    notes: [],
    createdBy: uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  })
  return created.id
}

export function updateLesson(lessonId: string, input: Partial<LessonInput>) {
  return updateDoc(doc(db, 'lessons', lessonId), { ...input, updatedAt: serverTimestamp() })
}

/** The cleanupLesson function removes the videos subcollection and all stored files. */
export function deleteLesson(lessonId: string) {
  return deleteDoc(doc(db, 'lessons', lessonId))
}

export function updateVideo(video: Video, fields: Partial<Pick<Video, 'title' | 'description'>>) {
  return updateDoc(doc(db, 'lessons', video.lessonId, 'videos', video.id), fields)
}

/** The cleanupVideo function removes the stored files. */
export function deleteVideo(video: Video) {
  cancelUpload(video.id)
  return deleteDoc(doc(db, 'lessons', video.lessonId, 'videos', video.id))
}

/**
 * Swaps two blocks' positions. Videos have their own docs; notes and fretboards live in arrays on
 * the lesson doc.
 */
export function swapBlocks(lesson: Lesson, a: Block, b: Block) {
  const batch = writeBatch(db)
  const noteOrders = new Map<string, number>()
  const diagramOrders = new Map<string, number>()
  for (const [block, order] of [
    [a, b.order],
    [b, a.order],
  ] as const) {
    if (block.kind === 'video') {
      batch.update(doc(db, 'lessons', lesson.id, 'videos', block.id), { order })
    } else if (block.kind === 'note') {
      noteOrders.set(block.id, order)
    } else {
      diagramOrders.set(block.id, order)
    }
  }
  if (noteOrders.size || diagramOrders.size) {
    batch.update(doc(db, 'lessons', lesson.id), {
      ...(noteOrders.size && { notes: notesWithOrders(lesson.notes, noteOrders) }),
      ...(diagramOrders.size && {
        diagramSets: diagramSetsWithOrders(lesson.diagramSets, diagramOrders),
      }),
    })
  }
  return batch.commit()
}

const MIME_BY_EXTENSION: Record<string, string> = {
  mov: 'video/quicktime',
  mp4: 'video/mp4',
  m4v: 'video/mp4',
  webm: 'video/webm',
  '3gp': 'video/3gpp',
}

/**
 * Creates the video doc, then uploads the original. The processVideo function picks the
 * file up from Storage, so the client never has to report "upload finished".
 */
export async function startVideoUpload(lessonId: string, file: File, order: number, uid: string) {
  const videoRef = doc(collection(db, 'lessons', lessonId, 'videos'))
  const extension =
    file.name
      .split('.')
      .pop()
      ?.toLowerCase()
      .replace(/[^a-z0-9]/g, '') || 'mp4'
  const contentType = file.type.startsWith('video/')
    ? file.type
    : (MIME_BY_EXTENSION[extension] ?? 'video/mp4')
  const storagePath = `videos/${lessonId}/${videoRef.id}/original.${extension}`
  const { recordedAt, durationSec } = await readVideoMetadata(file)

  await setDoc(videoRef, {
    lessonId,
    title: file.name.replace(/\.[^.]+$/, ''),
    description: '',
    storagePath,
    recordedAt,
    durationSec,
    sizeBytes: file.size,
    mimeType: contentType,
    status: 'uploading',
    order,
    createdBy: uid,
    createdAt: serverTimestamp(),
  })

  const task = uploadBytesResumable(ref(storage, storagePath), file, { contentType })
  trackUpload(videoRef.id, task)
  task.then(
    () => finishUpload(videoRef.id),
    async (error: { code?: string }) => {
      finishUpload(videoRef.id)
      if (error.code !== 'storage/canceled') {
        await updateDoc(videoRef, { status: 'error', error: 'Upload failed' })
      }
    },
  )
}
