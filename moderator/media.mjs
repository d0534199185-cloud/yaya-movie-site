// Pulls a few frames and a short audio sample out of a video with ffmpeg,
// without downloading the whole file (ffmpeg seeks with HTTP range requests).
import { execFile } from 'node:child_process'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'

const run = promisify(execFile)
const NET = ['-rw_timeout', '20000000', '-reconnect', '1', '-reconnect_streamed', '1']

export async function probeDuration(url) {
  const { stdout } = await run(
    'ffprobe',
    ['-v', 'error', '-rw_timeout', '20000000', '-show_entries', 'format=duration', '-of', 'csv=p=0', url],
    { timeout: 60000 },
  )
  const d = parseFloat(stdout.trim())
  return Number.isFinite(d) && d > 0 ? d : null
}

/** JPEG frame at `t` seconds, scaled to fit `width` (keeps the aspect ratio). */
export async function frameAt(url, t, width = 512) {
  const dir = await mkdtemp(join(tmpdir(), 'yaya-'))
  const out = join(dir, 'f.jpg')
  try {
    await run(
      'ffmpeg',
      ['-v', 'error', ...NET, '-ss', String(Math.max(0, t)), '-i', url, '-frames:v', '1', '-vf', `scale=${width}:-2`, '-q:v', '5', '-y', out],
      { timeout: 90000 },
    )
    return await readFile(out)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
}

/** A cover cropped to the app's poster sizes (2:3, or 9:16 for shorts). */
export async function coverAt(url, t, tall) {
  const [w, h] = tall ? [360, 640] : [400, 600]
  const dir = await mkdtemp(join(tmpdir(), 'yaya-'))
  const out = join(dir, 'c.jpg')
  try {
    await run(
      'ffmpeg',
      [
        '-v', 'error', ...NET, '-ss', String(Math.max(0, t)), '-i', url, '-frames:v', '1',
        '-vf', `scale=${w}:${h}:force_original_aspect_ratio=increase,crop=${w}:${h}`,
        '-q:v', '6', '-y', out,
      ],
      { timeout: 90000 },
    )
    const buf = await readFile(out)
    return `data:image/jpeg;base64,${buf.toString('base64')}`
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
}

/** Mono low-bitrate MP3 sample (speech is what matters for stand-up). */
export async function audioSample(url, start, seconds) {
  const dir = await mkdtemp(join(tmpdir(), 'yaya-'))
  const out = join(dir, 'a.mp3')
  try {
    await run(
      'ffmpeg',
      ['-v', 'error', ...NET, '-ss', String(Math.max(0, start)), '-i', url, '-t', String(seconds), '-vn', '-ac', '1', '-ar', '16000', '-b:a', '32k', '-y', out],
      { timeout: 120000 },
    )
    return await readFile(out)
  } catch {
    return null // silent video or no audio track
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
}

/** Frames spread over the video plus an audio sample from its first part. */
export async function sampleVideo(url, { frames = 6 } = {}) {
  const duration = await probeDuration(url)
  const len = duration || 60
  const times = Array.from({ length: frames }, (_, i) => (len * (i + 0.5)) / frames)
  const images = []
  for (const t of times) {
    try {
      images.push(await frameAt(url, t))
    } catch {
      // keep going; some seeks fail on odd files
    }
  }
  const audioStart = Math.min(len * 0.15, 60)
  const audio = await audioSample(url, audioStart, Math.min(120, Math.max(20, len - audioStart)))
  return { duration, images, audio, coverTime: Math.min(len * 0.3, 20) }
}

export async function fetchBuffer(url) {
  const res = await fetch(url, { redirect: 'follow' })
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url.slice(0, 60)}`)
  return Buffer.from(await res.arrayBuffer())
}

export function dataUrlToBuffer(dataUrl) {
  const m = /^data:image\/[a-z]+;base64,(.+)$/i.exec(dataUrl || '')
  return m ? Buffer.from(m[1], 'base64') : null
}
