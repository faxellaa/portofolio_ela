// Bentuk-bentuk dasar untuk perangkat yang realistis (ukuran dalam cm).
import * as THREE from 'three'
import { canvasTexture } from './textures'

export function roundedRectShape(w: number, h: number, r: number) {
  const s = new THREE.Shape()
  const x = -w / 2
  const y = -h / 2
  r = Math.min(r, w / 2, h / 2)
  s.moveTo(x + r, y)
  s.lineTo(x + w - r, y)
  s.quadraticCurveTo(x + w, y, x + w, y + r)
  s.lineTo(x + w, y + h - r)
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h)
  s.lineTo(x + r, y + h)
  s.quadraticCurveTo(x, y + h, x, y + h - r)
  s.lineTo(x, y + r)
  s.quadraticCurveTo(x, y, x + r, y)
  return s
}

const slabCache = new Map<string, THREE.BufferGeometry>()
/**
 * Lempengan bersudut bulat (seperti bodi MacBook / iPad / iPhone).
 * Terbaring: lebar di X, panjang di Z (tengah di 0), tebal dari y = 0 sampai y = t.
 */
export function slab(w: number, d: number, t: number, r: number, bevel = 0.1) {
  const key = [w, d, t, r, bevel].join('|')
  const hit = slabCache.get(key)
  if (hit) return hit
  bevel = Math.min(bevel, t / 2 - 0.001)
  const shape = roundedRectShape(w - bevel * 2, d - bevel * 2, Math.max(0.01, r - bevel))
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: t - bevel * 2,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 4,
    curveSegments: 18,
  })
  g.rotateX(-Math.PI / 2)
  g.translate(0, bevel, 0)
  g.computeVertexNormals()
  slabCache.set(key, g)
  return g
}

/** Bidang datar bersudut bulat dengan UV 0..1 (untuk layar & kaca). */
export function roundedPlane(w: number, h: number, r: number) {
  const g = new THREE.ShapeGeometry(roundedRectShape(w, h, r), 18)
  const p = g.attributes.position as THREE.BufferAttribute
  const uv = new Float32Array(p.count * 2)
  for (let i = 0; i < p.count; i++) {
    uv[i * 2] = p.getX(i) / w + 0.5
    uv[i * 2 + 1] = p.getY(i) / h + 0.5
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
  return g
}

/** Tekstur kertas / karton dengan serat halus. */
export function paperTexture(base: string, fibers: string, w = 512, h = 512, amount = 2600) {
  return canvasTexture(w, h, (g) => {
    g.fillStyle = base
    g.fillRect(0, 0, w, h)
    for (let i = 0; i < amount; i++) {
      g.strokeStyle = fibers
      g.globalAlpha = Math.random() * 0.35
      g.lineWidth = Math.random() * 1.4
      const x = Math.random() * w
      const y = Math.random() * h
      const a = Math.random() * Math.PI
      const l = 2 + Math.random() * 9
      g.beginPath()
      g.moveTo(x, y)
      g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l)
      g.stroke()
    }
    g.globalAlpha = 1
  }).tex
}

/** Pola serat karbon untuk stand HP. */
export function carbonTexture() {
  return canvasTexture(256, 256, (g) => {
    g.fillStyle = '#1d1f22'
    g.fillRect(0, 0, 256, 256)
    const s = 16
    for (let y = 0; y < 256; y += s) {
      for (let x = 0; x < 256; x += s) {
        const odd = ((x + y) / s) % 2 === 0
        const grad = odd ? g.createLinearGradient(x, y, x + s, y) : g.createLinearGradient(x, y, x, y + s)
        grad.addColorStop(0, '#2a2d31')
        grad.addColorStop(0.5, '#3d4146')
        grad.addColorStop(1, '#25272b')
        g.fillStyle = grad
        g.fillRect(x + 1, y + 1, s - 2, s - 2)
      }
    }
  }).tex
}

export const MAT = {
  midnight: { color: '#2B3038', metalness: 0.85, roughness: 0.42 },
  silver: { color: '#C7CBD1', metalness: 0.92, roughness: 0.3 },
  spaceBlack: { color: '#1F2124', metalness: 0.7, roughness: 0.45 },
  glass: { color: '#050507', metalness: 0.1, roughness: 0.12 },
}
