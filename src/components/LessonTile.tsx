import type { CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import { useStorageUrl } from '../hooks/useStorageUrl'
import { lessonBlocks, type Block } from '../lib/blocks'
import { chordNames, formatMonthYear } from '../lib/format'
import type { Lesson, Video } from '../types'
import { CategoryTag } from './CategoryTag'
import { DifficultyDots } from './Difficulty'
import { Fretboard } from './Fretboard'
import { FileIcon, ImageIcon, PlayIcon } from './Icons'
import { Chip } from './ui'

/** Cards shown in the fan; anything beyond becomes a "+N" badge. */
const MAX_CARDS = 5

const CARD_CLASS =
  'absolute bottom-0 left-1/2 -ml-[18px] h-12 w-9 origin-bottom overflow-hidden rounded-md shadow-md ring-1 ring-black/15 transition-transform duration-200 [transform:translateX(var(--x))_rotate(var(--r))] group-hover:[transform:translateX(calc(var(--x)*1.5))_rotate(calc(var(--r)*1.4))]'

export function LessonTile({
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
  const chords = chordNames(lesson)
  const blocks = lessonBlocks(lesson, videos)

  return (
    <Link
      to={`/lessons/${lesson.id}`}
      className="group flex flex-col gap-2 rounded-xl border border-hairline bg-surface p-5 transition hover:-translate-y-0.5 hover:border-accent hover:shadow-md"
    >
      <div className="flex items-start gap-3">
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <h3 className="line-clamp-2 text-2xl leading-tight font-bold tracking-tight text-ink group-hover:text-accent">
            {lesson.title}
          </h3>
          <div className="flex items-center gap-3 text-xs text-muted">
            {lesson.difficulty != null && <DifficultyDots level={lesson.difficulty} />}
            <span className="tabular-nums">{formatMonthYear(date)}</span>
          </div>
        </div>
        {blocks.length > 0 && <CardFan blocks={blocks} />}
      </div>
      {lesson.description && (
        <p className="line-clamp-2 text-sm text-muted">{lesson.description}</p>
      )}
      {(chords.length > 0 || (showCategory && lesson.category)) && (
        <div className="mt-auto flex flex-wrap items-center gap-1 pt-2">
          {chords.map((name, i) => (
            <Chip key={`c-${i}`} tone="accent">
              {name}
            </Chip>
          ))}
          {showCategory && lesson.category && <CategoryTag name={lesson.category} />}
        </div>
      )}
    </Link>
  )
}

/**
 * The lesson's blocks as a hand of overlapping cards: how full the hand is shows how much is
 * in the lesson without a full thumbnail per item. Spreads out a little on hover.
 */
function CardFan({ blocks }: { blocks: Block[] }) {
  const cards = blocks.slice(0, MAX_CARDS)
  const spread = cards.length - 1
  const extra = blocks.length - cards.length

  return (
    <div className="relative mt-0.5 mr-1 h-14 w-24 shrink-0" aria-hidden="true">
      {cards.map((block, i) => {
        // -0.5 (leftmost) … 0.5 (rightmost); a lone card sits straight in the middle.
        const t = spread ? i / spread - 0.5 : 0
        const style = {
          '--x': `${t * Math.min(44, spread * 20)}px`,
          '--r': `${t * Math.min(28, spread * 14)}deg`,
          zIndex: i,
        } as CSSProperties
        return <MiniCard key={block.id} block={block} style={style} />
      })}
      {extra > 0 && (
        <span className="absolute -right-1 -bottom-1 z-10 rounded-full bg-ink px-1.5 text-[10px] leading-4 font-semibold text-ink-inverse">
          +{extra}
        </span>
      )}
    </div>
  )
}

/** One card in the fan: a portrait crop of a video frame, a PDF's first page or an image. */
function MiniCard({ block, style }: { block: Block; style: CSSProperties }) {
  if (block.kind === 'diagram') {
    const first = block.set.items[0]
    return (
      <span style={style} className={`${CARD_CLASS} flex items-center justify-center bg-surface`}>
        {first && <Fretboard diagram={first} className="h-full w-full p-0.5" />}
      </span>
    )
  }
  return <MediaCard block={block} style={style} />
}

function MediaCard({
  block,
  style,
}: {
  block: Exclude<Block, { kind: 'diagram' }>
  style: CSSProperties
}) {
  const isNote = block.kind === 'note'
  const isImage = isNote && block.note.kind === 'image'
  const path = isNote ? (block.note.thumbPath ?? undefined) : block.video.thumbPath
  const url = useStorageUrl(path)

  return (
    <span style={style} className={`${CARD_CLASS} ${isNote && !isImage ? 'bg-white' : 'bg-black'}`}>
      {url ? (
        <img
          src={url}
          alt=""
          loading="lazy"
          className={`h-full w-full object-cover ${isNote && !isImage ? 'object-top' : ''}`}
        />
      ) : (
        <span className="flex h-full items-center justify-center bg-canvas text-muted">
          {isImage ? (
            <ImageIcon className="h-4 w-4" />
          ) : isNote ? (
            <FileIcon className="h-4 w-4" />
          ) : (
            <PlayIcon className="h-3.5 w-3.5" />
          )}
        </span>
      )}
      {url && (
        <span className="absolute right-0.5 bottom-0.5 flex items-center rounded bg-black/70 px-0.5 text-[8px] leading-3 font-semibold text-white">
          {isImage ? (
            <ImageIcon className="h-2 w-2" />
          ) : isNote ? (
            'PDF'
          ) : (
            <PlayIcon className="h-2 w-2" />
          )}
        </span>
      )}
    </span>
  )
}
