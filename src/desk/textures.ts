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

/**
 * Tekstur warna rata + alpha dihitung langsung (tanpa kanvas 2D).
 * Safari menambahkan noise anti-pelacakan ke isi kanvas; di piksel yang hampir transparan
 * (asap, pendar) noise itu jadi bintik warna-warni. Tekstur ini kebal karena tidak lewat kanvas.
 * `alpha(x, y)` memakai koordinat gaya kanvas (y = 0 di atas), nilai 0..1.
 */
export function alphaTexture(w: number, h: number, rgb: [number, number, number], alpha: (x: number, y: number) => number) {
  const data = new Uint8Array(w * h * 4)
  for (let y = 0; y < h; y++) {
    const row = (h - 1 - y) * w * 4
    for (let x = 0; x < w; x++) {
      const i = row + x * 4
      data[i] = rgb[0]
      data[i + 1] = rgb[1]
      data[i + 2] = rgb[2]
      data[i + 3] = Math.round(Math.max(0, Math.min(1, alpha(x + 0.5, y + 0.5))) * 255)
    }
  }
  return finishData(data, w, h)
}
/** Sama seperti alphaTexture, tapi dari array alpha (0..1, baris atas dulu) yang sudah dihitung. */
export function alphaTextureFrom(w: number, h: number, rgb: [number, number, number], a: Float32Array) {
  return alphaTexture(w, h, rgb, (x, y) => a[Math.floor(y) * w + Math.floor(x)])
}
function finishData(data: Uint8Array, w: number, h: number) {
  const tex = new THREE.DataTexture(data, w, h, THREE.RGBAFormat)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.magFilter = THREE.LinearFilter
  tex.minFilter = THREE.LinearMipmapLinearFilter
  tex.generateMipmaps = true
  tex.anisotropy = 8
  tex.needsUpdate = true
  return tex
}
/** Interpolasi linear di antara titik henti [posisi 0..1, nilai], seperti color stop gradien. */
export function stops(t: number, s: [number, number][]) {
  if (t <= s[0][0]) return s[0][1]
  for (let i = 1; i < s.length; i++) {
    if (t <= s[i][0]) {
      const [p0, v0] = s[i - 1]
      const [p1, v1] = s[i]
      return v0 + ((t - p0) / (p1 - p0)) * (v1 - v0)
    }
  }
  return s[s.length - 1][1]
}
