import { useEffect, useState } from 'react'
import { MOV_LABEL, ON_WALL, layout, selection, useLayout, useSelected, type MovKey, type Off } from './layout'

const KEYS = Object.keys(MOV_LABEL) as MovKey[]

/**
 * Mode edit (buka web dengan ?edit), dibuat seminimal mungkin:
 * tekan benda lalu seret (drag & drop) untuk memindah. Di pojok kanan atas cuma ada
 * pilihan benda, Undo, Reset, dan Save. Saat `npm run dev`, Save menulis src/desk/layout.json.
 */
export function EditPanel() {
  useLayout() // ikut render ulang saat posisi berubah (untuk status Undo)
  const sel = useSelected()
  const [msg, setMsg] = useState('')

  // keyboard: panah = geser, Q/E = putar, Tab = benda berikutnya, ⌘Z = undo, Esc = lepas pilihan
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT')) return
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault()
        return layout.undo()
      }
      const k = selection.get()
      if (e.key === 'Tab') {
        e.preventDefault()
        const i = k ? KEYS.indexOf(k) : -1
        selection.set(KEYS[(i + (e.shiftKey ? KEYS.length - 1 : 1)) % KEYS.length])
        return
      }
      if (e.key === 'Escape') return selection.set(null)
      if (!k) return
      const step = e.shiftKey ? 0.1 : e.altKey ? 2 : 0.5
      const rot = e.shiftKey ? 0.2 : 1
      const onWall = ON_WALL.includes(k)
      const map: Record<string, Partial<Off>> = {
        ArrowLeft: { x: -step },
        ArrowRight: { x: step },
        ArrowUp: onWall ? { y: step } : { z: -step },
        ArrowDown: onWall ? { y: -step } : { z: step },
        q: { r: rot },
        Q: { r: rot },
        e: { r: -rot },
        E: { r: -rot },
      }
      const d = map[e.key]
      if (d) {
        e.preventDefault()
        layout.nudge(k, d)
      }
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [])

  const flash = (t: string) => {
    setMsg(t)
    setTimeout(() => setMsg(''), t === 'Saved' ? 1600 : 3000)
  }

  const save = async () => {
    const json = layout.json()
    if (import.meta.env.DEV) {
      try {
        const r = await fetch('/__desk-layout', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: json })
        if (r.ok) {
          layout.clearDraft()
          return flash('Saved')
        }
      } catch {
        /* lanjut ke cara salin */
      }
    }
    try {
      await navigator.clipboard.writeText(json)
      flash('Copied — paste into src/desk/layout.json')
    } catch {
      flash('Could not save')
    }
  }

  return (
    <div className="desk-edit" onPointerDown={(e) => e.stopPropagation()}>
      <label className="desk-edit-pick">
        <span>{sel ? MOV_LABEL[sel] : 'Select'}</span>
        <i aria-hidden="true" />
        <select value={sel ?? ''} onChange={(e) => selection.set((e.target.value || null) as MovKey | null)} aria-label="Object to move">
          <option value="">Select an object</option>
          {KEYS.map((k) => (
            <option key={k} value={k}>
              {MOV_LABEL[k]}
            </option>
          ))}
        </select>
      </label>
      <button onClick={() => layout.undo()} disabled={!layout.canUndo()}>
        Undo
      </button>
      <button
        onClick={() => {
          // benda terpilih → kembali ke posisi awalnya; tanpa pilihan → semua benda (bisa di-Undo)
          layout.checkpoint()
          if (sel) layout.reset(sel)
          else layout.resetAll()
        }}
        title={sel ? `Reset ${MOV_LABEL[sel]}` : 'Reset all objects'}
      >
        {sel ? 'Reset' : 'Reset all'}
      </button>
      {/* setelah tersimpan, tulisan Save berganti centang di tempat yang sama sebentar */}
      <button className={msg === 'Saved' ? 'save is-ok' : 'save'} onClick={save} aria-label={msg === 'Saved' ? 'Saved' : undefined}>
        <span className="lbl">{import.meta.env.DEV ? 'Save' : 'Copy'}</span>
        <svg className="ok" viewBox="0 0 16 16" width="15" height="15" aria-hidden="true">
          <path d="M3 8.5l3.2 3.2L13 4.8" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      {msg && msg !== 'Saved' && <span className="desk-edit-msg">{msg}</span>}
    </div>
  )
}
