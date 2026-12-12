import { Link } from 'react-router-dom'
import { useStorageUrl } from '../hooks/useStorageUrl'
import { lessonBlocks } from '../lib/blocks'
import { formatMonthYear } from '../lib/format'
import type { Lesson, Video } from '../types'
import { CategoryInitial } from './CategoryTag'
import { ContentIcons } from './ContentIcons'
import { DifficultyDots } from './Difficulty'
import { Fretboard } from './Fretboard'

/**
 * A lesson in the card view: a large portrait cover taken from its first video (or its first
 * image/PDF/fretboard when it has no videos), with the title over the bottom of the image.
 */
export function LessonCard({
  lesson,
  videos,
  date,
  showCategory = true,
}: {
  lesson: Lesson
  videos: Video[]
  date: Date | null
  /** Off in category mode, where the section heading already says it. */
  showCategory?: boolean
}) {
  const blocks = lessonBlocks(lesson, videos)
  const firstVideo = blocks.find((b) => b.kind === 'video' && b.video.thumbPath)
  const firstNote = blocks.find((b) => b.kind === 'note' && b.note.thumbPath)
  const coverPath =
    firstVideo?.kind === 'video'
      ? firstVideo.video.thumbPath
      : firstNote?.kind === 'note'
        ? (firstNote.note.thumbPath ?? undefined)
        : undefined
  const cover = useStorageUrl(coverPath)
  const diagram = blocks.find((b) => b.kind === 'diagram')
  const firstDiagram = diagram?.kind === 'diagram' ? diagram.set.items[0] : undefined

  return (
    <Link
      to={`/lessons/${lesson.id}`}
      className="group relative block aspect-[4/5] overflow-hidden rounded-xl border border-hairline bg-black transition hover:-translate-y-0.5 hover:border-accent hover:shadow-md"
    >
      {cover ? (
        <img
          src={cover}
          alt=""
          loading="lazy"
          className={`h-full w-full object-cover transition duration-300 group-hover:scale-[1.03] ${
            firstVideo ? '' : 'bg-white object-top'
          }`}
        />
      ) : firstDiagram ? (
        <div className="flex h-full w-full items-center justify-center bg-surface p-6 pb-20">
          <Fretboard diagram={firstDiagram} className="h-full w-full" />
        </div>
      ) : (
        <div className="h-full w-full bg-canvas" />
      )}

      <ContentIcons
        lesson={lesson}
        videos={videos.length}
        tone="overlay"
        className="absolute top-2 right-2"
      />

      <div className="absolute inset-x-0 bottom-0 flex flex-col gap-1.5 bg-gradient-to-t from-black/90 via-black/60 to-transparent p-3 pt-14 text-white">
        <h3 className="line-clamp-3 text-lg leading-tight font-bold tracking-tight sm:text-xl">
          {lesson.title}
        </h3>
        <div className="flex items-end justify-between gap-2 text-xs text-white/70">
          {lesson.difficulty != null ? <DifficultyDots level={lesson.difficulty} /> : <span />}
          {/* Category (full name outside category mode) sits in the corner, above the date. */}
          <span className="flex min-w-0 flex-1 flex-col items-end gap-1.5">
            {showCategory && lesson.category && <CategoryInitial name={lesson.category} full />}
            <span className="tabular-nums">{formatMonthYear(date)}</span>
          </span>
        </div>
      </div>
    </Link>
  )
}
