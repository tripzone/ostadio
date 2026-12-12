import type { Category } from '../types'

/** Mid-tone hues that read on both the light and dark surfaces. */
const PALETTE = [
  '#f59e0b',
  '#38bdf8',
  '#a78bfa',
  '#34d399',
  '#f472b6',
  '#fb7185',
  '#60a5fa',
  '#facc15',
]

/** A category's colour follows its position in the list, so it stays stable as lessons change. */
export function categoryColor(name: string, categories: Category[]) {
  const index = categories.findIndex((c) => c.name === name)
  if (index >= 0) return PALETTE[index % PALETTE.length]
  // A category no longer in the list still gets a consistent colour from its name.
  let hash = 0
  for (const char of name) hash = (hash * 31 + char.charCodeAt(0)) | 0
  return PALETTE[Math.abs(hash) % PALETTE.length]
}

/**
 * A short letter for a category, unique among the list: its first letter, or if an earlier
 * category already has it, the first letter of a later word ("Scales & Harmony" → H after
 * "Song"), then any other letter of the name.
 */
export function categoryInitial(name: string, categories: Category[]) {
  const taken = new Set<string>()
  for (const category of categories) {
    const letter = pickLetter(category.name, taken)
    if (category.name === name) return letter
    taken.add(letter)
  }
  return pickLetter(name, taken)
}

function pickLetter(name: string, taken: Set<string>) {
  const words = name.split(/[^A-Za-z0-9]+/).filter(Boolean)
  const candidates = [
    ...words.map((word) => word[0]),
    ...name.replace(/[^A-Za-z0-9]/g, '').split(''),
  ].map((c) => c.toUpperCase())
  return candidates.find((c) => !taken.has(c)) ?? candidates[0] ?? '?'
}
