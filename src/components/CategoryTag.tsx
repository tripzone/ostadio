import { useLibrary } from '../hooks/useLibrary'
import { categoryColor, categoryInitial } from '../lib/categoryColor'

/**
 * A category in its own colour so categories are told apart at a glance. `solid` sits on a
 * photo; `soft` (tinted) on a surface.
 */
export function CategoryTag({
  name,
  variant = 'soft',
}: {
  name: string
  variant?: 'solid' | 'soft'
}) {
  const { categories } = useLibrary()
  const color = categoryColor(name, categories)
  return (
    <span
      title={name}
      className="inline-flex max-w-full items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-semibold"
      style={
        variant === 'solid'
          ? { background: color, color: '#1c1917' }
          : { background: `${color}26`, color }
      }
    >
      {variant === 'soft' && (
        <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: color }} />
      )}
      <span className="truncate">{name}</span>
    </span>
  )
}

/**
 * A category as a circle with its initial, tinted like the soft tags (colour wash behind,
 * coloured letter) over a dark blurred base so it reads on any photo. Full name on hover.
 */
export function CategoryInitial({
  name,
  full = false,
  className = '',
}: {
  name: string
  /** Show the whole name in a pill instead of the initial in a circle. */
  full?: boolean
  className?: string
}) {
  const { categories } = useLibrary()
  const color = categoryColor(name, categories)
  return (
    <span
      title={name}
      aria-label={name}
      className={`flex h-6 shrink-0 items-center justify-center rounded-full text-xs font-bold backdrop-blur-md ${
        full ? 'max-w-full px-2.5' : 'w-6'
      } ${className}`}
      style={{
        background: `linear-gradient(${color}33, ${color}33), rgb(0 0 0 / 0.45)`,
        color,
      }}
    >
      {full ? <span className="truncate">{name}</span> : categoryInitial(name, categories)}
    </span>
  )
}
