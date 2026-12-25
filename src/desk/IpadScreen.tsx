import { useEffect, useMemo, useState } from 'react'
import { works, type Work } from '../data/works'
import { navigate } from '../router'
import { IPAD_PX } from './Ipad'

const CAT: Record<Work['category'], string> = {
  apparel: 'Apparel',
  event: 'Event',
  publication: 'Publication',
  social: 'Social media',
  digital: 'Website',
  app: 'App',
}
type Filter = 'semua' | 'web' | 'desain'

function useTime() {
  const [t, setT] = useState(() => new Date())
  useEffect(() => {
    const id = setInterval(() => setT(new Date()), 15000)
    return () => clearInterval(id)
  }, [])
  return t.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta' }).replace('.', ':')
}

/** Layar iPad mini: daftar proyek yang bisa di-scroll, dibuka, dan "Lihat selengkapnya" ke folder proyek. */
export function IpadScreen({ onExit }: { onExit: () => void }) {
  const [filter, setFilter] = useState<Filter>('semua')
  const [open, setOpen] = useState<Work | null>(null)
  const time = useTime()
  const list = useMemo(
    () => works.filter((w) => filter === 'semua' || (filter === 'web' ? w.category === 'digital' || w.category === 'app' : w.category !== 'digital' && w.category !== 'app')),
    [filter],
  )
  const goFolder = (id?: string) => {
    try {
      // ingat posisi scroll meja, supaya kembali ke bab yang sama
      sessionStorage.setItem('desk-return', String(scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight)))
    } catch {
      /* abaikan */
    }
    navigate(id ? `/projects/${id}` : '/projects')
  }
  return (
    <div className="ipd" style={{ width: IPAD_PX.w, height: IPAD_PX.h }}>
      <div className="ipd-status">
        <span>{time}</span>
        {/* Wi-Fi + baterai berangka (gaya iPadOS terbaru, sama seperti di iPhone) */}
        <span className="ipd-sig" aria-hidden="true">
          <svg viewBox="0 0 16 12" width="17" height="13">
            <path d="M8 11.2 5.6 8.7a3.4 3.4 0 0 1 4.8 0Z" fill="currentColor" />
            <path d="M3.4 6.5a6.6 6.6 0 0 1 9.2 0l-1.3 1.3a4.8 4.8 0 0 0-6.6 0Z" fill="currentColor" />
            <path d="M1.1 4.2a9.9 9.9 0 0 1 13.8 0l-1.3 1.3a8.1 8.1 0 0 0-11.2 0Z" fill="currentColor" />
          </svg>
          <b className="ipd-batt"><i>72</i></b>
        </span>
      </div>
      {open ? (
        <div className="ipd-scroll" data-scroll>
          <button className="ipd-back" onClick={() => setOpen(null)}>‹ Projects</button>
          <p className="ipd-meta">{CAT[open.category]} · {open.year}</p>
          <h2>{open.title}</h2>
          <p className="ipd-desc">{open.desc.en}</p>
          <div className="ipd-row">
            {open.link && <a className="ipd-btn" href={open.link} target="_blank" rel="noreferrer">Visit</a>}
            <button className="ipd-btn ghost" onClick={() => goFolder(open.id)}>Open in projects folder</button>
          </div>
          <div className="ipd-gallery">
            {(open.images ?? []).map((src) => (
              <img key={src} src={src} alt={open.title} loading="lazy" style={{ background: open.bg }} />
            ))}
            {!open.images?.length && <div className="ipd-empty" style={{ background: open.bg }}>{open.title}</div>}
          </div>
        </div>
      ) : (
        <div className="ipd-scroll" data-scroll>
          <header className="ipd-head">
            <div>
              <h2>Projects</h2>
              <p>{works.length} works · web &amp; design</p>
            </div>
            <button className="ipd-done" onClick={onExit}>Done</button>
          </header>
          <div className="ipd-seg" role="tablist">
            {(['semua', 'web', 'desain'] as Filter[]).map((f) => (
              <button key={f} role="tab" aria-selected={filter === f} className={filter === f ? 'on' : ''} onClick={() => setFilter(f)}>
                {{ semua: 'All', web: 'Web & apps', desain: 'Graphic design' }[f]}
              </button>
            ))}
          </div>
          <div className="ipd-grid">
            {list.map((w) => (
              <button key={w.id} className="ipd-card" onClick={() => setOpen(w)}>
                <span className="ipd-cover" style={{ background: w.bg }}>
                  {w.images?.[0] ? <img src={w.images[0]} alt="" loading="lazy" style={{ objectFit: w.fit ?? 'cover', objectPosition: w.position ?? 'center' }} /> : <b>{w.title}</b>}
                </span>
                <b>{w.title}</b>
                <span>{CAT[w.category]} · {w.year}</span>
              </button>
            ))}
          </div>
          <button className="ipd-more" onClick={() => goFolder()}>
            See all projects
          </button>
        </div>
      )}
      <i className="ipd-home" aria-hidden="true" />
    </div>
  )
}
