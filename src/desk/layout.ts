// Posisi benda-benda di meja yang bisa kamu atur sendiri lewat mode edit.
//
// Cara pakai:  buka  http://localhost:5173/?edit  (npm run dev)
//   • klik & seret benda untuk menggeser, panah keyboard = geser 0,5 cm (Shift 0,1 cm),
//     Q / E = putar 1° (Shift 0,2°)
//   • "Save layout" menulis file  src/desk/layout.json  → git push → web online ikut berubah
// Di web online, ?edit juga bisa dipakai untuk mencoba (tersimpan di browser saja),
// lalu "Copy layout" dan tempel isinya ke src/desk/layout.json.
import { useSyncExternalStore } from 'react'
import saved from './layout.json'

/** Geseran dari posisi asli, dalam cm (x kanan, y atas, z ke depan) + putaran r derajat. */
export type Off = { x: number; y: number; z: number; r: number }

export type MovKey =
  | 'laptop'
  | 'ipad'
  | 'cv'
  | 'phone'
  | 'airpods'
  | 'clock'
  | 'notebook'
  | 'holder'
  | 'matcha'
  | 'cactus'
  | 'calendar'
  | 'lamp'
  | 'board'
  | 'shelf'
  | 'plates'
  | 'plantL'
  | 'plantR'

export const MOV_LABEL: Record<MovKey, string> = {
  laptop: 'MacBook',
  ipad: 'iPad',
  cv: 'CV envelope',
  phone: 'iPhone',
  airpods: 'AirPods',
  clock: 'Clock',
  notebook: 'Notebook & tools',
  holder: 'Pencil holder',
  matcha: 'Matcha',
  cactus: 'Cactus',
  calendar: 'Calendar',
  lamp: 'Lamp',
  board: 'Board',
  shelf: 'Bookshelf',
  plates: 'Switch & socket',
  plantL: 'Plant (left)',
  plantR: 'Palm (right)',
}

/** Benda di dinding digeser naik-turun (y), sisanya di permukaan meja (z). */
export const ON_WALL: MovKey[] = ['board', 'shelf', 'plates']

export const ZERO: Off = { x: 0, y: 0, z: 0, r: 0 }

export const EDIT = typeof location !== 'undefined' && new URLSearchParams(location.search).has('edit')

const DRAFT_KEY = 'desk-layout-draft'
type Layout = Partial<Record<MovKey, Off>>

/** draft hanya dipakai kalau dibuat dari layout.json yang sama (draft lama dibuang, supaya barang tidak "loncat") */
const BASE = JSON.stringify(saved)
function readDraft(): Layout | null {
  try {
    const t = localStorage.getItem(DRAFT_KEY)
    if (!t) return null
    const d = JSON.parse(t) as { base?: string; state?: Layout }
    if (d.base !== BASE || !d.state) {
      localStorage.removeItem(DRAFT_KEY)
      return null
    }
    return d.state
  } catch {
    return null
  }
}

let state: Layout = { ...(saved as Layout), ...(EDIT ? readDraft() ?? {} : {}) }
let version = 0
/** riwayat untuk tombol Undo (satu langkah per seretan / tekan tombol) */
const history: Layout[] = []
const listeners = new Set<() => void>()

function emit() {
  version++
  if (EDIT) {
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify({ base: BASE, state }))
    } catch {
      /* abaikan */
    }
  }
  listeners.forEach((f) => f())
}

const round = (v: number, step: number) => Math.round(v / step) * step
const clean = (o: Off): Off => ({ x: +round(o.x, 0.05).toFixed(2), y: +round(o.y, 0.05).toFixed(2), z: +round(o.z, 0.05).toFixed(2), r: +round(o.r, 0.1).toFixed(1) })

export const layout = {
  get: (k: MovKey): Off => state[k] ?? ZERO,
  /** setelah tersimpan ke file: draft di browser tidak diperlukan lagi */
  clearDraft() {
    try {
      localStorage.removeItem(DRAFT_KEY)
    } catch {
      /* abaikan */
    }
  },
  /** simpan keadaan sekarang supaya bisa di-undo (panggil sebelum mulai menggeser) */
  checkpoint() {
    history.push(state)
    if (history.length > 100) history.shift()
  },
  canUndo: () => history.length > 0,
  undo() {
    const prev = history.pop()
    if (!prev) return
    state = prev
    emit()
  },
  all: () => state,
  version: () => version,
  set(k: MovKey, o: Off) {
    state = { ...state, [k]: clean(o) }
    emit()
  },
  nudge(k: MovKey, d: Partial<Off>) {
    layout.checkpoint()
    const o = layout.get(k)
    layout.set(k, { x: o.x + (d.x ?? 0), y: o.y + (d.y ?? 0), z: o.z + (d.z ?? 0), r: o.r + (d.r ?? 0) })
  },
  reset(k: MovKey) {
    const next = { ...state }
    delete next[k]
    state = next
    emit()
  },
  resetAll() {
    state = {}
    emit()
  },
  /** Kembali ke layout yang tersimpan di file (buang draft di browser). */
  revert() {
    state = { ...(saved as Layout) }
    emit()
  },
  /** JSON rapi untuk disimpan ke src/desk/layout.json (benda yang tidak digeser tidak ikut). */
  json() {
    const out: Layout = {}
    for (const [k, o] of Object.entries(state) as [MovKey, Off][]) {
      if (o && (o.x || o.y || o.z || o.r)) out[k] = o
    }
    return JSON.stringify(out, null, 2) + '\n'
  },
  subscribe(f: () => void) {
    listeners.add(f)
    return () => {
      listeners.delete(f)
    }
  },
}

export function useLayout() {
  return useSyncExternalStore(layout.subscribe, layout.all, layout.all)
}

/** Benda mana yang ikut bergeser untuk kunci fokus / bab tertentu. */
export function movOf(k: string | null | undefined): MovKey | null {
  if (!k) return null
  if (k === 'pencil' || k === 'pen' || k === 'marker' || k === 'eraser') return 'notebook'
  return (k in MOV_LABEL ? k : null) as MovKey | null
}

/* ---- benda yang sedang dipilih di mode edit ---- */
let selected: MovKey | null = null
const selListeners = new Set<() => void>()
export const selection = {
  get: () => selected,
  set(k: MovKey | null) {
    selected = k
    selListeners.forEach((f) => f())
  },
  subscribe(f: () => void) {
    selListeners.add(f)
    return () => {
      selListeners.delete(f)
    }
  },
}
export function useSelected() {
  return useSyncExternalStore(selection.subscribe, selection.get, selection.get)
}
