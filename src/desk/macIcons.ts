/**
 * Ikon bar menu macOS (cuaca, baterai mengisi, wifi, control center, logo Apple).
 * Semua dibuat dari path SVG supaya bisa dipakai di dua tempat yang persis sama:
 * <svg> di layar MacBook yang di-zoom, dan Path2D di tekstur layar saat dilihat dari jauh.
 */
export type IconPart = { d: string; fill?: string; opacity?: number; stroke?: string; sw?: number; rule?: 'evenodd' | 'nonzero' }
export type MacIcon = { w: number; h: number; parts: IconPart[] }

const f = (n: number) => +n.toFixed(2)

function rr(x: number, y: number, w: number, h: number, r: number) {
  return `M${f(x + r)} ${f(y)}H${f(x + w - r)}A${r} ${r} 0 0 1 ${f(x + w)} ${f(y + r)}V${f(y + h - r)}A${r} ${r} 0 0 1 ${f(x + w - r)} ${f(y + h)}H${f(x + r)}A${r} ${r} 0 0 1 ${f(x)} ${f(y + h - r)}V${f(y + r)}A${r} ${r} 0 0 1 ${f(x + r)} ${f(y)}Z`
}
/** persegi panjang dengan sudut membulat hanya di kiri (L) atau kanan (R) */
function half(x: number, y: number, w: number, h: number, r: number, side: 'L' | 'R') {
  return side === 'L'
    ? `M${f(x + r)} ${f(y)}H${f(x + w)}V${f(y + h)}H${f(x + r)}A${r} ${r} 0 0 1 ${f(x)} ${f(y + h - r)}V${f(y + r)}A${r} ${r} 0 0 1 ${f(x + r)} ${f(y)}Z`
    : `M${f(x)} ${f(y)}H${f(x + w - r)}A${r} ${r} 0 0 1 ${f(x + w)} ${f(y + r)}V${f(y + h - r)}A${r} ${r} 0 0 1 ${f(x + w - r)} ${f(y + h)}H${f(x)}Z`
}
/** sektor cincin (kipas wifi) berpusat di (cx, cy), sudut dalam radian dari atas */
function fan(cx: number, cy: number, r0: number, r1: number, half: number) {
  const p = (r: number, a: number) => `${f(cx + r * Math.sin(a))} ${f(cy - r * Math.cos(a))}`
  if (r0 <= 0) return `M${cx} ${cy}L${p(r1, -half)}A${r1} ${r1} 0 0 1 ${p(r1, half)}Z`
  return `M${p(r0, -half)}L${p(r1, -half)}A${r1} ${r1} 0 0 1 ${p(r1, half)}L${p(r0, half)}A${r0} ${r0} 0 0 0 ${p(r0, -half)}Z`
}

const W = '#FFFFFF'
/** warna celah di sekitar petir baterai (sewarna wallpaper bar menu) */
export const MENUBAR_GAP = '#6E5D50'

export const MAC_ICONS: Record<'apple' | 'cloud' | 'battery' | 'wifi' | 'control', MacIcon> = {
  apple: {
    w: 14,
    h: 17,
    parts: [
      {
        d: 'M11.6 9.05c-.02-2.05 1.68-3.04 1.76-3.09-.96-1.4-2.45-1.6-2.98-1.62-1.27-.13-2.48.75-3.12.75-.65 0-1.64-.73-2.7-.71-1.39.02-2.67.81-3.38 2.05-1.45 2.5-.37 6.2 1.04 8.23.69.99 1.5 2.1 2.57 2.06 1.03-.04 1.42-.67 2.67-.67 1.24 0 1.6.67 2.69.65 1.11-.02 1.81-1.01 2.49-2 .79-1.15 1.11-2.26 1.13-2.32-.03-.01-2.16-.83-2.17-3.33zM9.56 2.95c.57-.69.95-1.64.85-2.6-.82.03-1.82.55-2.4 1.24-.53.61-.99 1.58-.87 2.52.92.07 1.85-.47 2.42-1.16z',
        fill: W,
      },
    ],
  },
  cloud: {
    w: 20,
    h: 14,
    parts: [{ d: 'M5.1 13.4h10.3a3.55 3.55 0 0 0 .55-7.06A5.05 5.05 0 0 0 6.2 4.9a3.25 3.25 0 0 0-4.35 3.06A2.75 2.75 0 0 0 5.1 13.4z', fill: W }],
  },
  battery: {
    w: 29,
    h: 14,
    parts: [
      // sisa daya: abu-abu tembus; terisi: putih (sekitar seperempat)
      { d: half(7.2, 1.5, 17.8, 11, 4.2, 'R'), fill: W, opacity: 0.42 },
      { d: half(0.5, 1.5, 6.7, 11, 4.2, 'L'), fill: W },
      { d: rr(26, 5, 2.2, 4, 1), fill: W, opacity: 0.42 },
      // petir mengisi daya, dengan celah tipis di sekelilingnya
      { d: 'M15.4 0.2L8.9 8.2H12.6L11.1 13.9L17.7 5.6H13.9Z', fill: W, stroke: MENUBAR_GAP, sw: 1.3 },
    ],
  },
  wifi: {
    w: 18,
    h: 14,
    parts: [
      { d: fan(9, 13.2, 9.4, 12.4, 0.78), fill: W, opacity: 0.42 },
      { d: fan(9, 13.2, 5.2, 8.1, 0.78), fill: W },
      { d: fan(9, 13.2, 0, 3.9, 0.78), fill: W },
    ],
  },
  control: {
    w: 19,
    h: 17,
    parts: [
      // atas: kapsul bergaris dengan tombol kecil di kiri
      { d: `${rr(0.9, 0.9, 17.2, 6.8, 3.4)}${rr(2.4, 2.4, 6, 3.8, 1.9)}`, fill: 'none', stroke: W, sw: 1.4 },
      // bawah: kapsul penuh dengan tombol berlubang di kanan
      { d: `${rr(0.2, 9.3, 18.6, 7.5, 3.75)}${rr(10.6, 11.1, 6.4, 3.9, 1.95)}`, fill: W, rule: 'evenodd' },
    ],
  },
}

/** Gambar ikon ke canvas 2D di (x, y) dengan tinggi h px. */
export function drawMacIcon(g: CanvasRenderingContext2D, icon: MacIcon, x: number, y: number, h: number) {
  const s = h / icon.h
  g.save()
  g.translate(x, y)
  g.scale(s, s)
  for (const p of icon.parts) {
    const path = new Path2D(p.d)
    g.globalAlpha = p.opacity ?? 1
    if (p.stroke) {
      g.strokeStyle = p.stroke
      g.lineWidth = p.sw ?? 1
      g.lineJoin = 'round'
      if (p.fill && p.fill !== 'none') {
        // celah: garis dulu, lalu isi di atasnya (separuh garis yang terlihat jadi celah)
        g.lineWidth = (p.sw ?? 1) * 2
        g.stroke(path)
      } else g.stroke(path)
    }
    if (p.fill && p.fill !== 'none') {
      g.fillStyle = p.fill
      g.fill(path, p.rule ?? 'nonzero')
    }
  }
  g.restore()
}
