import { randomUUID } from 'node:crypto'
import { mkdtemp, rm, stat } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { initializeApp } from 'firebase-admin/app'
import { FieldValue, getFirestore } from 'firebase-admin/firestore'
import { getFunctions } from 'firebase-admin/functions'
import { getStorage } from 'firebase-admin/storage'
import { logger, setGlobalOptions } from 'firebase-functions'
import { onDocumentDeleted } from 'firebase-functions/v2/firestore'
import { onObjectFinalized } from 'firebase-functions/v2/storage'
import { onTaskDispatched } from 'firebase-functions/v2/tasks'
import { ffmpeg, run, transcode } from './video.js'

// Bucket and Firestore both live in us-east1; triggers must run in the same region.
setGlobalOptions({ region: 'us-east1' })

initializeApp()
const db = getFirestore()
const bucket = getStorage().bucket()

const ORIGINAL_PATH = /^videos\/([^/]+)\/([^/]+)\/original\.[^/]+$/

/**
 * Hands each uploaded original to transcodeVideo. Storage triggers are capped at 9 minutes,
 * which a long 1080p/4K HDR recording can exceed, so the work runs on a task queue instead.
 */
export const processVideo = onObjectFinalized(async (event) => {
  const { name, storageClass } = event.data
  // Archiving the original rewrites the object, which fires this trigger again — skip that.
  if (!ORIGINAL_PATH.test(name) || storageClass === 'ARCHIVE') return
  await getFunctions()
    .taskQueue('locations/us-east1/functions/transcodeVideo')
    .enqueue({ name } satisfies TranscodeTask)
})

interface TranscodeTask {
  name: string
}

/**
 * Converts an uploaded original into a 720p H.264 MP4 that plays in every browser (or keeps
 * it as is when it already is one and re-encoding would only lose quality), plus a
 * thumbnail, then moves the original to Archive storage (kept, but ~16x cheaper to store).
 */
export const transcodeVideo = onTaskDispatched<TranscodeTask>(
  {
    retryConfig: { maxAttempts: 2, minBackoffSeconds: 60 },
    rateLimits: { maxConcurrentDispatches: 3 },
    memory: '8GiB',
    cpu: 4,
    timeoutSeconds: 1800,
    concurrency: 1,
  },
  async (request) => {
    const { name } = request.data
    const match = name.match(ORIGINAL_PATH)
    if (!match) return
    const [, lessonId, videoId] = match

    const videoRef = db.doc(`lessons/${lessonId}/videos/${videoId}`)
    const snap = await videoRef.get()
    if (!snap.exists || snap.data()?.status === 'ready') return
    await videoRef.update({ status: 'processing' })

    const base = `videos/${lessonId}/${videoId}`
    const dir = await mkdtemp(join(tmpdir(), 'video-'))
    try {
      const input = join(dir, 'original')
      const output = join(dir, 'playback.mp4')
      const thumb = join(dir, 'thumb.jpg')

      await bucket.file(name).download({ destination: input })
      await transcode(input, output)
      await run(ffmpeg, [
        '-hide_banner',
        '-loglevel',
        'error',
        '-y',
        '-i',
        output,
        '-vf',
        'thumbnail,scale=-2:360',
        '-frames:v',
        '1',
        '-q:v',
        '4',
        thumb,
      ])
      await Promise.all([
        upload(output, `${base}/playback.mp4`, 'video/mp4'),
        upload(thumb, `${base}/thumb.jpg`, 'image/jpeg'),
      ])

      await videoRef.update({
        status: 'ready',
        playbackPath: `${base}/playback.mp4`,
        thumbPath: `${base}/thumb.jpg`,
        playbackSizeBytes: (await stat(output)).size,
        processedAt: FieldValue.serverTimestamp(),
        error: FieldValue.delete(),
      })
      await bucket.file(name).setStorageClass('ARCHIVE')
    } catch (err) {
      logger.error('Video processing failed', { name, err })
      if ((await videoRef.get()).exists) {
        await videoRef.update({ status: 'error', error: 'Conversion failed' })
      } else {
        // Deleted mid-conversion: don't leave orphaned outputs behind.
        await bucket.deleteFiles({ prefix: `${base}/` })
      }
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  },
)

function upload(path: string, destination: string, contentType: string) {
  return bucket.upload(path, {
    destination,
    metadata: {
      contentType,
      cacheControl: 'private, max-age=31536000',
      // Lets the client's getDownloadURL() work for files written by the Admin SDK.
      metadata: { firebaseStorageDownloadTokens: randomUUID() },
    },
  })
}

/** Removes a video's files (original, playback, thumbnail) when its doc is deleted. */
export const cleanupVideo = onDocumentDeleted(
  'lessons/{lessonId}/videos/{videoId}',
  async (event) => {
    const { lessonId, videoId } = event.params
    await bucket.deleteFiles({ prefix: `videos/${lessonId}/${videoId}/` })
  },
)

/** Deleting a lesson doc leaves its videos subcollection behind; remove it and all files (videos and PDF notes). */
export const cleanupLesson = onDocumentDeleted('lessons/{lessonId}', async (event) => {
  const { lessonId } = event.params
  await db.recursiveDelete(db.collection(`lessons/${lessonId}/videos`))
  await bucket.deleteFiles({ prefix: `videos/${lessonId}/` })
  await bucket.deleteFiles({ prefix: `notes/${lessonId}/` })
})
