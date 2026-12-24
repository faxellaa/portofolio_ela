import { useEffect, useMemo, useState } from 'react'
import { works, type Work } from '../data/works'
import { profile } from '../data/profile'
import { navigate, usePath } from '../router'
import './proyek.css'

const CAT: Record<Work['category'], string> = {
  apparel: 'Apparel',
  event: 'Event',
  publication: 'Publication',
  social: 'Social media',
  digital: 'Website',
  app: 'App',
}
type Place = 'semua' | 'web' | 'desain' | Work['category']
const PLACES: { key: Place; label: string; group: 'Favorites' | 'Categories' }[] = [
  { key: 'semua', label: 'All projects', group: 'Favorites' },
  { key: 'web', label: 'Web & apps', group: 'Favorites' },
  { key: 'desain', label: 'Graphic design', group: 'Favorites' },
  { key: 'apparel', label: 'Apparel', group: 'Categories' },
  { key: 'event', label: 'Event', group: 'Categories' },
  { key: 'publication', label: 'Publication', group: 'Categories' },
  { key: 'social', label: 'Social media', group: 'Categories' },
  { key: 'app', label: 'Apps', group: 'Categories' },
]
const match = (w: Work, p: Place) => p === 'semua' || (p === 'web' ? w.category === 'digital' || w.category === 'app' : p === 'desain' ? w.category !== 'digital' && w.category !== 'app' : w.category === p)
const fileName = (src: string) => src.split('/').pop() ?? src

function Folder({ w }: { w: Work }) {
  const thumb = w.images?.[0]
  return (
    <span className="fd-folder" aria-hidden="true">
      <svg viewBox="0 0 120 96">
        <path d="M8 18a8 8 0 0 1 8-8h30l9 9h49a8 8 0 0 1 8 8v4H8z" fill="#5AA9F0" />
        <rect x="8" y="24" width="104" height="64" rx="8" fill="#79BBF5" />
      </svg>
      {thumb && <img src={thumb} alt="" loading="lazy" style={{ background: w.bg }} />}
    </span>
  )
}

/** Halaman folder proyek (gaya Finder macOS): /proyek dan /proyek/:id */
export default function ProjectsPage() {
  const path = usePath()
  const openId = path.split('/')[2] ?? ''
  const open = works.find((w) => w.id === openId) ?? null
  const [place, setPlace] = useState<Place>('semua')
  const [view, setView] = useState<'grid' | 'list'>('grid')
  const [q, setQ] = useState('')
  const [look, setLook] = useState<number | null>(null)
  const list = useMemo(() => works.filter((w) => match(w, place) && w.title.toLowerCase().includes(q.toLowerCase())), [place, q])

  useEffect(() => {
    document.title = open ? `${open.title} — Ela's Projects` : "Projects — Ela"
  }, [open])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (look !== null && open?.images) {
        if (e.key === 'Escape' || e.key === ' ') {
          e.preventDefault()
          setLook(null)
        }
        if (e.key === 'ArrowRight') setLook((i) => ((i ?? 0) + 1) % open.images!.length)
        if (e.key === 'ArrowLeft') setLook((i) => ((i ?? 0) - 1 + open.images!.length) % open.images!.length)
        return
      }
      if (e.key === 'Escape') {
        if (open) navigate('/projects')
        else backToDesk()
      }
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [look, open])

  // posisi meja yang diingat saat membuka folder ini tetap dipakai (kembali ke bab asal)
  const backToDesk = () => navigate('/')

  return (
    <div className="fd-desktop">
      <div className="fd-window" role="application" aria-label="Ela's project folder">
        <header className="fd-titlebar">
          <span className="fd-lights">
            <button className="r" onClick={backToDesk} aria-label="Close, back to the desk" />
            <button className="y" onClick={backToDesk} aria-label="Minimize, back to the desk" />
            <button className="g" onClick={() => document.documentElement.requestFullscreen?.()} aria-label="Full screen" />
          </span>
          <span className="fd-nav">
            <button onClick={() => (open ? navigate('/projects') : backToDesk())} aria-label="Back">‹</button>
            <button disabled aria-label="Forward">›</button>
          </span>
          <b className="fd-title">{open ? open.title : PLACES.find((p) => p.key === place)?.label}</b>
          <span className="fd-tools">
            {!open && (
              <span className="fd-viewtoggle" role="group" aria-label="View">
                <button className={view === 'grid' ? 'on' : ''} onClick={() => setView('grid')} aria-label="Icons">
                  <svg viewBox="0 0 20 20" aria-hidden="true"><rect x="2" y="2" width="7" height="7" rx="1.5" /><rect x="11" y="2" width="7" height="7" rx="1.5" /><rect x="2" y="11" width="7" height="7" rx="1.5" /><rect x="11" y="11" width="7" height="7" rx="1.5" /></svg>
                </button>
                <button className={view === 'list' ? 'on' : ''} onClick={() => setView('list')} aria-label="List">
                  <svg viewBox="0 0 20 20" aria-hidden="true"><rect x="2" y="3" width="16" height="3" rx="1" /><rect x="2" y="8.5" width="16" height="3" rx="1" /><rect x="2" y="14" width="16" height="3" rx="1" /></svg>
                </button>
              </span>
            )}
            <input className="fd-search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search" aria-label="Search projects" />
          </span>
        </header>

        <div className="fd-body">
          <aside className="fd-side">
            {(['Favorites', 'Categories'] as const).map((g) => (
              <div key={g}>
                <p>{g}</p>
                {PLACES.filter((p) => p.group === g).map((p) => (
                  <button
                    key={p.key}
                    className={!open && place === p.key ? 'on' : ''}
                    onClick={() => {
                      setPlace(p.key)
                      if (open) navigate('/projects')
                    }}
                  >
                    <svg viewBox="0 0 20 16" aria-hidden="true"><path d="M1 3a2 2 0 0 1 2-2h4.5l2 2H17a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2z" /></svg>
                    {p.label}
                    <span>{works.filter((w) => match(w, p.key)).length}</span>
                  </button>
                ))}
              </div>
            ))}
            <div>
              <p>More</p>
              <button onClick={backToDesk}>↩ Back to the desk</button>
              <a href={profile.contacts.find((c) => c.label === 'WhatsApp')?.url} target="_blank" rel="noreferrer">💬 Order via WhatsApp</a>
              <a href={`mailto:${profile.email}?subject=${encodeURIComponent('Project inquiry via your portfolio')}`}>✉️ Order via Email</a>
            </div>
          </aside>

          <main className="fd-main">
            {open ? (
              <div className="fd-open">
                <div className="fd-files">
                  {(open.images ?? []).map((src, i) => (
                    <button key={src} className="fd-file" onClick={() => setLook(i)} onDoubleClick={() => setLook(i)}>
                      <span style={{ background: open.bg }}><img src={src} alt="" loading="lazy" /></span>
                      <b>{fileName(src)}</b>
                    </button>
                  ))}
                  {!open.images?.length && <p className="fd-empty">This project is a website. Open it with the “Visit” button.</p>}
                </div>
                <aside className="fd-info">
                  <Folder w={open} />
                  <h1>{open.title}</h1>
                  <dl>
                    <dt>Type</dt><dd>{CAT[open.category]}</dd>
                    <dt>Year</dt><dd>{open.year}</dd>
                    <dt>Files</dt><dd>{open.images?.length ?? 0} images</dd>
                  </dl>
                  <p>{open.desc.en}</p>
                  {open.link && <a className="fd-btn" href={open.link} target="_blank" rel="noreferrer">Visit</a>}
                  <a className="fd-btn ghost" href={profile.contacts.find((c) => c.label === 'WhatsApp')?.url} target="_blank" rel="noreferrer">Want something like this? Order</a>
                </aside>
              </div>
            ) : view === 'grid' ? (
              <div className="fd-grid">
                {list.map((w) => (
                  <button key={w.id} className="fd-item" onClick={() => navigate(`/projects/${w.id}`)}>
                    <Folder w={w} />
                    <b>{w.title}</b>
                    <span>{CAT[w.category]} · {w.year}</span>
                  </button>
                ))}
                {!list.length && <p className="fd-empty">Nothing matches “{q}”.</p>}
              </div>
            ) : (
              <table className="fd-list">
                <thead>
                  <tr><th>Name</th><th>Type</th><th>Year</th><th>Files</th></tr>
                </thead>
                <tbody>
                  {list.map((w) => (
                    <tr key={w.id} onClick={() => navigate(`/projects/${w.id}`)} tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && navigate(`/projects/${w.id}`)}>
                      <td><svg viewBox="0 0 20 16" aria-hidden="true"><path d="M1 3a2 2 0 0 1 2-2h4.5l2 2H17a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2z" /></svg>{w.title}</td>
                      <td>{CAT[w.category]}</td>
                      <td>{w.year}</td>
                      <td>{w.images?.length ?? 0}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </main>
        </div>
        <footer className="fd-status">{open ? `${open.images?.length ?? 0} files` : `${list.length} items`} · Ela's Projects</footer>
      </div>

      {open?.images && look !== null && (
        <div className="fd-look" role="dialog" aria-label="Image preview" onClick={() => setLook(null)}>
          <figure onClick={(e) => e.stopPropagation()}>
            <figcaption>
              <b>{fileName(open.images[look])}</b>
              <span>{look + 1} / {open.images.length}</span>
              <button onClick={() => setLook(null)} aria-label="Close preview">✕</button>
            </figcaption>
            <img src={open.images[look]} alt={open.title} style={{ background: open.bg }} />
            {open.images.length > 1 && (
              <>
                <button className="fd-prev" onClick={() => setLook((look - 1 + open.images!.length) % open.images!.length)} aria-label="Previous">‹</button>
                <button className="fd-next" onClick={() => setLook((look + 1) % open.images!.length)} aria-label="Next">›</button>
              </>
            )}
          </figure>
        </div>
      )}
    </div>
  )
}
