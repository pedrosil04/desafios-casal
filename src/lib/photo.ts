/**
 * Turns a frame of the live camera into a small WebP blob.
 *
 * The spec listed `browser-image-compression`, but that library's job is to
 * shrink a File the person picked. Here the pixels are already in memory as a
 * video frame, so a canvas does the resize and the WebP encoding with no extra
 * dependency and no intermediate full-size file.
 */

/** Longest side of the stored photo, in pixels. */
export const MAX_SIDE = 1280

/** Target weight; the spec asks for roughly 150 to 250 KB. */
export const MAX_BYTES = 250 * 1024

const QUALITIES = [0.82, 0.72, 0.62, 0.5]

export type Photo = { blob: Blob; url: string; width: number; height: number }

/** Scales so the longest side is at most MAX_SIDE, never scaling up. */
function fit(width: number, height: number): [number, number] {
  const scale = Math.min(1, MAX_SIDE / Math.max(width, height))
  return [Math.round(width * scale), Math.round(height * scale)]
}

function encode(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('Não deu para processar a foto.'))),
      'image/webp',
      quality,
    )
  })
}

/** Grabs the current frame of `video` as a compressed WebP photo. */
export async function capturePhoto(video: HTMLVideoElement): Promise<Photo> {
  const source = { w: video.videoWidth, h: video.videoHeight }
  if (!source.w || !source.h) throw new Error('A câmera ainda não está pronta.')

  const [width, height] = fit(source.w, source.h)
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height

  const context = canvas.getContext('2d')
  if (!context) throw new Error('Não deu para processar a foto.')
  context.drawImage(video, 0, 0, width, height)

  let blob = await encode(canvas, QUALITIES[0])
  for (const quality of QUALITIES.slice(1)) {
    if (blob.size <= MAX_BYTES) break
    blob = await encode(canvas, quality)
  }

  return { blob, url: URL.createObjectURL(blob), width, height }
}
