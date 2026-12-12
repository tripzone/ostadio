const THUMB_WIDTH = 480

/**
 * Scales an image down to a JPEG preview. Throws when the browser can't decode the format
 * (e.g. HEIC outside Safari), which the uploader reports instead of storing an unviewable file.
 */
export async function renderImageThumbnail(file: Blob) {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
  try {
    const scale = Math.min(1, THUMB_WIDTH / bitmap.width)
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(bitmap.width * scale)
    canvas.height = Math.round(bitmap.height * scale)
    const context = canvas.getContext('2d')!
    // Transparent PNGs would turn black as JPEG.
    context.fillStyle = '#ffffff'
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    return new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.8))
  } finally {
    bitmap.close()
  }
}
