import { useId } from 'react'
import type { Lesson } from '../types'

/** Outlines drawn per kind before the rest are implied; keeps a stack compact. */
const MAX_PER_KIND = 4

type Kind = 'video' | 'pdf' | 'image' | 'chord'

// One portrait frame (phone video / page proportions), and how far each card behind peeks out.
const W = 11
const H = 15
const PEEK = 3
const PAD = 1.2

/**
 * What a lesson holds as outline icons: one stack per kind (videos, PDFs, images, fretboards),
 * with a frame per item peeking out behind the front one, so the depth shows the count
 * without numbers. `overlay` sits on a photo; `plain` on a surface.
 */
export function ContentIcons({
  lesson,
  videos,
  tone = 'plain',
  className = '',
}: {
  lesson: Lesson
  videos: number
  tone?: 'overlay' | 'plain'
  className?: string
}) {
  const images = lesson.notes.filter((n) => n.kind === 'image').length
  const kinds = (
    [
      { kind: 'video', count: videos, label: 'video' },
      { kind: 'pdf', count: lesson.notes.length - images, label: 'PDF' },
      { kind: 'image', count: images, label: 'image' },
      { kind: 'chord', count: lesson.diagramSets.length, label: 'fretboard' },
    ] as const
  ).filter((k) => k.count > 0)
  if (!kinds.length) return null

  const color =
    tone === 'overlay'
      ? 'text-white [filter:drop-shadow(0_1px_1.5px_rgb(0_0_0/0.7))]'
      : 'text-muted'

  return (
    <span
      className={`flex items-end gap-2 ${color} ${className}`}
      role="img"
      aria-label={kinds.map((k) => `${k.count} ${k.label}${k.count === 1 ? '' : 's'}`).join(', ')}
    >
      {kinds.map(({ kind, count }) => (
        <Stack
          key={kind}
          kind={kind}
          count={Math.min(count, MAX_PER_KIND)}
          large={tone === 'overlay'}
        />
      ))}
    </span>
  )
}

function Stack({ kind, count, large }: { kind: Kind; count: number; large: boolean }) {
  const id = useId()
  const width = W + (count - 1) * PEEK + PAD * 2
  const height = H + (count - 1) * PEEK + PAD * 2
  // Layer 0 is the front card, bottom-left; each one behind sits up and to the right.
  const at = (layer: number) => ({
    x: PAD + layer * PEEK,
    y: PAD + (count - 1 - layer) * PEEK,
  })

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      style={{ height: large ? 20 : 15 }}
      className="w-auto shrink-0 overflow-visible"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <defs>
        {Array.from({ length: count }, (_, layer) => (
          // Hide the parts of this outline covered by the cards in front, plus a small gap.
          <mask key={layer} id={`${id}-${layer}`}>
            <rect x={-2} y={-2} width={width + 4} height={height + 4} fill="white" />
            {Array.from({ length: layer }, (_, front) => {
              const { x, y } = at(front)
              return (
                <rect
                  key={front}
                  x={x - 1.3}
                  y={y - 1.3}
                  width={W + 2.6}
                  height={H + 2.6}
                  rx={2.8}
                  fill="black"
                  stroke="none"
                />
              )
            })}
          </mask>
        ))}
      </defs>
      {Array.from({ length: count }, (_, i) => count - 1 - i).map((layer) => {
        const { x, y } = at(layer)
        return (
          <g key={layer} mask={`url(#${id}-${layer})`} opacity={layer ? 0.75 : 1}>
            <rect x={x} y={y} width={W} height={H} rx={2} />
            {layer === 0 && <Glyph kind={kind} x={x} y={y} />}
          </g>
        )
      })}
    </svg>
  )
}

/** The mark inside the front card that says what kind of item the stack is. */
function Glyph({ kind, x, y }: { kind: Kind; x: number; y: number }) {
  const cx = x + W / 2
  const cy = y + H / 2
  switch (kind) {
    case 'video':
      return <path d={`M${cx - 1.6} ${cy - 2.4}v4.8l3.8-2.4z`} fill="currentColor" stroke="none" />
    case 'pdf':
      return <path d={`M${x + 3} ${cy - 2.5}h5M${x + 3} ${cy}h5M${x + 3} ${cy + 2.5}h3`} />
    case 'image':
      return (
        <>
          <circle cx={x + 3.8} cy={y + 4.6} r={1} fill="currentColor" stroke="none" />
          <path d={`M${x + 1.5} ${y + H - 3}l3.2-3.6 2.2 2.2 1.6-1.6 1.5 1.7`} />
        </>
      )
    case 'chord':
      return (
        <path
          d={`M${x + 3.7} ${y + 3}v${H - 6}M${x + 7.3} ${y + 3}v${H - 6}M${x + 2} ${y + 5.5}h${W - 4}M${x + 2} ${y + 9.5}h${W - 4}`}
          strokeWidth={0.9}
        />
      )
  }
}
