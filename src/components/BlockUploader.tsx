import type { PendingNote } from '../hooks/useBlockUploads'

/** Placeholder cards for PDFs and images still uploading; they sit in the grid like blocks. */
export function PendingUploads({ pending }: { pending: PendingNote[] }) {
  return pending.map((upload) => (
    <article
      key={upload.key}
      className="col-span-2 flex flex-col overflow-hidden rounded-xl border border-hairline bg-surface"
    >
      <div className="flex aspect-video w-full flex-col items-center justify-center gap-3 bg-canvas px-6">
        <p className="text-sm text-muted">Uploading… {Math.round(upload.progress * 100)}%</p>
        <div className="h-1.5 w-full max-w-xs overflow-hidden rounded-full bg-hairline">
          <div
            className="h-full bg-accent transition-all"
            style={{ width: `${upload.progress * 100}%` }}
          />
        </div>
      </div>
      <p className="truncate p-4 font-medium text-ink">{upload.name}</p>
    </article>
  ))
}
