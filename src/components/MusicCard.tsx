import { useEffect, useRef, useState } from 'react'
import { usePrefs } from '../lib/prefs'
import { profile } from '../data/profile'
import { Pause, Play } from './Icons'

type YTPlayer = {
  playVideo(): void
  pauseVideo(): void
  seekTo(seconds: number, allowSeekAhead: boolean): void
  getCurrentTime(): number
  getDuration(): number
  destroy(): void
}

type YTNamespace = {
  Player: new (
    el: HTMLElement,
    opts: {
      videoId: string
      playerVars: Record<string, number>
      events: { onReady: () => void; onStateChange: (e: { data: number }) => void }
    },
  ) => YTPlayer
}

declare global {
  interface Window {
    YT?: YTNamespace
    onYouTubeIframeAPIReady?: () => void
  }
}

let apiPromise: Promise<YTNamespace> | null = null

function loadYouTubeApi(): Promise<YTNamespace> {
  if (window.YT?.Player) return Promise.resolve(window.YT)
  apiPromise ??= new Promise((resolve) => {
    window.onYouTubeIframeAPIReady = () => resolve(window.YT!)
    const script = document.createElement('script')
    script.src = 'https://www.youtube.com/iframe_api'
    document.head.appendChild(script)
  })
  return apiPromise
}

// Sampul album dari iTunes Search API (opsional, hanya untuk tampilan).
async function findArtwork(title: string, artist: string, signal: AbortSignal): Promise<string> {
  const term = encodeURIComponent(`${title} ${artist}`)
  const res = await fetch(`https://itunes.apple.com/search?term=${term}&entity=song&limit=5`, { signal })
  const { results } = (await res.json()) as { results: { artistName: string; artworkUrl100?: string }[] }
  const hit = results.find((r) => r.artistName.toLowerCase().includes(artist.toLowerCase())) ?? results[0]
  return (hit?.artworkUrl100 ?? '').replace('100x100', '300x300')
}

export function MusicCard() {
  const { t } = usePrefs()
  const { title, artist, youtubeId } = profile.music
  const mountRef = useRef<HTMLDivElement>(null)
  const playerRef = useRef<YTPlayer | null>(null)
  const [artwork, setArtwork] = useState('')
  const [ready, setReady] = useState(false)
  const [playing, setPlaying] = useState(false)
  const [progress, setProgress] = useState(0)

  useEffect(() => {
    const ctrl = new AbortController()
    findArtwork(title, artist, ctrl.signal).then(setArtwork).catch(() => {})
    return () => ctrl.abort()
  }, [title, artist])

  useEffect(() => {
    let cancelled = false
    let player: YTPlayer | null = null
    loadYouTubeApi().then((YT) => {
      if (cancelled || !mountRef.current) return
      const slot = document.createElement('div')
      mountRef.current.appendChild(slot)
      player = new YT.Player(slot, {
        videoId: youtubeId,
        playerVars: { playsinline: 1, controls: 0, disablekb: 1, rel: 0 },
        events: {
          onReady: () => {
            playerRef.current = player
            setReady(true)
          },
          onStateChange: ({ data }) => {
            if (data === 0) {
              player?.seekTo(0, true)
              player?.playVideo()
              return
            }
            setPlaying(data === 1 || data === 3)
          },
        },
      })
    })
    return () => {
      cancelled = true
      playerRef.current = null
      setReady(false)
      setPlaying(false)
      setProgress(0)
      player?.destroy()
    }
  }, [youtubeId])

  useEffect(() => {
    if (!playing) return
    const id = window.setInterval(() => {
      const p = playerRef.current
      const d = p?.getDuration() ?? 0
      setProgress(p && d ? p.getCurrentTime() / d : 0)
    }, 500)
    return () => window.clearInterval(id)
  }, [playing])

  const toggle = () => {
    const p = playerRef.current
    if (!p) return
    if (playing) p.pauseVideo()
    else p.playVideo()
  }

  return (
    <div className="music glass float-2">
      <div className="music-row">
        <div
          className={`vinyl ${playing ? 'is-spinning' : ''} ${artwork ? 'has-art' : ''}`}
          style={artwork ? { backgroundImage: `url(${artwork})` } : undefined}
          aria-hidden="true"
        />
        <div className="music-meta">
          <span className="eyebrow">{t.music.now}</span>
          <span className="music-title">{title} · {artist}</span>
        </div>
        <button
          type="button"
          className="music-btn"
          aria-label={playing ? t.music.pause : t.music.play}
          aria-pressed={playing}
          disabled={!ready}
          onClick={toggle}
        >
          {playing ? <Pause /> : <Play />}
        </button>
      </div>
      <div className="music-progress" aria-hidden="true">
        <span style={{ width: `${progress * 100}%` }} />
      </div>
      <div className="music-yt" ref={mountRef} aria-hidden="true" />
    </div>
  )
}
