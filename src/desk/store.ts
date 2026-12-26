// Data papan kesan & pesan, kalender, dan buku catatan.
// Sekarang disimpan di localStorage browser supaya langsung jalan.
// Untuk versi realtime (semua pengunjung lihat notes yang sama), ganti isi
// fungsi-fungsi di bawah dengan Supabase — bentuk datanya sudah disiapkan.
import { useEffect, useMemo, useState } from 'react'
import { OBJ, size } from './scene'

/** Satu lembar notes di papan. x, y = posisi dari tengah papan (cm). */
export type Note = { id: string; name: string; text: string; at: number; color: string; x: number; y: number; rot: number; order: number }
export type DeskEvent = { id: string; date: string; title: string; kind: 'deadline' | 'jadwal' }

// [0] kuning = kertas tempat menulis; notes yang ditempel bergiliran kuning, biru, hijau, ungu, pink
export const NOTE_COLORS = ['#F4EE7A', '#8FD0EC', '#B9E48A', '#CDB8F2', '#F7B2C4']
export const NOTE_SIZE = 6.6

const NOTES_KEY = 'ela-desk-notes-v3'
/** Notes hilang sendiri setelah 7 hari. */
export const NOTE_TTL = 7 * 24 * 60 * 60 * 1000
const fresh = (n: Note) => Date.now() - n.at < NOTE_TTL
try {
  // notes lama (versi sebelumnya) dibersihkan
  localStorage.removeItem('ela-desk-notes-v2')
} catch {
  /* penyimpanan tidak tersedia */
}
const EVENTS_KEY = 'ela-desk-events'
const INK_KEY = 'ela-desk-notebook'

const halfW = size(OBJ.board.x) / 2 - NOTE_SIZE / 2 - 1.9
const halfH = size(OBJ.board.y) / 2 - NOTE_SIZE / 2 - 1.9
export const clampNote = (x: number, y: number) => ({ x: Math.max(-halfW, Math.min(halfW, x)), y: Math.max(-halfH, Math.min(halfH, y)) })

const seedNotes: Note[] = []

/** Posisi sticky note kuning tempat menulis (dari tengah papan, cm). */
export const COMPOSE = { x: 5.5, y: 1.6, rot: -0.04 }

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : fallback
  } catch {
    return fallback
  }
}
function write<T>(key: string, value: T) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    /* penyimpanan tidak tersedia */
  }
  window.dispatchEvent(new CustomEvent('desk-store', { detail: key }))
}

function useStored<T>(key: string, fallback: T) {
  const [value, setValue] = useState<T>(() => read(key, fallback))
  useEffect(() => {
    const onChange = (e: Event) => {
      if ((e as CustomEvent).detail === key) setValue(read(key, fallback))
    }
    window.addEventListener('desk-store', onChange)
    return () => window.removeEventListener('desk-store', onChange)
  }, [key, fallback])
  return value
}

export const useNotes = () => {
  const all = useStored<Note[]>(NOTES_KEY, seedNotes)
  return useMemo(() => all.filter(fresh), [all])
}

export function removeNote(id: string) {
  write(NOTES_KEY, read<Note[]>(NOTES_KEY, seedNotes).filter((n) => n.id !== id && fresh(n)))
}

/** Cari tempat kosong di papan: coba beberapa titik acak, ambil yang paling jauh dari notes lain. */
function freeSpot(notes: Note[]) {
  let best = { x: 0, y: 0, d: -1 }
  for (let i = 0; i < 40; i++) {
    const x = (Math.random() * 2 - 1) * halfW
    const y = (Math.random() * 2 - 1) * halfH
    // sisi kiri dipakai foto & to-do Ela, kanan atas dipakai kertas judul
    if (x < -5.5 || (x > 3 && y > 5)) continue
    // jangan menutupi sticky note untuk menulis
    if (Math.abs(x - COMPOSE.x) < 7 && Math.abs(y - COMPOSE.y) < 7) continue
    const d = Math.min(99, ...notes.map((n) => Math.hypot(n.x - x, n.y - y)))
    if (d > best.d) best = { x, y, d }
  }
  return best
}

/** Warna notes berikutnya: bergiliran, dan tidak pernah sama dengan notes terakhir. */
export function nextNoteColor() {
  const notes = read<Note[]>(NOTES_KEY, seedNotes)
  const last = notes.length ? notes[notes.length - 1].color : ''
  let c = NOTE_COLORS[notes.length % NOTE_COLORS.length]
  if (c === last) c = NOTE_COLORS[(notes.length + 1) % NOTE_COLORS.length]
  return c
}

export function addNote(name: string, text: string, color = nextNoteColor()) {
  const notes = read<Note[]>(NOTES_KEY, seedNotes).filter(fresh)
  const spot = freeSpot(notes)
  const order = Math.max(0, ...notes.map((n) => n.order)) + 1
  const note: Note = { id: crypto.randomUUID(), name, text, at: Date.now(), color, x: spot.x, y: spot.y, rot: (Math.random() - 0.5) * 0.22, order }
  write(NOTES_KEY, [...notes, note].slice(-150))
  return note.id
}

export function moveNote(id: string, x: number, y: number) {
  const notes = read<Note[]>(NOTES_KEY, seedNotes)
  const order = Math.max(0, ...notes.map((n) => n.order)) + 1
  write(
    NOTES_KEY,
    notes.map((n) => (n.id === id ? { ...n, ...clampNote(x, y), order } : n)),
  )
}

const noEvents: DeskEvent[] = []
export const useEvents = () => useStored<DeskEvent[]>(EVENTS_KEY, noEvents)
export function addEvent(e: Omit<DeskEvent, 'id'>) {
  write(EVENTS_KEY, [...read<DeskEvent[]>(EVENTS_KEY, noEvents), { ...e, id: crypto.randomUUID() }])
}
export function removeEvent(id: string) {
  write(EVENTS_KEY, read<DeskEvent[]>(EVENTS_KEY, noEvents).filter((e) => e.id !== id))
}

/** Coretan di buku catatan (gambar PNG). */
export function loadInk(): string | null {
  try {
    return localStorage.getItem(INK_KEY)
  } catch {
    return null
  }
}
export function saveInk(dataUrl: string | null) {
  try {
    if (dataUrl) localStorage.setItem(INK_KEY, dataUrl)
    else localStorage.removeItem(INK_KEY)
  } catch {
    /* penuh / tidak tersedia */
  }
}

/**
 * Mode Ela: buka web dengan ?ela=1 untuk bisa mengubah kalender.
 * Catatan: ini cuma penanda di browser, belum pengaman. Untuk pengaman
 * sungguhan pakai login Supabase.
 */
export function isOwner() {
  try {
    const q = new URLSearchParams(location.search)
    if (q.get('ela') === '1') localStorage.setItem('ela-owner', '1')
    if (q.get('ela') === '0') localStorage.removeItem('ela-owner')
    return localStorage.getItem('ela-owner') === '1'
  } catch {
    return false
  }
}
