import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { subscribeToCategories } from '../firebase/categories'
import { subscribeToLessons, subscribeToVideos } from '../firebase/lessons'
import type { Category, Lesson, Video } from '../types'

interface Library {
  lessons: Lesson[]
  categories: Category[]
  /** Each lesson's videos, in display order. */
  videosByLesson: Map<string, Video[]>
  loading: boolean
}

const LibraryContext = createContext<Library | null>(null)

export function LibraryProvider({ children }: { children: ReactNode }) {
  const [lessons, setLessons] = useState<Lesson[] | null>(null)
  const [videos, setVideos] = useState<Video[] | null>(null)
  const [categories, setCategories] = useState<Category[]>([])

  useEffect(() => subscribeToLessons(setLessons), [])
  useEffect(() => subscribeToVideos(setVideos), [])
  useEffect(() => subscribeToCategories(setCategories), [])

  const value = useMemo<Library>(() => {
    const videosByLesson = new Map<string, Video[]>()
    for (const video of videos ?? []) {
      const list = videosByLesson.get(video.lessonId) ?? []
      list.push(video)
      videosByLesson.set(video.lessonId, list)
    }
    for (const list of videosByLesson.values()) {
      list.sort(
        (a, b) =>
          a.order - b.order || (a.createdAt?.toMillis() ?? 0) - (b.createdAt?.toMillis() ?? 0),
      )
    }
    return {
      lessons: lessons ?? [],
      categories,
      videosByLesson,
      loading: lessons === null || videos === null,
    }
  }, [lessons, videos, categories])

  return <LibraryContext.Provider value={value}>{children}</LibraryContext.Provider>
}

export function useLibrary() {
  const library = useContext(LibraryContext)
  if (!library) throw new Error('useLibrary must be used inside LibraryProvider')
  return library
}
