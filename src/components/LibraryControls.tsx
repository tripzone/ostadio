import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { categoryColor, categoryInitial } from '../lib/categoryColor'
import type { Sort } from '../lib/sort'
import type { Category } from '../types'
import { ArrowDownIcon, ArrowUpIcon, CheckIcon, ForwardIcon } from './Icons'

const monthName = new Intl.DateTimeFormat(undefined, { month: 'short' })
const MONTHS = Array.from({ length: 12 }, (_, m) => monthName.format(new Date(2000, m, 1)))
const LEVELS = [1, 2, 3, 4, 5]

/** Adds or removes one value from a multi-select filter. */
const toggle = <T,>(list: T[], value: T) =>
  list.includes(value) ? list.filter((v) => v !== value) : [...list, value]

const PILL =
  'flex h-9 shrink-0 items-center rounded-full border text-sm font-medium whitespace-nowrap transition'
const PILL_TONE = {
  off: 'border-hairline bg-surface text-ink hover:border-accent',
  soft: 'border-accent/50 bg-accent-soft text-accent',
  on: 'border-accent bg-accent text-ink-inverse',
}

const Chevron = ({ open }: { open: boolean }) => (
  <ForwardIcon className={`h-4 w-4 transition-transform ${open ? '-rotate-90' : 'rotate-90'}`} />
)

const Count = ({ n }: { n: number }) =>
  n > 0 ? (
    <span className="rounded-full bg-accent px-1.5 text-[10px] leading-4 font-semibold text-ink-inverse tabular-nums">
      {n}
    </span>
  ) : null

/**
 * A dropdown anchored under a pill. Portaled to <body> so the horizontally scrolling pill row
 * can't clip it; closes on outside tap or Escape.
 */
function Popover({
  anchor,
  label,
  onClose,
  children,
}: {
  anchor: HTMLElement
  label: string
  onClose: () => void
  children: ReactNode
}) {
  const panel = useRef<HTMLDivElement>(null)
  const [position, setPosition] = useState<{ top: number; left: number; width: number } | null>(
    null,
  )

  useLayoutEffect(() => {
    const place = () => {
      const rect = anchor.getBoundingClientRect()
      const width = Math.min(340, window.innerWidth - 16)
      setPosition({
        top: rect.bottom + 6,
        left: Math.max(8, Math.min(rect.left, window.innerWidth - width - 8)),
        width,
      })
    }
    place()
    window.addEventListener('resize', place)
    window.addEventListener('scroll', place, true)
    return () => {
      window.removeEventListener('resize', place)
      window.removeEventListener('scroll', place, true)
    }
  }, [anchor])

  useEffect(() => {
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node
      if (!panel.current?.contains(target) && !anchor.contains(target)) onClose()
    }
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && onClose()
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [anchor, onClose])

  if (!position) return null
  return createPortal(
    <div
      ref={panel}
      role="dialog"
      aria-label={label}
      style={{ position: 'fixed', ...position }}
      className="animate-viewer-in z-50 flex max-h-[70dvh] flex-col gap-4 overflow-y-auto rounded-2xl border border-hairline bg-surface p-4 shadow-xl"
    >
      {children}
    </div>,
    document.body,
  )
}

function Section({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <span className="text-xs font-semibold tracking-wide text-muted uppercase">{label}</span>
      {children}
    </div>
  )
}

/** A short run of difficulty dots: `n` of them, for the visual sort labels. */
function Dots({ n }: { n: number }) {
  return (
    <span className="inline-flex items-center gap-0.5">
      {Array.from({ length: n }, (_, i) => (
        <span key={i} className="h-1.5 w-1.5 rounded-full bg-current" />
      ))}
    </span>
  )
}

/** "• → •••" (easy first) or "••• → •" (hard first). */
function DifficultyOrder({ from, to }: { from: number; to: number }) {
  return (
    <span className="inline-flex items-center gap-1">
      <Dots n={from} />
      <span className="text-[10px] opacity-60">→</span>
      <Dots n={to} />
    </span>
  )
}

function Segmented<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: ReactNode; title: string }[]
  value: T | null
  onChange: (value: T) => void
}) {
  return (
    <div className="flex rounded-xl border border-hairline bg-canvas p-1">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={value === option.value}
          aria-label={option.title}
          title={option.title}
          onClick={() => onChange(option.value)}
          className={`flex flex-1 items-center justify-center rounded-lg px-2 py-1.5 text-sm transition ${
            value === option.value
              ? 'bg-surface font-semibold text-ink shadow-sm'
              : 'text-muted hover:text-ink'
          }`}
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}

function Bubble({
  active,
  onClick,
  label,
  children,
}: {
  active: boolean
  onClick: () => void
  label?: string
  children: ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      aria-label={label}
      className={`rounded-full border px-3 py-1.5 text-sm transition ${
        active
          ? 'border-accent bg-accent text-ink-inverse'
          : 'border-hairline bg-surface text-ink hover:border-accent'
      }`}
    >
      {children}
    </button>
  )
}

function ClearButton({ disabled, onClick }: { disabled: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className="self-start text-sm text-muted underline-offset-2 hover:text-ink hover:underline disabled:invisible"
    >
      Clear
    </button>
  )
}

function Initial({
  name,
  categories,
  size,
}: {
  name: string
  categories: Category[]
  size: number
}) {
  const color = categoryColor(name, categories)
  return (
    <span
      className="flex shrink-0 items-center justify-center rounded-full font-bold"
      style={{
        width: size,
        height: size,
        fontSize: size * 0.45,
        background: `linear-gradient(${color}33, ${color}33), var(--color-surface)`,
        color,
        boxShadow: `0 0 0 1px ${color}55`,
      }}
    >
      {categoryInitial(name, categories)}
    </span>
  )
}

/**
 * Category pill. The main part switches category mode (lessons chunked under a heading per
 * category); the chevron opens the list of categories to show or hide.
 */
export function CategoryControl({
  categories,
  allCategories,
  grouped,
  onGroupedChange,
  selected,
  onSelectedChange,
}: {
  /** Categories that have lessons. */
  categories: Category[]
  /** Every category, which fixes each one's colour and letter. */
  allCategories: Category[]
  grouped: boolean
  onGroupedChange: (grouped: boolean) => void
  selected: string[]
  onSelectedChange: (selected: string[]) => void
}) {
  const [anchor, setAnchor] = useState<HTMLDivElement | null>(null)
  const [open, setOpen] = useState(false)
  const tone = grouped ? 'on' : selected.length ? 'soft' : 'off'

  return (
    <>
      <div ref={setAnchor} className={`${PILL} ${PILL_TONE[tone]}`}>
        <button
          type="button"
          onClick={() => onGroupedChange(!grouped)}
          aria-pressed={grouped}
          title={grouped ? 'Stop grouping by category' : 'Group by category'}
          className="flex h-full items-center gap-1.5 pr-2 pl-3.5"
        >
          Category
          {selected.length > 0 && (
            <span className="flex -space-x-1">
              {selected.map((name) => (
                <Initial key={name} name={name} categories={allCategories} size={18} />
              ))}
            </span>
          )}
        </button>
        <span className="h-4 w-px bg-current opacity-25" aria-hidden="true" />
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-label="Choose categories"
          aria-expanded={open}
          className="flex h-full items-center pr-2.5 pl-1.5"
        >
          <Chevron open={open} />
        </button>
      </div>

      {open && anchor && (
        <Popover anchor={anchor} label="Categories" onClose={() => setOpen(false)}>
          <button
            type="button"
            role="switch"
            aria-checked={grouped}
            onClick={() => onGroupedChange(!grouped)}
            className="flex items-center justify-between text-sm font-medium text-ink"
          >
            Group by category
            <span
              className={`relative h-5 w-9 rounded-full transition-colors ${
                grouped ? 'bg-accent' : 'bg-hairline'
              }`}
            >
              <span
                className={`absolute top-0.5 left-0.5 h-4 w-4 rounded-full bg-white shadow transition-transform ${
                  grouped ? 'translate-x-4' : ''
                }`}
              />
            </span>
          </button>
          <Section label="Show">
            <div className="-mx-2 flex flex-col">
              {[null, ...categories.map((c) => c.name)].map((name) => {
                const active = name === null ? !selected.length : selected.includes(name)
                return (
                  <button
                    key={name ?? 'all'}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onSelectedChange(name === null ? [] : toggle(selected, name))}
                    className="flex items-center gap-3 rounded-lg px-2 py-2 text-left text-sm text-ink transition hover:bg-canvas"
                  >
                    {name === null ? (
                      <span className="h-6 w-6 shrink-0" />
                    ) : (
                      <Initial name={name} categories={allCategories} size={24} />
                    )}
                    <span className="flex-1">{name ?? 'All categories'}</span>
                    {active && <CheckIcon className="h-4 w-4 text-accent" />}
                  </button>
                )
              })}
            </div>
          </Section>
        </Popover>
      )}
    </>
  )
}

/** A pill that opens a dropdown; shows a short note of what it has applied. */
function DropdownPill({
  label,
  note,
  count,
  active,
  open,
  onToggle,
  anchorRef,
}: {
  label: string
  note?: ReactNode
  count: number
  active: boolean
  open: boolean
  onToggle: () => void
  anchorRef: (el: HTMLButtonElement | null) => void
}) {
  return (
    <button
      ref={anchorRef}
      type="button"
      onClick={onToggle}
      aria-expanded={open}
      className={`${PILL} ${PILL_TONE[active ? 'soft' : 'off']} gap-1.5 pr-2.5 pl-3.5`}
    >
      {label}
      {note && <span className="flex items-center font-normal opacity-80">{note}</span>}
      <Count n={count} />
      <Chevron open={open} />
    </button>
  )
}

/** Difficulty pill: sort easy → hard or hard → easy, and/or show only some levels. */
export function DifficultyControl({
  sort,
  onSortChange,
  levels,
  onLevelsChange,
}: {
  sort: Sort
  onSortChange: (sort: Sort) => void
  levels: number[]
  onLevelsChange: (levels: number[]) => void
}) {
  const [anchor, setAnchor] = useState<HTMLButtonElement | null>(null)
  const [open, setOpen] = useState(false)
  const sorting = sort === 'easiest' || sort === 'hardest'

  return (
    <>
      <DropdownPill
        label="Difficulty"
        note={
          sort === 'easiest' ? (
            <DifficultyOrder from={1} to={3} />
          ) : sort === 'hardest' ? (
            <DifficultyOrder from={3} to={1} />
          ) : undefined
        }
        count={levels.length}
        active={sorting || levels.length > 0}
        open={open}
        onToggle={() => setOpen((o) => !o)}
        anchorRef={setAnchor}
      />
      {open && anchor && (
        <Popover anchor={anchor} label="Difficulty" onClose={() => setOpen(false)}>
          <Section label="Sort">
            <Segmented
              options={[
                { value: 'off', label: 'Off', title: 'No difficulty sort' },
                {
                  value: 'easiest',
                  label: <DifficultyOrder from={1} to={3} />,
                  title: 'Easiest first',
                },
                {
                  value: 'hardest',
                  label: <DifficultyOrder from={3} to={1} />,
                  title: 'Hardest first',
                },
              ]}
              value={sorting ? sort : 'off'}
              // Turning the difficulty sort off falls back to the default date order.
              onChange={(value) => onSortChange(value === 'off' ? 'newest' : value)}
            />
          </Section>
          <Section label="Show levels">
            <div className="flex flex-wrap gap-2">
              <Bubble active={!levels.length} onClick={() => onLevelsChange([])}>
                Any
              </Bubble>
              {LEVELS.map((level) => (
                <Bubble
                  key={level}
                  active={levels.includes(level)}
                  onClick={() => onLevelsChange(toggle(levels, level))}
                  label={`Level ${level}`}
                >
                  {/* Dots in the bubble's own colour so they read in both states. */}
                  <span className="flex items-center gap-1 py-1">
                    {LEVELS.map((n) => (
                      <span
                        key={n}
                        className={`h-2 w-2 rounded-full bg-current ${n <= level ? '' : 'opacity-25'}`}
                      />
                    ))}
                  </span>
                </Bubble>
              ))}
            </div>
          </Section>
          <ClearButton
            disabled={!sorting && !levels.length}
            onClick={() => {
              onLevelsChange([])
              if (sorting) onSortChange('newest')
            }}
          />
        </Popover>
      )}
    </>
  )
}

/** Date pill: sort newest/oldest, and/or show only some years and months. */
export function DateControl({
  sort,
  onSortChange,
  years,
  months,
  selectedYears,
  onYearsChange,
  selectedMonths,
  onMonthsChange,
}: {
  sort: Sort
  onSortChange: (sort: Sort) => void
  /** Years and months (0–11) that have lessons. */
  years: number[]
  months: number[]
  selectedYears: number[]
  onYearsChange: (years: number[]) => void
  selectedMonths: number[]
  onMonthsChange: (months: number[]) => void
}) {
  const [anchor, setAnchor] = useState<HTMLButtonElement | null>(null)
  const [open, setOpen] = useState(false)
  const filters = selectedYears.length + selectedMonths.length
  const dateSort = sort === 'newest' || sort === 'oldest' ? sort : null

  return (
    <>
      <DropdownPill
        label="Date"
        note={sort === 'oldest' ? <ArrowUpIcon className="h-4 w-4" /> : undefined}
        count={filters}
        active={sort === 'oldest' || filters > 0}
        open={open}
        onToggle={() => setOpen((o) => !o)}
        anchorRef={setAnchor}
      />
      {open && anchor && (
        <Popover anchor={anchor} label="Date" onClose={() => setOpen(false)}>
          <Section label="Sort">
            <Segmented
              options={[
                {
                  value: 'newest',
                  label: <ArrowDownIcon className="h-5 w-5" />,
                  title: 'Newest first',
                },
                {
                  value: 'oldest',
                  label: <ArrowUpIcon className="h-5 w-5" />,
                  title: 'Oldest first',
                },
              ]}
              value={dateSort}
              onChange={onSortChange}
            />
          </Section>
          {years.length > 0 && (
            <Section label="Year">
              <div className="flex flex-wrap gap-2">
                <Bubble active={!selectedYears.length} onClick={() => onYearsChange([])}>
                  Any
                </Bubble>
                {years.map((year) => (
                  <Bubble
                    key={year}
                    active={selectedYears.includes(year)}
                    onClick={() => onYearsChange(toggle(selectedYears, year))}
                  >
                    {year}
                  </Bubble>
                ))}
              </div>
            </Section>
          )}
          {months.length > 0 && (
            <Section label="Month">
              <div className="flex flex-wrap gap-2">
                <Bubble active={!selectedMonths.length} onClick={() => onMonthsChange([])}>
                  Any
                </Bubble>
                {months.map((month) => (
                  <Bubble
                    key={month}
                    active={selectedMonths.includes(month)}
                    onClick={() => onMonthsChange(toggle(selectedMonths, month))}
                  >
                    {MONTHS[month]}
                  </Bubble>
                ))}
              </div>
            </Section>
          )}
          <ClearButton
            disabled={!filters && sort !== 'oldest'}
            onClick={() => {
              onYearsChange([])
              onMonthsChange([])
              if (sort === 'oldest') onSortChange('newest')
            }}
          />
        </Popover>
      )}
    </>
  )
}
