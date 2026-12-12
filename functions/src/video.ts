import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import ffmpegStatic from 'ffmpeg-static'
import { logger } from 'firebase-functions'

export const run = promisify(execFile)
export const ffmpeg = ffmpegStatic as unknown as string

/** Shorter side capped at 720px, so portrait phone videos aren't shrunk to a sliver. */
const SCALE = "scale='if(gt(iw,ih),-2,min(720,iw))':'if(gt(iw,ih),min(720,ih),-2)'"
/** HDR (HLG/PQ, the iPhone default) -> SDR, otherwise colors look washed out in H.264. */
const TONEMAP =
  'zscale=t=linear:npl=100,format=gbrpf32le,zscale=p=bt709,tonemap=tonemap=hable:desat=0,zscale=t=bt709:m=bt709:r=tv'

/** Constant quality for every conversion; lower is better quality and bigger files. */
const CRF = '21'
/**
 * Above this the file is worth shrinking even when it already plays everywhere. A 720p
 * phone recording at a typical bitrate stays under it; very high-bitrate exports don't.
 */
const PASSTHROUGH_MAX_KBPS = 4000

export async function transcode(input: string, output: string) {
  const source = await probe(input)
  if (canPassThrough(source)) {
    // Already small and browser-ready: re-encoding would only lose quality, so just move the
    // index to the front for streaming. Rotation metadata is kept and browsers honor it.
    logger.info('Passing video through without re-encoding', source)
    await run(ffmpeg, [
      '-hide_banner',
      '-loglevel',
      'error',
      '-y',
      '-i',
      input,
      '-map',
      '0:v:0',
      '-map',
      '0:a:0?',
      '-c',
      'copy',
      '-movflags',
      '+faststart',
      output,
    ])
    return
  }

  const plain = `${SCALE},format=yuv420p`
  const filters = source.hdr ? [`${SCALE},${TONEMAP},format=yuv420p`, plain] : [plain]
  for (const [i, vf] of filters.entries()) {
    try {
      await run(ffmpeg, [
        '-hide_banner',
        '-loglevel',
        'error',
        '-y',
        '-i',
        input,
        '-map',
        '0:v:0',
        '-map',
        '0:a:0?',
        '-vf',
        vf,
        '-c:v',
        'libx264',
        '-preset',
        'veryfast',
        '-crf',
        CRF,
        '-pix_fmt',
        'yuv420p',
        '-c:a',
        'aac',
        '-b:a',
        '160k',
        '-ac',
        '2',
        '-movflags',
        '+faststart',
        output,
      ])
      return
    } catch (err) {
      if (i === filters.length - 1) throw err
      logger.warn('HDR tone mapping failed; retrying without it', { err })
    }
  }
}

interface SourceInfo {
  videoCodec: string | null
  pixelFormat: string | null
  /** Shorter side in pixels; unaffected by rotation. */
  shortSide: number | null
  bitrateKbps: number | null
  /** Null when there's no audio track. */
  audioCodec: string | null
  hdr: boolean
}

/** `ffmpeg -i` with no output exits non-zero but prints the stream info we need on stderr. */
export async function probe(input: string): Promise<SourceInfo> {
  let info = ''
  try {
    await run(ffmpeg, ['-hide_banner', '-i', input])
  } catch (err) {
    info = String((err as { stderr?: string }).stderr)
  }
  const video = info.split('\n').find((line) => /Stream #.*: Video:/.test(line)) ?? ''
  const audio = info.split('\n').find((line) => /Stream #.*: Audio:/.test(line)) ?? ''
  const size = video.match(/, (\d{2,5})x(\d{2,5})/)
  const bitrate = info.match(/Duration:.*bitrate: (\d+) kb\/s/)
  return {
    videoCodec: video.match(/Video: (\w+)/)?.[1] ?? null,
    pixelFormat: video.match(/, (yuv\w+|nv\d+|p0\w+)/)?.[1] ?? null,
    shortSide: size ? Math.min(Number(size[1]), Number(size[2])) : null,
    bitrateKbps: bitrate ? Number(bitrate[1]) : null,
    audioCodec: audio.match(/Audio: (\w+)/)?.[1] ?? null,
    hdr: /arib-std-b67|smpte2084/.test(video),
  }
}

/** H.264 8-bit SDR at 720p or less, AAC (or silent), and not oversized: plays everywhere as is. */
export function canPassThrough(source: SourceInfo) {
  return (
    source.videoCodec === 'h264' &&
    source.pixelFormat === 'yuv420p' &&
    !source.hdr &&
    source.shortSide != null &&
    source.shortSide <= 720 &&
    source.bitrateKbps != null &&
    source.bitrateKbps <= PASSTHROUGH_MAX_KBPS &&
    (source.audioCodec === null || source.audioCodec === 'aac')
  )
}
