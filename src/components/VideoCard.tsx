import { useState } from 'react'
import { deleteVideo, updateVideo } from '../firebase/lessons'
import { useStorageUrl } from '../hooks/useStorageUrl'
import { formatDate, formatDuration } from '../lib/format'
import { useOnline, useSavedVideos } from '../lib/offline'
import { useUploadProgress } from '../lib/uploads'
import type { Video } from '../types'
import { BlockCard } from './BlockCard'
import { PlayIcon } from './Icons'

export function VideoCard({
  video,
  canEdit,
  onMoveUp,
  onMoveDown,
  onOpen,
}: {
  video: Video
  canEdit: boolean
  onMoveUp?: () => void
  onMoveDown?: () => void
  /** Opens the video in the full-screen viewer; videos never play inside the card. */
  onOpen?: () => void
}) {
  // Phone recordings are portrait, so cards default to a narrow 9:16 cell; a landscape video
  // (known once its metadata loads) takes two cells at 16:9.
  const [landscape, setLandscape] = useState(false)
  const meta = [
    formatDate(video.recordedAt?.toDate() ?? null),
    formatDuration(video.durationSec),
  ].filter(Boolean)

  return (
    <BlockCard
      preview={
        <Player video={video} landscape={landscape} onLandscape={setLandscape} onOpen={onOpen} />
      }
      className={landscape ? 'col-span-2' : ''}
      kind="video"
      meta={meta}
      description={video.description}
      canEdit={canEdit}
      onMoveUp={onMoveUp}
      onMoveDown={onMoveDown}
      onSave={(fields) => updateVideo(video, fields)}
      onDelete={() => deleteVideo(video)}
    />
  )
}

function Player({
  video,
  landscape,
  onLandscape,
  onOpen,
}: {
  video: Video
  landscape: boolean
  onLandscape: (landscape: boolean) => void
  onOpen?: () => void
}) {
  const aspect = landscape ? 'aspect-video' : 'aspect-[9/16]'
  const progress = useUploadProgress(video.id)
  const src = useStorageUrl(video.status === 'ready' ? video.playbackPath : undefined)
  const poster = useStorageUrl(video.thumbPath)
  const online = useOnline()
  const saved = useSavedVideos().includes(src ?? '')

  if (video.status === 'ready' && src) {
    // A still preview (poster or first frame) with a play button; tapping opens the viewer.
    // The <video> here never plays: it only supplies the frame and the orientation.
    return (
      <button
        type="button"
        onClick={onOpen}
        aria-label="Play video"
        className={`group relative block ${aspect} w-full bg-black`}
      >
        <video
          muted
          playsInline
          preload="metadata"
          tabIndex={-1}
          src={src}
          poster={poster ?? undefined}
          onLoadedMetadata={(e) =>
            onLandscape(e.currentTarget.videoWidth > e.currentTarget.videoHeight)
          }
          className={`pointer-events-none h-full w-full object-contain ${
            !online && !saved ? 'opacity-40' : ''
          }`}
        />
        {(saved || !online) && (
          <span className="absolute top-2 left-2 rounded-full bg-black/60 px-2 py-0.5 text-[10px] font-semibold text-white backdrop-blur">
            {saved ? 'Saved' : 'Not offline'}
          </span>
        )}
        <span className="absolute inset-0 flex items-center justify-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-black/55 text-white transition group-hover:scale-105 group-hover:bg-black/70">
            <PlayIcon className="ml-0.5 h-6 w-6" />
          </span>
        </span>
      </button>
    )
  }

  let message = 'Loading…'
  if (video.status === 'uploading') {
    message = progress != null ? `Uploading… ${Math.round(progress * 100)}%` : 'Uploading…'
  } else if (video.status === 'processing') {
    message = 'Converting for playback — this takes a few minutes'
  } else if (video.status === 'error') {
    message = video.error ?? 'Something went wrong'
  }

  return (
    <div
      className={`flex ${aspect} w-full flex-col items-center justify-center gap-3 bg-canvas px-4 text-center`}
    >
      <p className={`text-sm ${video.status === 'error' ? 'text-danger' : 'text-muted'}`}>
        {message}
      </p>
      {video.status === 'uploading' && progress != null && (
        <div className="h-1.5 w-full max-w-xs overflow-hidden rounded-full bg-hairline">
          <div
            className="h-full bg-accent transition-all"
            style={{ width: `${progress * 100}%` }}
          />
        </div>
      )}
    </div>
  )
}
