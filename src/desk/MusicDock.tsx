import { useSyncExternalStore } from 'react'
import { TRACKS, music } from './music'

const snap = () => `${music.index}|${music.playing}`

/** Pemutar mini: judul lagu + sebelumnya / jeda / berikutnya. Klik AirPods juga play/pause. */
export function MusicDock() {
  useSyncExternalStore(music.subscribe, snap)
  const t = TRACKS[music.index]
  return (
    <aside className={`desk-music${music.playing ? '' : ' paused'}`} aria-label="Music player">
      <span className="desk-eq" aria-hidden="true"><i /><i /><i /></span>
      <span className="desk-music-title">
        <b>{t.title}</b>
        <span>{t.mood} · {String(music.index + 1).padStart(2, '0')}/{String(TRACKS.length).padStart(2, '0')}</span>
      </span>
      <span className="desk-music-ctl">
        <button onClick={() => music.prev()} aria-label="Previous track">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 6v12M18 6l-8 6 8 6z" /></svg>
        </button>
        <button onClick={() => music.toggle()} aria-label={music.playing ? 'Pause' : 'Play'}>
          {music.playing ? (
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14M16 5v14" /></svg>
          ) : (
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5l12 7-12 7z" /></svg>
          )}
        </button>
        <button onClick={() => music.next()} aria-label="Next track">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M17 6v12M6 6l8 6-8 6z" /></svg>
        </button>
      </span>
    </aside>
  )
}
