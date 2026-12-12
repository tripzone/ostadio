import { Timestamp } from 'firebase/firestore'

/** Seconds between the QuickTime/MP4 epoch (1904-01-01) and the Unix epoch. */
const MP4_EPOCH_OFFSET = 2_082_844_800
/** Anything earlier is a camera that never set its clock (or wrote 0). */
const EARLIEST_PLAUSIBLE = Date.UTC(2000, 0, 1)

export interface VideoMetadata {
  recordedAt: Timestamp | null
  durationSec: number | null
}

/**
 * Reads the recording time and duration from the `moov/mvhd` box of an MP4 or MOV file.
 * Only the box headers and the `moov` box are read, so this is fast even for large files
 * (phones often put `moov` at the end). Falls back to the file's modified time.
 */
export async function readVideoMetadata(file: File): Promise<VideoMetadata> {
  let mvhd: { created: number; durationSec: number } | null = null
  try {
    mvhd = await readMvhd(file)
  } catch {
    // Not an MP4/MOV container, or a truncated file — use the fallback below.
  }
  const created = mvhd && mvhd.created >= EARLIEST_PLAUSIBLE ? mvhd.created : file.lastModified
  return {
    recordedAt: created ? Timestamp.fromMillis(created) : null,
    durationSec: mvhd?.durationSec ?? null,
  }
}

async function readMvhd(file: File) {
  let offset = 0
  while (offset + 8 <= file.size) {
    const header = new DataView(await file.slice(offset, offset + 16).arrayBuffer())
    let size = header.getUint32(0)
    const type = boxType(header, 4)
    let headerSize = 8
    if (size === 1) {
      size = Number(header.getBigUint64(8))
      headerSize = 16
    } else if (size === 0) {
      size = file.size - offset
    }
    if (size < headerSize) return null

    if (type === 'moov') {
      const moov = new DataView(await file.slice(offset + headerSize, offset + size).arrayBuffer())
      return parseMvhd(moov)
    }
    offset += size
  }
  return null
}

function parseMvhd(moov: DataView) {
  let offset = 0
  while (offset + 8 <= moov.byteLength) {
    const size = moov.getUint32(offset)
    if (boxType(moov, offset + 4) === 'mvhd') {
      const body = offset + 8
      const version = moov.getUint8(body)
      if (version === 1) {
        return {
          created: mp4TimeToMillis(Number(moov.getBigUint64(body + 4))),
          durationSec: Number(moov.getBigUint64(body + 24)) / moov.getUint32(body + 20),
        }
      }
      return {
        created: mp4TimeToMillis(moov.getUint32(body + 4)),
        durationSec: moov.getUint32(body + 16) / moov.getUint32(body + 12),
      }
    }
    if (size < 8) return null
    offset += size
  }
  return null
}

function mp4TimeToMillis(seconds: number) {
  return seconds ? (seconds - MP4_EPOCH_OFFSET) * 1000 : 0
}

function boxType(view: DataView, offset: number) {
  return String.fromCharCode(
    view.getUint8(offset),
    view.getUint8(offset + 1),
    view.getUint8(offset + 2),
    view.getUint8(offset + 3),
  )
}
