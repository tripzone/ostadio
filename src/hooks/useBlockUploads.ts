import { useState } from 'react'
import { startVideoUpload } from '../firebase/lessons'
import { isImageFile, uploadNote } from '../firebase/notes'

const MAX_VIDEO_BYTES = 4 * 1024 ** 3
const MAX_PDF_BYTES = 50 * 1024 * 1024
const MAX_IMAGE_BYTES = 25 * 1024 * 1024

const isVideo = (f: File) =>
  f.type.startsWith('video/') || /\.(mov|mp4|m4v|webm|3gp)$/i.test(f.name)
const isPdf = (f: File) => f.type === 'application/pdf' || /\.pdf$/i.test(f.name)
const maxBytes = (f: File) =>
  isPdf(f) ? MAX_PDF_BYTES : isImageFile(f) ? MAX_IMAGE_BYTES : MAX_VIDEO_BYTES

/** What the file picker accepts. */
export const UPLOAD_ACCEPT = 'video/*,application/pdf,.pdf,image/*'

export interface PendingNote {
  key: string
  name: string
  progress: number
}

/**
 * Uploads videos, PDFs and images into a lesson. Videos show their own progress (their doc
 * exists from the start); PDFs and images are `pending` until saved.
 */
export function useBlockUploads(lessonId: string | undefined, uid: string | null) {
  const [pending, setPending] = useState<PendingNote[]>([])
  const [error, setError] = useState<string | null>(null)

  /** `nextOrder` is where the first new block goes; later files follow it. */
  async function handleFiles(files: FileList | null, nextOrder: number) {
    if (!files?.length || !uid || !lessonId) return
    setError(null)
    const all = [...files]
    const supported = all.filter((f) => isVideo(f) || isPdf(f) || isImageFile(f))
    const tooBig = supported.filter((f) => f.size >= maxBytes(f))
    if (supported.length < all.length) setError('Only videos, PDFs and images can be added.')
    if (tooBig.length) {
      setError(
        `${tooBig.map((f) => f.name).join(', ')} is too large (videos 4 GB, PDFs 50 MB, images 25 MB).`,
      )
    }

    const accepted = supported.filter((f) => !tooBig.includes(f))
    await Promise.all(
      accepted.map(async (file, i) => {
        const order = nextOrder + i
        if (isVideo(file)) {
          await startVideoUpload(lessonId, file, order, uid).catch(() =>
            setError(`Couldn’t start uploading ${file.name}. Please try again.`),
          )
          return
        }
        const key = crypto.randomUUID()
        setPending((list) => [...list, { key, name: file.name, progress: 0 }])
        try {
          await uploadNote(lessonId, file, uid, order, (progress) =>
            setPending((list) => list.map((p) => (p.key === key ? { ...p, progress } : p))),
          )
        } catch {
          setError(
            isImageFile(file)
              ? `Couldn’t upload ${file.name}. If it’s a HEIC photo, try a JPEG or PNG instead.`
              : `Couldn’t upload ${file.name}. Please try again.`,
          )
        } finally {
          setPending((list) => list.filter((p) => p.key !== key))
        }
      }),
    )
  }

  return { pending, error, handleFiles }
}
