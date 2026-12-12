import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useStorageUrl } from '../hooks/useStorageUrl'
import { formatDate, formatDuration } from '../lib/format'
import { saveVideoOffline, useOnline } from '../lib/offline'
import type { Video } from '../types'
import { BackIcon, CloseIcon, ForwardIcon, PlayIcon } from './Icons'

/**
 * Full-screen vertical feed of a lesson's videos, like a social media reel: swipe (or scroll,
 * or use the arrow keys) and each video snaps into place and plays; the rest pause. Only the
 * videos next to the current one load, so a long lesson stays light.
 */
export function VideoViewer({
  videos,
  index,
  onIndex,
  onClose,
}: {
  videos: Video[]
  index: number
  onIndex: (index: number) => void
  onClose: () => void
}) {
  const scroller = useRef<HTMLDivElement>(null)
  const players = useRef(new Map<number, HTMLVideoElement>())
  const [active, setActive] = useState(index)
  /** Browsers may refuse sound without a fresh tap; then the feed plays muted until one. */
  const [muted, setMuted] = useState(false)

  // Start on the tapped video without animating through the ones before it.
  const startIndex = useRef(index)
  useLayoutEffect(() => {
    const el = scroller.current
    if (el) el.scrollTop = startIndex.current * el.clientHeight
  }, [])

  // The slide mostly on screen is the active one.
  useEffect(() => {
    const root = scroller.current
    if (!root) return
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) setActive(Number((entry.target as HTMLElement).dataset.index))
        }
      },
      { root, threshold: 0.6 },
    )
    root.querySelectorAll('[data-index]').forEach((slide) => observer.observe(slide))
    return () => observer.disconnect()
  }, [videos.length])

  useEffect(() => {
    if (active !== index) onIndex(active)
  }, [active, index, onIndex])

  // Layout effect: on open this runs inside the tap that opened the viewer, which iOS requires
  // for playback with sound.
  useLayoutEffect(() => {
    for (const [i, player] of players.current) {
      if (i !== active) {
        player.pause()
        continue
      }
      player.muted = muted
      player.play().catch(() => {
        if (player.muted) return
        player.muted = true
        setMuted(true)
        player.play().catch(() => {})
      })
    }
  }, [active, muted])

  const scrollTo = (i: number) => {
    const el = scroller.current
    if (el && i >= 0 && i < videos.length) {
      el.scrollTo({ top: i * el.clientHeight, behavior: 'smooth' })
    }
  }

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[event.key]
      if (event.key === 'Escape') onClose()
      else if (step) {
        // Otherwise a focused <video> would seek, or the page would scroll by a few pixels.
        event.preventDefault()
        scrollTo(active + step)
      } else if (event.key === ' ') {
        event.preventDefault()
        const player = players.current.get(active)
        if (player) void (player.paused ? player.play() : player.pause())
      }
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  })

  useEffect(() => {
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = previous
    }
  }, [])

  const navButton =
    'rounded-full bg-white/10 p-2.5 text-white backdrop-blur transition hover:bg-white/20 disabled:invisible'

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Video player"
      className="animate-viewer-in fixed inset-0 z-50 bg-black"
    >
      <div
        ref={scroller}
        className="h-full snap-y snap-mandatory overflow-y-scroll overscroll-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {videos.map((video, i) => (
          <Slide
            key={video.id}
            video={video}
            index={i}
            // Neighbours load ahead so the next swipe starts instantly.
            near={Math.abs(i - active) <= 1}
            playerRef={(el) => {
              if (el) players.current.set(i, el)
              else players.current.delete(i)
            }}
          />
        ))}
      </div>

      <div className="pointer-events-none absolute inset-x-0 top-0 flex items-center justify-between bg-gradient-to-b from-black/60 to-transparent px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-6 text-sm text-white/85">
        <span className="tabular-nums">
          {active + 1} / {videos.length}
        </span>
        {muted && (
          <button
            type="button"
            onClick={() => setMuted(false)}
            className="pointer-events-auto rounded-full bg-white/15 px-3 py-1 text-xs font-medium text-white backdrop-blur"
          >
            Tap for sound
          </button>
        )}
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="pointer-events-auto rounded-full p-1.5 text-white transition hover:bg-white/15"
        >
          <CloseIcon className="h-6 w-6" />
        </button>
      </div>

      {/* Touch screens swipe; larger screens also get buttons. */}
      <div className="absolute top-1/2 right-4 hidden -translate-y-1/2 flex-col gap-3 sm:flex">
        <button
          type="button"
          onClick={() => scrollTo(active - 1)}
          disabled={active === 0}
          aria-label="Previous video"
          className={navButton}
        >
          <BackIcon className="h-6 w-6 rotate-90" />
        </button>
        <button
          type="button"
          onClick={() => scrollTo(active + 1)}
          disabled={active === videos.length - 1}
          aria-label="Next video"
          className={navButton}
        >
          <ForwardIcon className="h-6 w-6 rotate-90" />
        </button>
      </div>
    </div>,
    document.body,
  )
}

function Slide({
  video,
  index,
  near,
  playerRef,
}: {
  video: Video
  index: number
  near: boolean
  playerRef: (el: HTMLVideoElement | null) => void
}) {
  const src = useStorageUrl(near ? video.playbackPath : undefined)
  const poster = useStorageUrl(video.thumbPath)
  const [paused, setPaused] = useState(true)
  const [time, setTime] = useState(0)
  const [duration, setDuration] = useState(video.durationSec ?? 0)
  const [failed, setFailed] = useState(false)
  const online = useOnline()
  const meta = [
    formatDate(video.recordedAt?.toDate() ?? null),
    formatDuration(video.durationSec),
  ].filter(Boolean)

  return (
    <section
      data-index={index}
      className="relative flex h-full w-full snap-start snap-always items-center justify-center"
    >
      {src ? (
        <video
          ref={playerRef}
          src={src}
          poster={poster ?? undefined}
          playsInline
          loop
          preload="auto"
          onClick={(e) =>
            void (e.currentTarget.paused ? e.currentTarget.play() : e.currentTarget.pause())
          }
          onPlay={() => setPaused(false)}
          // Once it's actually playing, keep a copy for offline (the last few are kept).
          onPlaying={() => saveVideoOffline(src)}
          onError={() => setFailed(true)}
          onLoadedData={() => setFailed(false)}
          onPause={() => setPaused(true)}
          onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
          onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
          className="h-full w-full object-contain"
        />
      ) : poster ? (
        <img src={poster} alt="" className="h-full w-full object-contain" />
      ) : null}

      {(failed || (!src && !online)) && (
        <p className="absolute top-1/3 mx-6 rounded-xl bg-black/70 px-4 py-3 text-center text-sm text-white backdrop-blur">
          {online
            ? 'This video couldn’t be loaded.'
            : 'This video isn’t saved for offline. The last few videos you played are.'}
        </p>
      )}

      {src && paused && !failed && (
        <span className="pointer-events-none absolute flex h-16 w-16 items-center justify-center rounded-full bg-black/45 text-white backdrop-blur">
          <PlayIcon className="ml-1 h-8 w-8" />
        </span>
      )}

      <div className="pointer-events-none absolute inset-x-0 bottom-0 flex flex-col gap-2 bg-gradient-to-t from-black/75 via-black/35 to-transparent px-4 pt-16 pb-[max(1rem,env(safe-area-inset-bottom))] text-white sm:px-8">
        {meta.length > 0 && <p className="text-sm font-semibold">{meta.join(' · ')}</p>}
        {video.description && (
          <p className="line-clamp-2 text-sm whitespace-pre-line text-white/85">
            {video.description}
          </p>
        )}
        {src && duration > 0 && (
          <input
            type="range"
            min={0}
            max={duration}
            step={0.1}
            value={Math.min(time, duration)}
            aria-label="Seek"
            onChange={(e) => {
              const player = e.currentTarget.closest('section')?.querySelector('video')
              if (player) player.currentTime = Number(e.target.value)
            }}
            className="pointer-events-auto h-1 w-full cursor-pointer accent-white"
          />
        )}
      </div>
    </section>
  )
}
