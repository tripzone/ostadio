import type { Diagram, DiagramSet } from '../types'

/** Standard tuning, low to high. */
export const STANDARD_TUNING = ['E', 'A', 'D', 'G', 'B', 'E']
export const STRINGS = [6, 5, 4, 3, 2, 1]
export const MAX_BASE_FRET = 20
export const MIN_FRET_SPAN = 2
export const MAX_FRET_SPAN = 15

/** Diagram geometry in SVG units: strings run top to bottom, low E on the left. */
export const geometry = {
  stringGap: 16,
  fretGap: 20,
  left: 24,
  right: 8,
  top: 20,
  bottom: 6,
}

export function diagramSize(diagram: Pick<Diagram, 'fretSpan'>) {
  const g = geometry
  return {
    width: g.left + 5 * g.stringGap + g.right,
    height: g.top + diagram.fretSpan * g.fretGap + g.bottom,
  }
}

export const stringX = (string: number) => geometry.left + (6 - string) * geometry.stringGap
export const fretY = (diagram: Diagram, fret: number) =>
  geometry.top + (fret - diagram.baseFret + 0.5) * geometry.fretGap

export function newDiagram(template?: Diagram): Diagram {
  return {
    id: crypto.randomUUID(),
    name: '',
    baseFret: template?.baseFret ?? 1,
    fretSpan: template?.fretSpan ?? 4,
    dots: [],
    muted: [],
    open: [],
    barres: [],
  }
}

const without = (list: number[] | undefined, string: number) =>
  (list ?? []).filter((s) => s !== string)

const covers = (barre: NonNullable<Diagram['barres']>[number], string: number) =>
  string <= Math.max(barre.fromString, barre.toString) &&
  string >= Math.min(barre.fromString, barre.toString)

/**
 * Once a fret's notes reach across every string, or a note lands next to the barre on its fret,
 * the run of adjacent notes becomes one barre.
 */
function mergeIntoBarre(diagram: Diagram, string: number, fret: number): Diagram {
  const taken = new Set(diagram.dots.filter((d) => d.fret === fret).map((d) => d.string))
  const barre = (diagram.barres ?? []).find((b) => b.fret === fret)
  if (barre) {
    for (let s = barre.toString; s <= barre.fromString; s++) taken.add(s)
  }
  let low = string
  let high = string
  while (taken.has(low + 1)) low++
  while (taken.has(high - 1)) high--
  const fullRow = low === 6 && high === 1
  // The run reaches the barre only when the new note sits right next to it.
  const extendsBarre =
    barre !== undefined &&
    low >= barre.fromString &&
    high <= barre.toString &&
    (low > barre.fromString || high < barre.toString)
  if (!fullRow && !extendsBarre) return diagram
  return addBarre(diagram, fret, low, high)
}

/** Tap on a fret: removes the barre or dot there, or places a dot. */
export function toggleNote(diagram: Diagram, string: number, fret: number): Diagram {
  const barres = diagram.barres ?? []
  const hitBarre = barres.find((b) => b.fret === fret && covers(b, string))
  if (hitBarre) return { ...diagram, barres: barres.filter((b) => b !== hitBarre) }
  const hasDot = diagram.dots.some((d) => d.string === string && d.fret === fret)
  if (hasDot) {
    return {
      ...diagram,
      dots: diagram.dots.filter((d) => !(d.string === string && d.fret === fret)),
    }
  }
  return mergeIntoBarre(
    {
      ...diagram,
      dots: [...diagram.dots, { string, fret }],
      muted: without(diagram.muted, string),
      open: without(diagram.open, string),
    },
    string,
    fret,
  )
}

/** Drag across strings on one fret: one barre per fret, replacing the dots it covers. */
export function addBarre(diagram: Diagram, fret: number, a: number, b: number): Diagram {
  const barre = { fret, fromString: Math.max(a, b), toString: Math.min(a, b) }
  return {
    ...diagram,
    barres: [...(diagram.barres ?? []).filter((x) => x.fret !== fret), barre],
    dots: diagram.dots.filter((d) => !(d.fret === fret && covers(barre, d.string))),
    muted: diagram.muted.filter((s) => !covers(barre, s)),
  }
}

/** Tap above the nut: nothing → open (O) → muted (X) → nothing. */
export function cycleStringMarker(diagram: Diagram, string: number): Diagram {
  const open = diagram.open ?? []
  if (open.includes(string)) {
    return {
      ...diagram,
      open: without(open, string),
      muted: [...diagram.muted, string],
      dots: diagram.dots.filter((d) => d.string !== string),
    }
  }
  if (diagram.muted.includes(string)) return { ...diagram, muted: without(diagram.muted, string) }
  return { ...diagram, open: [...open, string] }
}

/** Drops notes left outside the visible frets after the start fret or height changed. */
export function pruneDiagram(diagram: Diagram): Diagram {
  const visible = (fret: number) =>
    fret >= diagram.baseFret && fret < diagram.baseFret + diagram.fretSpan
  return {
    ...diagram,
    dots: diagram.dots.filter((d) => visible(d.fret)),
    barres: (diagram.barres ?? []).filter((b) => visible(b.fret)),
  }
}

export function newDiagramSet(): DiagramSet {
  return {
    id: crypto.randomUUID(),
    name: '',
    kind: 'chord',
    tuning: STANDARD_TUNING,
    items: [newDiagram()],
    description: '',
  }
}
