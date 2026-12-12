import { useSyncExternalStore } from 'react'
import type { UploadTask } from 'firebase/storage'

// Upload tasks live outside React so they survive navigating between pages.
const tasks = new Map<string, UploadTask>()
const progress = new Map<string, number>()
const listeners = new Set<() => void>()

function emit() {
  listeners.forEach((listener) => listener())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function trackUpload(videoId: string, task: UploadTask) {
  tasks.set(videoId, task)
  progress.set(videoId, 0)
  task.on('state_changed', (snap) => {
    progress.set(videoId, snap.totalBytes ? snap.bytesTransferred / snap.totalBytes : 0)
    emit()
  })
  emit()
}

export function finishUpload(videoId: string) {
  tasks.delete(videoId)
  progress.delete(videoId)
  emit()
}

export function cancelUpload(videoId: string) {
  tasks.get(videoId)?.cancel()
}

/** 0–1 while this browser is uploading the video, undefined otherwise. */
export function useUploadProgress(videoId: string) {
  return useSyncExternalStore(subscribe, () => progress.get(videoId))
}

window.addEventListener('beforeunload', (event) => {
  if (tasks.size > 0) event.preventDefault()
})
