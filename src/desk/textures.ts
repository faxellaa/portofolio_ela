import * as THREE from 'three'

/** Tekstur dari kanvas 2D. `draw` bisa dipanggil ulang lewat `redraw`. */
export function canvasTexture(w: number, h: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const g = canvas.getContext('2d')!
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8
  const redraw = () => {
    // reset gaya (textAlign, font, dll.) supaya gambar ulang selalu sama dengan gambar pertama
    g.reset?.()
    g.save()
    g.clearRect(0, 0, w, h)
    draw(g, w, h)
    g.restore()
    tex.needsUpdate = true
  }
  redraw()
  // gambar ulang setelah font web selesai dimuat
  document.fonts?.ready.then(redraw)
  return { tex, redraw }
}

const cache = new Map<string, HTMLImageElement>()
/** Muat gambar sekali, lalu panggil `onReady` supaya tekstur digambar ulang. */
export function img(src: string, onReady: () => void) {
  let el = cache.get(src)
  if (!el) {
    el = new Image()
    el.src = src
    cache.set(src, el)
  }
  if (el.complete && el.naturalWidth) return el
  el.addEventListener('load', onReady, { once: true })
  return null
}

export function roundRect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath()
  g.roundRect(x, y, w, h, r)
}

/** Gambar `image` memenuhi kotak (seperti object-fit: cover). */
export function cover(g: CanvasRenderingContext2D, image: HTMLImageElement, x: number, y: number, w: number, h: number, posY = 0.5) {
  const s = Math.max(w / image.naturalWidth, h / image.naturalHeight)
  const sw = w / s
  const sh = h / s
  const sx = (image.naturalWidth - sw) / 2
  const sy = (image.naturalHeight - sh) * posY
  g.drawImage(image, sx, sy, sw, sh, x, y, w, h)
}

export function wrapText(g: CanvasRenderingContext2D, text: string, x: number, y: number, maxW: number, lineH: number) {
  const words = text.split(' ')
  let line = ''
  for (const word of words) {
    const test = line ? line + ' ' + word : word
    if (g.measureText(test).width > maxW && line) {
      g.fillText(line, x, y)
      line = word
      y += lineH
    } else line = test
  }
  if (line) g.fillText(line, x, y)
  return y + lineH
}
