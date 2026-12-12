import { useMemo, useState, type ReactNode } from 'react'
import Fuse from 'fuse.js'
import { useLibrary } from '../hooks/useLibrary'
import { categoryColor, categoryInitial } from '../lib/categoryColor'
import { chordNames, lessonDate } from '../lib/format'
import { SORTS, type Sort } from '../lib/sort'
import { CardsIcon, ForwardIcon, GridIcon, ListIcon, SearchIcon } from './Icons'
import { LessonCard } from './LessonCard'
import { LessonRow } from './LessonRow'
import { LessonTile } from './LessonTile'
import { CategoryControl, DateControl, DifficultyControl } from './LibraryControls'
import { inputClass } from './ui'

type View = 'grid' | 'cards' | 'list'

const NO_CATEGORY = 'No category'

/**
 * One category's chunk in category mode: a prominent heading with the category's letter and
 * colour, and a bar in that colour running down the left of its lessons until the next one.
 */
function CategorySection({
  name,
  count,
  children,
}: {
  name: string
  count: number
  children: ReactNode
}) {
  const { categories } = useLibrary()
  const color = name === NO_CATEGORY ? 'var(--color-muted)' : categoryColor(name, categories)
  // Tapping the heading folds the section away; remembered per category in this browser.
  const [collapsed, setCollapsed] = usePreference<'open' | 'closed'>(
    `ostadio-collapsed:${name}`,
    'open',
    ['open', 'closed'],
  )
  const open = collapsed === 'open'
  return (
    <section
      className="mt-2 flex flex-col gap-3 border-l-[3px] pl-3 sm:pl-4"
      style={{ borderColor: color }}
    >
      <h2>
        <button
          type="button"
          onClick={() => setCollapsed(open ? 'closed' : 'open')}
          aria-expanded={open}
          className="group flex w-full items-center gap-2.5 text-left"
        >
          {name !== NO_CATEGORY && (
            <span
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold"
              style={{ background: `${color}33`, color }}
            >
              {categoryInitial(name, categories)}
            </span>
          )}
          <span className="text-2xl font-bold tracking-tight text-ink">{name}</span>
          <span className="text-sm font-medium text-muted tabular-nums">{count}</span>
          <ForwardIcon
            className={`h-5 w-5 text-muted transition-transform group-hover:text-ink ${
              open ? 'rotate-90' : ''
            }`}
          />
        </button>
      </h2>
      {open && children}
    </section>
  )
}

/** Sort, grouping and view are per-viewer preferences, remembered in this browser only. */
function usePreference<T extends string>(key: string, fallback: T, allowed: readonly T[]) {
  const [value, setValue] = useState<T>(() => {
    try {
      const saved = localStorage.getItem(key) as T | null
      return saved && allowed.includes(saved) ? saved : fallback
    } catch {
      return fallback
    }
  })
  const update = (next: T) => {
    setValue(next)
    try {
      localStorage.setItem(key, next)
    } catch {
      // Private mode etc.: the choice just won't survive a reload.
    }
  }
  return [value, update] as const
}

export function LessonGrid() {
  const { lessons, categories, videosByLesson, loading } = useLibrary()
  const [query, setQuery] = useState('')
  /** Each filter is multi-select: a lesson matches any chosen value (empty means all), and
   * filters combine, e.g. 2025 + Oct = October 2025, Oct alone = every October. */
  const [categoryFilter, setCategoryFilter] = useState<string[]>([])
  const [yearFilter, setYearFilter] = useState<number[]>([])
  const [monthFilter, setMonthFilter] = useState<number[]>([])
  const [difficultyFilter, setDifficultyFilter] = useState<number[]>([])
  const [sort, setSort] = usePreference<Sort>('ostadio-sort', 'newest', SORTS)
  /** Category mode: lessons chunked under a heading per category, the sort applying within. */
  const [grouping, setGrouping] = usePreference<'on' | 'off'>('ostadio-group', 'off', ['on', 'off'])
  const grouped = grouping === 'on'
  const [view, setView] = usePreference<View>('ostadio-view', 'cards', ['grid', 'cards', 'list'])

  const entries = useMemo(
    () =>
      lessons
        .map((lesson) => {
          const videos = videosByLesson.get(lesson.id) ?? []
          return {
            lesson,
            videos,
            date: lessonDate(lesson, videos),
            title: lesson.title,
            description: lesson.description,
            category: lesson.category ?? '',
            chords: chordNames(lesson),
            videoText: videos.map((v) => `${v.title} ${v.description}`).join(' '),
            noteText: lesson.notes.map((n) => n.name).join(' '),
            fretboardText: lesson.diagramSets
              .flatMap((set) => [set.name, ...set.items.map((item) => item.name)])
              .join(' '),
          }
        })
        .sort((a, b) => (b.date?.getTime() ?? 0) - (a.date?.getTime() ?? 0)),
    [lessons, videosByLesson],
  )

  const fuse = useMemo(
    () =>
      new Fuse(entries, {
        keys: [
          { name: 'title', weight: 3 },
          { name: 'chords', weight: 2 },
          { name: 'category', weight: 2 },
          'description',
          'videoText',
          'noteText',
          { name: 'fretboardText', weight: 2 },
        ],
        threshold: 0.35,
        ignoreLocation: true,
      }),
    [entries],
  )

  // Only offer categories, years and months that actually have lessons.
  const usedCategories = categories.filter((c) => entries.some((e) => e.category === c.name))
  const years = [...new Set(entries.flatMap((e) => (e.date ? [e.date.getFullYear()] : [])))].sort(
    (a, b) => b - a,
  )
  const months = [...new Set(entries.flatMap((e) => (e.date ? [e.date.getMonth()] : [])))].sort(
    (a, b) => a - b,
  )

  const trimmed = query.trim()
  // Fuse ranks by relevance; the chosen sort still applies so results read like the list.
  const matches = trimmed ? fuse.search(trimmed).map((r) => r.item) : entries
  const filtered = matches.filter(
    (e) =>
      (!categoryFilter.length || categoryFilter.includes(e.category)) &&
      (!yearFilter.length || (e.date !== null && yearFilter.includes(e.date.getFullYear()))) &&
      (!monthFilter.length || (e.date !== null && monthFilter.includes(e.date.getMonth()))) &&
      (!difficultyFilter.length ||
        (e.lesson.difficulty != null && difficultyFilter.includes(e.lesson.difficulty))),
  )

  type Entry = (typeof entries)[number]
  const time = (e: Entry) => e.date?.getTime() ?? 0
  const newest = (a: Entry, b: Entry) => time(b) - time(a)
  const visible = [...filtered].sort((a, b) => {
    switch (sort) {
      case 'oldest':
        return time(a) - time(b)
      case 'easiest':
        // Unrated lessons go last either way; ties fall back to newest first.
        return (a.lesson.difficulty ?? 6) - (b.lesson.difficulty ?? 6) || newest(a, b)
      case 'hardest':
        return (b.lesson.difficulty ?? 0) - (a.lesson.difficulty ?? 0) || newest(a, b)
      default:
        return newest(a, b)
    }
  })

  // Category mode: a heading per category in the categories' own order, uncategorized last;
  // `visible` is already sorted, so each chunk keeps the chosen sort.
  const groups: { name: string | null; entries: Entry[] }[] = grouped
    ? [...new Set([...categories.map((c) => c.name), ...visible.map((e) => e.category)])]
        .sort((a, b) => Number(a === '') - Number(b === ''))
        .map((name) => ({
          name: name || NO_CATEGORY,
          entries: visible.filter((e) => e.category === name),
        }))
        .filter((group) => group.entries.length > 0)
    : [{ name: null, entries: visible }]

  const renderEntries = (list: Entry[]) =>
    view === 'grid' ? (
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {list.map(({ lesson, videos, date }) => (
          <LessonTile
            key={lesson.id}
            lesson={lesson}
            videos={videos}
            date={date}
            showCategory={!grouped}
          />
        ))}
      </div>
    ) : view === 'cards' ? (
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 xl:grid-cols-5">
        {list.map(({ lesson, videos, date }) => (
          <LessonCard
            key={lesson.id}
            lesson={lesson}
            videos={videos}
            date={date}
            showCategory={!grouped}
          />
        ))}
      </div>
    ) : (
      <div className="divide-y divide-hairline overflow-hidden rounded-xl border border-hairline bg-surface">
        {list.map(({ lesson, videos, date }) => (
          <LessonRow
            key={lesson.id}
            lesson={lesson}
            videos={videos}
            date={date}
            showCategory={!grouped}
          />
        ))}
      </div>
    )

  const filtering =
    categoryFilter.length + yearFilter.length + monthFilter.length + difficultyFilter.length > 0

  return (
    <div className="flex flex-col gap-4">
      {/* Search filters as you type; the view switch sits beside it. */}
      <div className="flex items-center gap-2">
        <div className="relative min-w-0 flex-1">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-3 h-5 w-5 -translate-y-1/2 text-muted" />
          <input
            type="search"
            enterKeyHint="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
            placeholder="Search lessons, chords, categories…"
            aria-label="Search lessons"
            className={`${inputClass} py-2.5 pl-10 text-base sm:text-sm`}
          />
        </div>
        <div
          className="flex shrink-0 rounded-lg border border-hairline bg-surface p-0.5"
          role="group"
          aria-label="View"
        >
          {(
            [
              ['cards', CardsIcon, 'Video view'],
              ['grid', GridIcon, 'Grid view'],
              ['list', ListIcon, 'List view'],
            ] as const
          ).map(([key, Icon, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setView(key)}
              aria-label={label}
              aria-pressed={view === key}
              title={label}
              className={`rounded-md p-1.5 transition ${
                view === key ? 'bg-accent-soft text-accent' : 'text-muted hover:text-ink'
              }`}
            >
              <Icon className="h-5 w-5" />
            </button>
          ))}
        </div>
      </div>

      {/* Organise: category mode and filter, difficulty sort and filter, date sort and filter.
          Scrolls sideways on narrow screens; the dropdowns float above, so nothing is clipped. */}
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <CategoryControl
          categories={usedCategories}
          allCategories={categories}
          grouped={grouped}
          onGroupedChange={(on) => setGrouping(on ? 'on' : 'off')}
          selected={categoryFilter}
          onSelectedChange={setCategoryFilter}
        />
        <DifficultyControl
          sort={sort}
          onSortChange={setSort}
          levels={difficultyFilter}
          onLevelsChange={setDifficultyFilter}
        />
        <DateControl
          sort={sort}
          onSortChange={setSort}
          years={years}
          months={months}
          selectedYears={yearFilter}
          onYearsChange={setYearFilter}
          selectedMonths={monthFilter}
          onMonthsChange={setMonthFilter}
        />
      </div>

      {loading ? (
        <p className="text-sm text-muted">Loading lessons…</p>
      ) : entries.length === 0 ? (
        <div className="rounded-xl border border-dashed border-hairline px-6 py-16 text-center">
          <p className="font-medium text-ink">No lessons yet</p>
          <p className="mt-1 text-sm text-muted">
            Create a lesson with “New lesson”, then add this week’s videos to it.
          </p>
        </div>
      ) : visible.length === 0 ? (
        <p className="text-sm text-muted">
          No lessons match{trimmed ? ` “${trimmed}”` : ''}
          {filtering ? ' these filters' : ''}.
        </p>
      ) : (
        groups.map((group) =>
          group.name === null ? (
            <div key="all">{renderEntries(group.entries)}</div>
          ) : (
            <CategorySection key={group.name} name={group.name} count={group.entries.length}>
              {renderEntries(group.entries)}
            </CategorySection>
          ),
        )
      )}
    </div>
  )
}
