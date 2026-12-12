import {
  arrayUnion,
  doc,
  runTransaction,
  serverTimestamp,
  Timestamp,
  updateDoc,
} from 'firebase/firestore'
import { deleteObject, getBlob, ref, uploadBytes, uploadBytesResumable } from 'firebase/storage'
import { noteOrder } from '../lib/blocks'
import type { Lesson, Note } from '../types'
import { db, storage } from './config'

export const isImageFile = (file: File) =>
  file.type.startsWith('image/') || /\.(jpe?g|png|gif|webp|heic|heif)$/i.test(file.name)

function imageExtension(file: File) {
  return file.name.match(/\.([A-Za-z0-9]+)$/)?.[1].toLowerCase() ?? file.type.split('/')[1] ?? 'jpg'
}

/** First-page preview and page count for a PDF; a scaled-down copy for an image. */
async function renderPreview(kind: Note['kind'], file: Blob) {
  if (kind === 'image') {
    const { renderImageThumbnail } = await import('../lib/imageThumbnail')
    return { thumbnail: await renderImageThumbnail(file), pageCount: null }
  }
  const { renderPdfThumbnail } = await import('../lib/pdfThumbnail')
  return renderPdfThumbnail(file)
}

/**
 * Uploads a PDF or image and its thumbnail, then adds the note to the lesson. A PDF's thumbnail
 * is best-effort (one pdf.js can't render still uploads, just without a preview); an image the
 * browser can't decode is rejected, since it couldn't be shown either.
 */
export async function uploadNote(
  lessonId: string,
  file: File,
  uid: string,
  order: number,
  onProgress: (fraction: number) => void,
) {
  const id = crypto.randomUUID()
  const base = `notes/${lessonId}/${id}`
  const kind = isImageFile(file) ? 'image' : 'pdf'
  const rendered =
    kind === 'image'
      ? await renderPreview(kind, file)
      : await renderPreview(kind, file).catch(() => null)

  const path = kind === 'image' ? `${base}/file.${imageExtension(file)}` : `${base}/file.pdf`
  const task = uploadBytesResumable(ref(storage, path), file, {
    contentType: kind === 'image' ? file.type || 'image/jpeg' : 'application/pdf',
  })
  task.on('state_changed', (snap) =>
    onProgress(snap.totalBytes ? snap.bytesTransferred / snap.totalBytes : 0),
  )
  await task

  let thumbPath: string | null = null
  if (rendered?.thumbnail) {
    thumbPath = `${base}/thumb.jpg`
    await uploadBytes(ref(storage, thumbPath), rendered.thumbnail, { contentType: 'image/jpeg' })
  }

  const note: Note = {
    id,
    kind,
    name: file.name,
    path,
    thumbPath,
    sizeBytes: file.size,
    pageCount: rendered?.pageCount ?? null,
    uploadedBy: uid,
    // serverTimestamp() isn't allowed inside arrays.
    uploadedAt: Timestamp.now(),
    order,
  }
  await updateDoc(doc(db, 'lessons', lessonId), {
    notes: arrayUnion(note),
    updatedAt: serverTimestamp(),
  })
}

/**
 * Renders and saves the preview for a note uploaded without one, e.g. when pdf.js couldn't load
 * in a tab opened before a deploy. Re-reads the lesson so concurrent edits to other notes survive.
 */
export async function addNoteThumbnail(lessonId: string, note: Note) {
  const file = await getBlob(ref(storage, note.path))
  const rendered = await renderPreview(note.kind, file)
  if (!rendered.thumbnail) return
  const thumbPath = note.path.replace(/file\.[^./]+$/, 'thumb.jpg')
  await uploadBytes(ref(storage, thumbPath), rendered.thumbnail, { contentType: 'image/jpeg' })
  const lessonRef = doc(db, 'lessons', lessonId)
  await runTransaction(db, async (tx) => {
    const notes = ((await tx.get(lessonRef)).data()?.notes ?? []) as Note[]
    tx.update(lessonRef, {
      notes: notes.map((n) =>
        n.id === note.id ? { ...n, thumbPath, pageCount: rendered.pageCount } : n,
      ),
    })
  })
}

export async function deleteNote(lessonId: string, notes: Note[], note: Note) {
  await updateDoc(doc(db, 'lessons', lessonId), {
    notes: notes.filter((n) => n.id !== note.id),
    updatedAt: serverTimestamp(),
  })
  await Promise.all(
    [note.path, note.thumbPath]
      .filter((path): path is string => path != null)
      .map((path) => deleteObject(ref(storage, path)).catch(() => {})),
  )
}

export function updateNote(
  lesson: Lesson,
  note: Note,
  fields: Partial<Pick<Note, 'name' | 'description'>>,
) {
  return updateDoc(doc(db, 'lessons', lesson.id), {
    notes: lesson.notes.map((n) => (n.id === note.id ? { ...n, ...fields } : n)),
    updatedAt: serverTimestamp(),
  })
}

/** Notes live in an array on the lesson doc, so reordering rewrites the array with explicit orders. */
export function notesWithOrders(notes: Note[], orders: Map<string, number>) {
  return notes.map((n, i) => ({ ...n, order: orders.get(n.id) ?? noteOrder(n, i) }))
}
