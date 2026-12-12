import { GlobalWorkerOptions, getDocument } from 'pdfjs-dist'
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'

GlobalWorkerOptions.workerSrc = workerUrl

const THUMB_WIDTH = 480

/** Renders a PDF's first page to a JPEG and counts its pages. Loaded on demand (pdf.js is large). */
export async function renderPdfThumbnail(file: Blob) {
  const pdf = await getDocument({ data: await file.arrayBuffer() }).promise
  try {
    const page = await pdf.getPage(1)
    const viewport = page.getViewport({ scale: THUMB_WIDTH / page.getViewport({ scale: 1 }).width })
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(viewport.width)
    canvas.height = Math.round(viewport.height)
    const context = canvas.getContext('2d')!
    // Pages with no background are transparent, which JPEG would turn black.
    context.fillStyle = '#ffffff'
    context.fillRect(0, 0, canvas.width, canvas.height)
    await page.render({ canvas, canvasContext: context, viewport }).promise
    const thumbnail = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/jpeg', 0.8),
    )
    return { thumbnail, pageCount: pdf.numPages }
  } finally {
    await pdf.destroy()
  }
}
