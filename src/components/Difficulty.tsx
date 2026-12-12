const DIFFICULTY_LEVELS = [1, 2, 3, 4, 5]

/** A lesson's difficulty as filled dots out of five; the unfilled ones show the scale. */
export function DifficultyDots({ level, size = 'sm' }: { level: number; size?: 'sm' | 'md' }) {
  const dot = size === 'md' ? 'h-2.5 w-2.5' : 'h-2 w-2'
  return (
    <span
      className="inline-flex items-center gap-1"
      role="img"
      aria-label={`Difficulty ${level} of 5`}
      title={`Difficulty ${level} of 5`}
    >
      {DIFFICULTY_LEVELS.map((n) => (
        <span
          key={n}
          className={`${dot} rounded-full ${n <= level ? 'bg-accent' : 'bg-hairline'}`}
        />
      ))}
    </span>
  )
}

/**
 * Compact difficulty: only as many circles as the level, overlapping like a stack, for tight
 * spaces such as list rows. The ring in the surface colour keeps each circle distinct.
 */
export function DifficultyStack({ level, color }: { level: number; color?: string }) {
  return (
    <span
      className="inline-flex items-center"
      role="img"
      aria-label={`Difficulty ${level} of 5`}
      title={`Difficulty ${level} of 5`}
    >
      {DIFFICULTY_LEVELS.slice(0, level).map((n) => (
        <span
          key={n}
          className={`h-2.5 w-2.5 rounded-full ring-2 ring-surface ${color ? '' : 'bg-accent'} ${
            n > 1 ? '-ml-1' : ''
          }`}
          style={color ? { background: color } : undefined}
        />
      ))}
    </span>
  )
}

/** Five tappable dots; tapping the current level again clears it. */
export function DifficultyPicker({
  value,
  onChange,
}: {
  value: number | null
  onChange: (level: number | null) => void
}) {
  return (
    <div className="flex items-center gap-3">
      <div className="flex gap-1" role="radiogroup" aria-label="Difficulty">
        {DIFFICULTY_LEVELS.map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={value === n}
            aria-label={`${n} of 5`}
            onClick={() => onChange(value === n ? null : n)}
            className="group/dot rounded-full p-1 focus:ring-2 focus:ring-accent focus:outline-none"
          >
            <span
              className={`block h-5 w-5 rounded-full border-2 transition-colors ${
                value != null && n <= value
                  ? 'border-accent bg-accent'
                  : 'border-hairline group-hover/dot:border-accent'
              }`}
            />
          </button>
        ))}
      </div>
      <span className="text-xs text-muted">{value ? `${value} of 5` : 'Not set'}</span>
    </div>
  )
}
