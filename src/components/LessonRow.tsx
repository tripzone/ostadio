import { Link } from 'react-router-dom'
import { useLibrary } from '../hooks/useLibrary'
import { categoryColor } from '../lib/categoryColor'
import { formatMonthYear } from '../lib/format'
import type { Lesson, Video } from '../types'
import { ContentIcons } from './ContentIcons'
import { DifficultyStack } from './Difficulty'

/** A lesson as a single line in the list view: only the title gives way when space is short. */
export function LessonRow({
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
  const { categories } = useLibrary()
  const color = lesson.category ? categoryColor(lesson.category, categories) : undefined
  return (
    <Link
      to={`/lessons/${lesson.id}`}
      className="group flex items-center gap-2 px-4 py-2.5 sm:gap-3 transition hover:bg-canvas"
    >
      <h3 className="min-w-0 flex-1 truncate font-semibold text-ink group-hover:text-accent">
        {lesson.title}
      </h3>
      {/* Fixed-width columns so icons, difficulty and category line up row to row. */}
      <span className="flex w-12 shrink-0 justify-end sm:w-20">
        <ContentIcons lesson={lesson} videos={videos.length} />
      </span>
      {/* Difficulty as circles in the category's colour, then (outside category mode, where the
          section already says it) the category's name. */}
      <span
        className={`flex shrink-0 items-center gap-2 text-xs text-muted ${
          showCategory ? 'w-24 sm:w-44' : 'w-9'
        }`}
        title={lesson.category ?? undefined}
      >
        {lesson.difficulty != null ? (
          <DifficultyStack level={lesson.difficulty} color={color} />
        ) : (
          color && (
            <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: color }} />
          )
        )}
        {showCategory && lesson.category && <span className="truncate">{lesson.category}</span>}
      </span>
      {date && (
        <span className="w-14 shrink-0 text-right text-xs text-muted tabular-nums">
          {formatMonthYear(date)}
        </span>
      )}
    </Link>
  )
}
