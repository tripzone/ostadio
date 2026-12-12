import { useRef, useState, type PointerEvent } from 'react'
import {
  addBarre,
  cycleStringMarker,
  diagramSize,
  fretY,
  geometry as g,
  STRINGS,
  stringX,
  toggleNote,
} from '../lib/fretboard'
import type { Diagram } from '../types'

interface Cell {
  string: number
  /** null for the marker row above the nut. */
  fret: number | null
}

/**
 * A chord-chart style fretboard: strings run down, low E on the left. With `onChange` it's
 * editable: tap a fret for a note, drag across strings for a barre, tap above the nut for O/X.
 */
export function Fretboard({
  diagram,
  onChange,
  className = '',
}: {
  diagram: Diagram
  onChange?: (diagram: Diagram) => void
  className?: string
}) {
  const svgRef = useRef<SVGSVGElement>(null)
  const [drag, setDrag] = useState<{ start: Cell; current: Cell } | null>(null)
  const { width, height } = diagramSize(diagram)
  const lastFret = diagram.baseFret + diagram.fretSpan - 1
  const fretLines = Array.from({ length: diagram.fretSpan + 1 }, (_, i) => g.top + i * g.fretGap)

  function cellAt(event: PointerEvent): Cell | null {
    const svg = svgRef.current
    const matrix = svg?.getScreenCTM()
    if (!svg || !matrix) return null
    const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse())
    const index = Math.round((point.x - g.left) / g.stringGap)
    if (index < 0 || index > 5) return null
    const string = 6 - index
    if (point.y < g.top) return { string, fret: null }
    const fret = diagram.baseFret + Math.floor((point.y - g.top) / g.fretGap)
    return { string, fret: Math.min(fret, lastFret) }
  }

  function handlePointerDown(event: PointerEvent<SVGSVGElement>) {
    const cell = cellAt(event)
    if (!cell) return
    event.currentTarget.setPointerCapture(event.pointerId)
    setDrag({ start: cell, current: cell })
  }

  function handlePointerMove(event: PointerEvent) {
    if (!drag) return
    const cell = cellAt(event)
    if (cell && cell.string !== drag.current.string) setDrag({ ...drag, current: cell })
  }

  function handlePointerUp() {
    if (!drag || !onChange) return
    const { start, current } = drag
    setDrag(null)
    if (start.fret === null) {
      if (current.string === start.string) onChange(cycleStringMarker(diagram, start.string))
    } else if (current.string === start.string) {
      onChange(toggleNote(diagram, start.string, start.fret))
    } else {
      onChange(addBarre(diagram, start.fret, start.string, current.string))
    }
  }

  // A drag across strings previews the barre it will make.
  const preview =
    drag && drag.start.fret !== null && drag.current.string !== drag.start.string
      ? { fret: drag.start.fret, fromString: drag.start.string, toString: drag.current.string }
      : null

  const editable = Boolean(onChange)

  return (
    <svg
      ref={svgRef}
      viewBox={`0 0 ${width} ${height}`}
      className={`text-ink ${editable ? 'cursor-pointer touch-none select-none' : ''} ${className}`}
      role="img"
      aria-label={diagram.name || 'Fretboard'}
      {...(editable && {
        onPointerDown: handlePointerDown,
        onPointerMove: handlePointerMove,
        onPointerUp: handlePointerUp,
        onPointerCancel: () => setDrag(null),
      })}
    >
      {/* Larger hit area so taps between lines still land. */}
      {editable && <rect width={width} height={height} fill="transparent" />}

      {diagram.baseFret > 1 && (
        <text
          x={g.left - 9}
          y={g.top + g.fretGap / 2}
          dominantBaseline="central"
          textAnchor="end"
          fontSize="8"
          fill="currentColor"
          opacity="0.7"
        >
          {diagram.baseFret}fr
        </text>
      )}

      {fretLines.map((y, i) => (
        <line
          key={y}
          x1={stringX(6)}
          x2={stringX(1)}
          y1={y}
          y2={y}
          stroke="currentColor"
          strokeOpacity={i === 0 && diagram.baseFret === 1 ? 1 : 0.35}
          strokeWidth={i === 0 && diagram.baseFret === 1 ? 3.5 : 1}
          strokeLinecap="round"
        />
      ))}
      {STRINGS.map((string) => (
        <line
          key={string}
          x1={stringX(string)}
          x2={stringX(string)}
          y1={g.top}
          y2={fretLines[fretLines.length - 1]}
          stroke="currentColor"
          strokeOpacity="0.55"
          // Thicker bass strings read as a guitar at a glance.
          strokeWidth={0.6 + (string - 1) * 0.15}
        />
      ))}

      {STRINGS.map((string) => {
        const x = stringX(string)
        const y = g.top - 9
        if (diagram.muted.includes(string)) {
          return (
            <path
              key={string}
              d={`M${x - 3.5} ${y - 3.5}L${x + 3.5} ${y + 3.5}M${x + 3.5} ${y - 3.5}L${x - 3.5} ${y + 3.5}`}
              stroke="currentColor"
              strokeWidth="1.4"
              strokeLinecap="round"
            />
          )
        }
        if (diagram.open?.includes(string)) {
          return (
            <circle
              key={string}
              cx={x}
              cy={y}
              r="3.8"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.3"
            />
          )
        }
        return null
      })}

      {[...(diagram.barres ?? []), ...(preview ? [preview] : [])].map((barre, i) => {
        if (barre.fret < diagram.baseFret || barre.fret > lastFret) return null
        const low = Math.max(barre.fromString, barre.toString)
        const high = Math.min(barre.fromString, barre.toString)
        return (
          <rect
            key={`b-${i}`}
            x={stringX(low) - 6.5}
            y={fretY(diagram, barre.fret) - 6.5}
            width={stringX(high) - stringX(low) + 13}
            height="13"
            rx="6.5"
            className={barre === preview ? 'fill-accent opacity-60' : 'fill-current'}
          />
        )
      })}

      {diagram.dots.map((dot) =>
        dot.fret < diagram.baseFret || dot.fret > lastFret ? null : (
          <circle
            key={`${dot.string}-${dot.fret}`}
            cx={stringX(dot.string)}
            cy={fretY(diagram, dot.fret)}
            r="6.5"
            fill="currentColor"
          />
        ),
      )}
    </svg>
  )
}
