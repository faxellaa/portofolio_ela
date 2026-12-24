// Tata letak meja dalam satuan cm.
// X = kiri ke kanan, Y = ke atas, Z = dari dinding (0) ke tepi depan meja (70).
// Semua benda dihitung dari angka di sini, jadi tampak depan, transisi,
// dan tampak atas selalu cocok satu sama lain.

export type V3 = [number, number, number]

export const DESK = { w: 140, d: 70, thick: 3 }

/** layar web di MacBook/iPhone dirender sekian kali lebih besar lalu diperkecil (lebih tajam) */
export const SCREEN_HD = 2

/** pola wallpaper bata di dinding: ukuran bata (cm) & titik awal ubin (kiri-bawah dinding) */
export const BRICK = { w: 20, h: 8.2, cols: 3, rows: 8, x0: DESK.w / 2 - 300, y0: 60 - 150 }

/** Sudut buka layar MacBook dari bodinya (derajat). */
export const LID_DEG = 104
/** Kemiringan papan stand laptop (derajat). 104 − 90 = 14, jadi layar berdiri tegak lurus. */
export const STAND_TILT = 14

export const OBJ = {
  // stand: pelat bawah, lalu papan miring yang ujung depannya di (y, z) berikut
  stand: { cx: 70, base: { w: 22, d: 19, cz: 35 }, plate: { w: 27, len: 25, frontY: 6.2, frontZ: 45 } },
  // MacBook Air M2 13,6" (Midnight): 30,41 × 21,5 × 1,13 cm, layar 28,9 × 18,8 cm
  mac: { w: 30.41, d: 21.5, h: 1.13, lidH: 21.2, lidT: 0.48, inset: 0.15, scrW: 29.3, scrH: 19.05, scrY: 11.13 },
  // iPad mini (biru) 13,48 × 19,54 × 0,63 cm, rebahan di atas Smart Folio
  ipad: { cx: 47, cz: 50, w: 13.48, d: 19.54, t: 0.63, lift: 0.34, scrW: 12.1, scrH: 18.1 },
  // amplop coklat berisi CV, bukaan menghadap dinding
  cv: { x: [10, 33], y: [0, 0.3], z: [28, 58] },
  // AirPods: case tergeletak (tutup menghadap depan) + dua earbud di sebelahnya
  // depan MacBook, dekat buku catatan
  airpods: { case: [41, 16] as [number, number], x: [32, 45], z: [14, 26] },
  // stand HP putar: alas bulat + lengan lipat + papan serat karbon
  phoneStand: { cx: 102, cz: 31.2, r: 4.6 },
  // iPhone 13: 7,15 × 14,67 × 0,765 cm, layar 6,45 × 13,95 cm
  // iPhone 18 Pro (Glacier): 71,9 × 150 × 8,75 mm, layar 6,3" (2622×1206)
  phone: { cx: 102, w: 7.19, h: 15.0, t: 0.875, bottomY: 5.4, bottomZ: 33.6, tiltDeg: 18, scrW: 6.69, scrH: 14.54 },
  pot: { cx: 114.5, cz: 16.5, r: 3.5, h: 6 },
  lamp: { base: [129, 8] as [number, number], poleTop: 38, head: [119, 35, 19] as V3, cord: 12 },
  // jam LED hitam berkaca, di meja tepat di bawah papan
  clock: { x: [17, 32], y: [0, 6.4], z: [5, 9.4] },
  // kalender meja: kartu miring 12° + kaki belakang, ada spiral & hiasan di atasnya
  calendar: { cx: 123, frontZ: 30, lean: 12, w: 14, pageH: 11.7 },
  board: { x: [6, 45], y: [12.5, 38] },
  // lanyard: digantung di paku dinding, bisa ditarik lalu berayun balik
  lanyard: { hook: [48, 34.6, 0.9] as V3, len: 15, card: { w: 5.4, h: 8.6 } },
  // buku catatan spiral (A5) + alat tulis di sebelahnya
  notebook: { cx: 96, cz: 54, w: 14.8, d: 21, rot: -0.06 },
  // tempat pensil di belakang jam (seperti meja asli), alatnya bisa diambil
  holder: { cx: 92.5, cz: 19.5, r: 3.6, h: 9 },
  eraser: { cx: 112, cz: 62, rot: 0.5 },
  // pensil, pulpen, stabilo rebahan di samping buku: [x, z ujung, putar]
  tools: { pencil: [106, 63, 0.04], pen: [108, 62, -0.03], marker: [110.4, 60, 0.05] } as Record<'pencil' | 'pen' | 'marker', [number, number, number]>,
  // gelas matcha latte hangat (pengganti sticky note)
  matcha: { cx: 118.5, cz: 52, r: 3.2, h: 9.5 },
  // rak buku menempel di dinding kanan (di atas lampu) + lampu LED tempel di bawahnya
  shelf: { x: [89, 123], y: 44, t: 1.8, d: 12 },
  // taplak: menjuntai sepanjang ini dari tepi meja
  cloth: { drop: 26 },
} as const

export const mid = (a: readonly number[]) => (a[0] + a[1]) / 2
export const size = (a: readonly number[]) => a[1] - a[0]

/** Pose kamera: posisi mata dan titik yang dilihat. */
export type Pose = { pos: V3; target: V3 }

/** Kamera saat duduk di depan meja (layar awal). */
export const POSE_FRONT: Pose = { pos: [70, 47, 116], target: [70, 15, 30] }
/** Kamera saat melihat meja dari atas. */
export const POSE_TOP: Pose = { pos: [72, 128, 42], target: [72, 0, 35] }

/** Sudut pandang vertikal kamera (derajat). */
export const FOV = 46
/** Lebar pandang horizontal yang dibutuhkan agar seluruh meja kelihatan. */
export const NEED_HALF_HFOV_DEG = 31

export type ToolKey = 'pencil' | 'pen' | 'marker' | 'eraser'
export const TOOLS: ToolKey[] = ['pencil', 'pen', 'marker', 'eraser']

export type ObjKey =
  | 'laptop'
  | 'ipad'
  | 'cv'
  | 'phone'
  | 'board'
  | 'calendar'
  | 'airpods'
  | 'lamp'
  | 'clock'
  | 'cactus'
  | 'idcard'
  | 'notebook'
  | 'matcha'
  | ToolKey

export const isTool = (k: ObjKey | null): k is ToolKey => !!k && (TOOLS as string[]).includes(k)

/**
 * Zoom ke benda: kamera melihat `target` dari arah `dir`, dan jaraknya dihitung
 * supaya kotak selebar `w` × setinggi `h` (cm) pas di layar, di HP, tablet, maupun laptop.
 */
export type Focus = { target: V3; dir: V3; w: number; h: number }

const deg = (d: number) => (d * Math.PI) / 180

// titik tengah layar MacBook (dihitung dari stand: papan miring 14°, layar mundur 14° → tegak)
const lidHinge = (() => {
  const { plate } = OBJ.stand
  const t = deg(STAND_TILT)
  const ly = OBJ.mac.h + 0.09
  const lz = -OBJ.mac.inset - OBJ.mac.d + OBJ.mac.lidT
  return { y: plate.frontY + ly * Math.cos(t) - lz * Math.sin(t), z: plate.frontZ + ly * Math.sin(t) + lz * Math.cos(t) }
})()
export const MAC_SCREEN_CENTER: V3 = [OBJ.stand.cx, lidHinge.y + OBJ.mac.scrY, lidHinge.z + 0.05]

// layar iPhone (berdiri miring 20° di stand)
const phoneScreen = (() => {
  const p = OBJ.phone
  const t = -deg(p.tiltDeg)
  const ly = p.h / 2
  const lz = 0.02
  return {
    c: [p.cx, p.bottomY + ly * Math.cos(t) - lz * Math.sin(t), p.bottomZ + ly * Math.sin(t) + lz * Math.cos(t)] as V3,
    n: [0, -Math.sin(t), Math.cos(t)] as V3,
  }
})()

// kalender: kartu miring ke belakang
const calLean = deg(OBJ.calendar.lean)
export const calPoint = (y: number): V3 => [OBJ.calendar.cx, y * Math.cos(calLean), OBJ.calendar.frontZ - y * Math.sin(calLean)]

export const FOCUS: Partial<Record<ObjKey, Focus>> = {
  laptop: { target: MAC_SCREEN_CENTER, dir: [0, 0.03, 1], w: 31.5, h: 20.6 },
  ipad: { target: [OBJ.ipad.cx, 1, OBJ.ipad.cz], dir: [0, 1, 0.02], w: 14.8, h: 20.8 },
  phone: { target: phoneScreen.c, dir: phoneScreen.n, w: 8.1, h: 16 },
  cv: { target: [mid(OBJ.cv.x), 1, mid(OBJ.cv.z)], dir: [0, 1, 0.06], w: 34, h: 31.5 },
  // dibuat sedikit lebih jauh supaya untaian lampu bintang di atas & kanan tidak terpotong
  board: { target: [mid(OBJ.board.x) + 1.2, mid(OBJ.board.y) + 0.6, 1.2], dir: [0, 0.05, 1], w: 47, h: 33 },
  calendar: { target: calPoint(8.4), dir: [0.14, Math.sin(calLean), Math.cos(calLean)], w: 17.5, h: 21.5 },
  notebook: { target: [101, 0.5, 54], dir: [0, 1, 0.1], w: 30, h: 25 },
  airpods: { target: [OBJ.airpods.case[0], 3.2, OBJ.airpods.case[1]], dir: [0.1, 0.55, 1], w: 15, h: 11 },
  matcha: { target: [OBJ.matcha.cx, OBJ.matcha.h * 0.55, OBJ.matcha.cz], dir: [0, 0.5, 1], w: 22, h: 21 },
}
FOCUS.pencil = FOCUS.pen = FOCUS.marker = FOCUS.eraser = FOCUS.notebook

/** Benda yang saat di-zoom punya layar sendiri (bisa di-scroll / diketik). */
export const LIVE: ObjKey[] = ['laptop', 'ipad', 'phone']

export const LABEL: Record<ObjKey, string> = {
  laptop: 'MacBook Air · About me',
  ipad: 'iPad · Projects',
  cv: 'Envelope · Resume',
  phone: 'iPhone · Chat & order',
  board: 'Board · Guestbook',
  calendar: 'Calendar',
  airpods: 'AirPods · Music',
  lamp: 'Lamp · tap to switch',
  clock: 'Clock · ring the alarm',
  cactus: 'Cactus',
  idcard: 'ID card · pull & let go',
  notebook: 'Notebook · doodle',
  matcha: 'Matcha latte · have a sip',
  pencil: 'Pencil',
  pen: 'Pen',
  marker: 'Highlighter',
  eraser: 'Eraser',
}
