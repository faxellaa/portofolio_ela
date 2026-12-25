import { Suspense, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { Canvas } from '@react-three/fiber'
import { Desk3D } from './Desk3D'
import { AboutPanel } from './Panels'
import { FOV, LABEL, LIVE, POSE_FRONT, isTool, type ObjKey, type ToolKey } from './scene'
import { EditPanel } from './EditPanel'
import { EDIT } from './layout'
import { enter, hasEntered, isDeskReady } from './entry'
import { useProgress } from '@react-three/drei'
import { audioState, dbg, playIntro, prepareIntro, replayIntro, sfx, unlockAudio, wakeOnVisible } from './sound'
import { music, TRACKS } from './music'
import { addEvent, isOwner, removeEvent, useEvents } from './store'
import { todayWIB } from './Calendar3D'
import { navigate } from '../router'
import { profile } from '../data/profile'
import { brandIcons } from '../data/brandIcons'
import './desk.css'

function usePrefersReducedMotion() {
  const [r, setR] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches)
  useEffect(() => {
    const m = matchMedia('(prefers-reduced-motion: reduce)')
    const on = () => setR(m.matches)
    m.addEventListener('change', on)
    return () => m.removeEventListener('change', on)
  }, [])
  return r
}

function hasWebGL() {
  try {
    const c = document.createElement('canvas')
    return !!(c.getContext('webgl2') || c.getContext('webgl'))
  } catch {
    return false
  }
}

/** Bab cerita saat scroll: tiap bab menampilkan satu benda + fungsinya (urutan = STORY di Desk3D). */
const BEATS: { k?: ObjKey; side: 'left' | 'right'; tag?: string; big: string; small: string; cta?: string; k2?: ObjKey; cta2?: string }[] = [
  { side: 'left', big: "Hi, I'm Ela.", small: 'Web developer & graphic designer. Scroll to look around my desk.' },
  { k: 'laptop', side: 'left', tag: '01 · About me', big: 'Get to know me on my MacBook.', small: 'Who I am, my skills, and my experience.', cta: 'Open MacBook' },
  { k: 'board', side: 'right', tag: '02 · Guestbook', big: 'Pin a note on my board.', small: 'Leave a sticky note for me, or tap the clock below to ring it.', cta: 'Write a note' },
  { k: 'airpods', side: 'left', tag: '03 · Music', big: 'Some music while you browse?', small: 'Five calm instrumental tracks. Click the AirPods to play, pause or skip.', cta: 'Play music' },
  { k: 'cv', side: 'right', tag: '04 · Resume', big: 'My resume is in the kraft envelope.', small: 'View it right here or download it.', cta: 'Open resume' },
  { k: 'ipad', side: 'right', tag: '05 · Projects', big: 'My design & web work lives on the iPad.', small: 'Lanyards, tees, posters, all the way to a school website.', cta: 'See projects' },
  { k: 'notebook', side: 'left', tag: '06 · Doodle', big: 'Grab a pencil and doodle in my notebook.', small: 'Pencil, pen, highlighter and eraser are right beside it. Need a break? Stop by the matcha: take a sip, or make a fresh glass yourself, hot or iced.', cta: 'Open notebook', k2: 'matcha', cta2: 'Have a matcha' },
  { k: 'phone', side: 'left', tag: '07 · Order', big: 'Want to order? Chat on the iPhone.', small: 'Your message goes straight to my WhatsApp.', cta: 'Chat now' },
  { k: 'calendar', side: 'left', tag: '08 · Schedule & mood', big: 'Check my calendar, tap the lamp.', small: "See when I'm busy, or switch between day and night.", cta: 'Open calendar' },
]
const STEP = 1 / BEATS.length


export default function DeskApp() {
  const reduced = usePrefersReducedMotion()
  const progress = useRef(0)
  const pan = useRef(0)
  const drag = useRef<{ x: number; start: number } | null>(null)
  const [scrolled, setScrolled] = useState(0)
  const [focus, setFocus] = useState<ObjKey | null>(null)
  const [tool, setTool] = useState<ToolKey | null>(null)
  const [about, setAbout] = useState(false)
  const [hovered, setHovered] = useState<ObjKey | null>(null)
  const [night, setNight] = useState(() => {
    // ?siang / ?malam untuk memaksa mode; selain itu ikut jam WIB
    const q = new URLSearchParams(location.search)
    if (q.has('siang') || q.has('day')) return false
    if (q.has('malam') || q.has('night')) return true
    const h = Number(new Date().toLocaleString('en-GB', { hour: '2-digit', hour12: false, timeZone: 'Asia/Jakarta' }))
    return h >= 18 || h < 6
  })
  const [shake, setShake] = useState({ clock: 0, cactus: 0, lamp: 0 })
  const [musicOn, setMusicOn] = useState(false)
  const [musicStarted, setMusicStarted] = useState(false)
  // nama lagu muncul sebentar tiap kali AirPods diklik
  const [toast, setToast] = useState({ text: '', at: 0 })
  const showTrack = (text: string) => setToast({ text, at: performance.now() })
  const [calMonth, setCalMonth] = useState(() => {
    const t = todayWIB()
    return new Date(t.getFullYear(), t.getMonth(), 1)
  })
  const [picked, setPicked] = useState<string | null>(null)
  const events = useEvents()
  const owner = useMemo(isOwner, [])
  const [webgl] = useState(hasWebGL)
  const lite = useMemo(() => innerWidth < 760 || (navigator.hardwareConcurrency ?? 8) <= 4, [])
  const started = useRef(false)

  useEffect(() => music.subscribe(() => setMusicOn(music.playing)), [])

  // scroll halaman → kamera bergerak mengikuti cerita
  useEffect(() => {
    const onScroll = () => {
      const max = document.documentElement.scrollHeight - innerHeight
      progress.current = max > 0 ? scrollY / max : 0
      setScrolled(progress.current)
    }
    // reload selalu mulai dari awal (animasi pembukaan), kecuali balik dari halaman proyek
    try {
      if ('scrollRestoration' in history) history.scrollRestoration = 'manual'
      const back = sessionStorage.getItem('desk-return')
      sessionStorage.removeItem('desk-return')
      const ratio = back === null ? NaN : Number(back)
      if (Number.isFinite(ratio) && ratio > 0) {
        // kembali ke bab yang sama seperti saat meninggalkan meja (bukan ke bagian penutup)
        const go = () => scrollTo(0, ratio * (document.documentElement.scrollHeight - innerHeight))
        requestAnimationFrame(() => requestAnimationFrame(go))
      } else scrollTo(0, 0)
    } catch {
      /* abaikan */
    }
    onScroll()
    addEventListener('scroll', onScroll, { passive: true })
    addEventListener('resize', onScroll)
    return () => {
      removeEventListener('scroll', onScroll)
      removeEventListener('resize', onScroll)
    }
  }, [])

  useEffect(() => {
    document.documentElement.dataset.desk = night ? 'night' : 'day'
  }, [night])

  // Saat benda di-zoom: halaman tidak ikut ter-scroll (kamera diam).
  // Scroll diteruskan ke layar yang sedang dibuka (MacBook, iPad, iPhone).
  useEffect(() => {
    if (!focus) return
    const root = document.documentElement
    const prev = root.style.overflow
    root.style.overflow = 'hidden'
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      const box = document.querySelector<HTMLElement>('.desk-stage [data-scroll], .desk-stage .scr-scroll')
      box?.scrollBy({ top: e.deltaY, behavior: 'auto' })
    }
    addEventListener('wheel', onWheel, { passive: false })
    // Layar sentuh (iPad/iPhone): Safari tidak bisa menggulir isi layar yang dimiringkan 3D,
    // jadi geseran jari di atas layar perangkat digulir sendiri (plus luncuran setelah dilepas).
    let drag: { el: HTMLElement; y: number; k: number; v: number; t: number } | null = null
    let glide = 0
    const SEL = '[data-scroll], .scr-scroll'
    const onStart = (e: TouchEvent) => {
      cancelAnimationFrame(glide)
      const t = e.target as Element | null
      if (e.touches.length !== 1 || !t?.closest || t.closest('.idc-hold')) return
      const el = t.closest<HTMLElement>(SEL)
      if (!el || !el.closest('.desk-stage')) return
      const r = el.getBoundingClientRect()
      drag = { el, y: e.touches[0].clientY, k: el.clientHeight / Math.max(1, r.height), v: 0, t: performance.now() }
    }
    const onMove = (e: TouchEvent) => {
      if (!drag) return
      e.preventDefault()
      const y = e.touches[0].clientY
      const dy = (drag.y - y) * drag.k
      const now = performance.now()
      drag.v = dy / Math.max(1, now - drag.t)
      drag.t = now
      drag.y = y
      drag.el.scrollBy({ top: dy, behavior: 'instant' as ScrollBehavior })
    }
    const onEnd = () => {
      if (!drag) return
      const { el } = drag
      let v = drag.v * 16
      drag = null
      const step = () => {
        if (Math.abs(v) < 0.4) return
        el.scrollBy({ top: v, behavior: 'instant' as ScrollBehavior })
        v *= 0.94
        glide = requestAnimationFrame(step)
      }
      glide = requestAnimationFrame(step)
    }
    addEventListener('touchstart', onStart, { passive: true, capture: true })
    addEventListener('touchmove', onMove, { passive: false, capture: true })
    addEventListener('touchend', onEnd, { capture: true })
    addEventListener('touchcancel', onEnd, { capture: true })
    return () => {
      root.style.overflow = prev
      removeEventListener('wheel', onWheel)
      cancelAnimationFrame(glide)
      removeEventListener('touchstart', onStart, { capture: true })
      removeEventListener('touchmove', onMove, { capture: true })
      removeEventListener('touchend', onEnd, { capture: true })
      removeEventListener('touchcancel', onEnd, { capture: true })
    }
  }, [focus])

  // suara baru boleh jalan setelah interaksi pertama pengunjung.
  // Dipasang di banyak jenis event (Safari butuh click/touchend), dan terus dicoba
  // sampai audionya benar-benar jalan.
  useEffect(() => {
    // dipasang selamanya: tiap klik/tombol membangunkan suara yang dibekukan browser
    const evs = ['pointerdown', 'pointerup', 'click', 'touchend', 'keydown'] as const
    const wake = () => {
      if (unlockAudio()) started.current = true
      music.wake()
    }
    evs.forEach((ev) => addEventListener(ev, wake, true))
    document.addEventListener('visibilitychange', wakeOnVisible)
    addEventListener('pageshow', wakeOnVisible)
    addEventListener('focus', wakeOnVisible)
    // suara pembuka; kalau browser memblokir, ia diputar saat klik pertama
    prepareIntro()
    const t = setTimeout(playIntro, 0)
    return () => {
      clearTimeout(t)
      evs.forEach((ev) => removeEventListener(ev, wake, true))
      document.removeEventListener('visibilitychange', wakeOnVisible)
      removeEventListener('pageshow', wakeOnVisible)
      removeEventListener('focus', wakeOnVisible)
    }
  }, [])

  const exit = useCallback(() => {
    sfx.close()
    setFocus(null)
    setTool(null)
    setPicked(null)
    setHovered(null)
    document.body.style.cursor = ''
  }, [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      if (about) setAbout(false)
      else if (tool) setTool(null)
      else if (focus) exit()
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [about, tool, focus, exit])

  const select = useCallback(
    (k: ObjKey) => {
      setHovered(null)
      document.body.style.cursor = ''
      // mode edit: klik cuma memilih benda (diurus Movable), tidak membuka / zoom
      if (EDIT) return
      if (k === 'lamp') {
        sfx.lamp(!night)
        setShake((s) => ({ ...s, lamp: performance.now() }))
        setNight((n) => !n)
        return
      }
      if (k === 'clock') {
        sfx.alarm()
        navigator.vibrate?.([70, 60, 70, 180, 70, 60, 70])
        setShake((s) => ({ ...s, clock: performance.now() }))
        return
      }
      if (k === 'cactus') {
        sfx.pop()
        setShake((s) => ({ ...s, cactus: performance.now() }))
        return
      }
      if (k === 'idcard') return
      if (k === 'airpods') {
        // AirPods = pemutar musik: klik → musik mulai & kamera zoom, kontrol (sebelumnya/jeda/berikutnya) muncul di bawah
        if (!music.playing) {
          sfx.open()
          music.play()
          setMusicStarted(true)
        }
        if (webgl) {
          setFocus('airpods')
          return
        }
        // tanpa 3D: klik = putar/jeda
        if (music.playing && musicStarted) {
          sfx.close()
          music.pause()
          showTrack('Music paused')
        } else showTrack(`♪ ${TRACKS[music.index].title}`)
        return
      }
      if (isTool(k)) {
        sfx.click()
        setTool((t) => (t === k ? null : k))
        setFocus('notebook')
        return
      }
      if (k === 'laptop' && (!webgl || innerWidth < innerHeight)) {
        sfx.open()
        setAbout(true)
        return
      }
      if (!webgl) {
        if (k === 'ipad') navigate('/projects')
        if (k === 'cv') open(profile.cvUrl, '_blank')
        if (k === 'phone') open(profile.contacts.find((c) => c.label === 'WhatsApp')?.url, '_blank')
        return
      }
      if (k === 'cv') sfx.paper()
      else sfx.open()
      if (k !== 'notebook') setTool(null)
      setPicked(null)
      setFocus(k)
    },
    [reduced, webgl, night],
  )

  const live = focus && LIVE.includes(focus) ? focus : null
  // ajakan scroll baru muncul setelah meja tampil & kamera selesai meluncur (bukan di layar gelap saat memuat)
  const [cueReady, setCueReady] = useState(false)
  useEffect(() => {
    let t = 0
    const start = () => {
      setCueReady(false)
      clearTimeout(t)
      t = window.setTimeout(() => setCueReady(true), 3300)
    }
    addEventListener('desk:intro-start', start)
    addEventListener('desk:intro', start)
    return () => {
      clearTimeout(t)
      removeEventListener('desk:intro-start', start)
      removeEventListener('desk:intro', start)
    }
  }, [])
  const beatOpacity = (at: number) => (focus ? 0 : Math.max(0, 1 - Math.abs(scrolled - at) / (STEP * 0.45)))

  return (
    <div className={`desk-app${focus ? ' is-focus' : ''}${tool ? ' is-drawing' : ''}${EDIT ? ' is-edit' : ''}`}>
      {EDIT && <EditPanel />}
      <h1 className="sr-only">Ela — web developer & graphic designer. An interactive studio-desk portfolio.</h1>

      <div
        className="desk-stage"
        aria-hidden={about ? true : undefined}
        onPointerDown={(e) => {
          if (innerWidth < innerHeight && !focus) drag.current = { x: e.clientX, start: pan.current }
        }}
        onPointerMove={(e) => {
          if (!drag.current) return
          const dx = e.clientX - drag.current.x
          pan.current = Math.max(-42, Math.min(42, drag.current.start - dx * 0.18))
        }}
        onPointerUp={() => (drag.current = null)}
        onPointerCancel={() => (drag.current = null)}
      >
        {webgl ? (
          <Canvas
            shadows="soft"
            dpr={[1, 2]}
            camera={{ fov: FOV, near: 1, far: 3000, position: POSE_FRONT.pos }}
            gl={{ antialias: false, powerPreference: 'high-performance' }}
            onPointerMissed={() => {
              setHovered(null)
              // klik meleset saat memegang alat: cukup taruh alatnya, jangan keluar dari buku
              if (tool) {
                setTool(null)
                document.body.style.cursor = ''
                return
              }
              if (focus) exit()
            }}
          >
            <color attach="background" args={[night ? '#141820' : '#E9E3D8']} />
            <fog attach="fog" args={[night ? '#141820' : '#E9E3D8', 280, 760]} />
            <Suspense fallback={null}>
              <Desk3D
                progress={progress}
                pan={pan}
                musicOn={musicOn}
                focus={focus}
                night={night}
                reduced={reduced}
                lite={lite}
                hovered={hovered}
                setHovered={setHovered}
                onSelect={select}
                shake={shake}
                live={live}
                onExit={exit}
                onGo={(k) => {
                  setFocus(null)
                  setTimeout(() => select(k), 60)
                }}
                tool={tool}
                clearInk={0}
                calMonth={calMonth}
                events={events}
                onPickDate={(d) => {
                  sfx.click()
                  setPicked(d)
                }}
              />
            </Suspense>
          </Canvas>
        ) : (
          <div className="desk-fallback">
            <p>This browser can't show the 3D desk yet. Use the menu above to explore my work.</p>
          </div>
        )}
      </div>

      {/* teks cerita */}
      <div
        className="desk-story"
        aria-hidden={focus ? true : undefined}
        style={{ ['--scrim' as string]: String(Math.max(0, ...BEATS.slice(1).map((_, j) => beatOpacity((j + 1) * STEP)))) }}
      >
        {BEATS.map((b, i) => {
          const o = beatOpacity(i * STEP)
          // pembuka: tanpa teks besar biar meja kelihatan utuh, cuma ajakan scroll kecil di bawah
          if (i === 0)
            return (
              <section key={i} className="desk-intro-cue" style={{ opacity: cueReady ? o : 0, visibility: cueReady && o > 0.01 ? 'visible' : 'hidden' }}>
                <h2 className="sr-only">{b.big}</h2>
                <p className="sr-only">{b.small}</p>
                <span className="desk-scrollcue">Scroll to explore</span>
              </section>
            )
          return (
            <section key={i} className={`desk-beat ${b.side}`} style={{ opacity: o, transform: `translateY(${(1 - o) * 18}px)`, visibility: o > 0.01 ? 'visible' : 'hidden' }}>
              {b.tag && <span className="desk-beat-tag">{b.tag}</span>}
              <h2>{b.big}</h2>
              <p>{b.small}</p>
              {b.k && b.cta && (
                <button className="desk-beat-cta" tabIndex={o > 0.5 ? 0 : -1} onClick={() => select(b.k!)}>
                  {b.cta}
                </button>
              )}
              {b.k2 && b.cta2 && (
                <button className="desk-beat-cta ghost2" tabIndex={o > 0.5 ? 0 : -1} onClick={() => select(b.k2!)}>
                  {b.cta2}
                </button>
              )}
            </section>
          )
        })}
      </div>

      <header className={`desk-top${focus ? ' hide' : ''}${night ? ' night' : ''}`}>
        <nav aria-label="Isi meja" className="desk-nav">
          {(['laptop', 'ipad', 'cv', 'phone'] as const).map((k) => (
            <button key={k} onClick={() => select(k)}>
              {{ laptop: 'About', ipad: 'Projects', cv: 'Resume', phone: 'Contact' }[k]}
            </button>
          ))}
        </nav>
      </header>

      {AUDIO_DEBUG && <AudioDebug />}
      <RotateHint />
      <EntryGate />
      {/* penutup: latar blur + sapaan + sosmed + kembali ke awal */}
      <Outro show={scrolled > 0.93 && !focus} onTop={() => backToStart(reduced)} />


      {/* AirPods: kontrol musik */}
      {focus === 'airpods' && <MusicPanel />}

      {/* kalender: ganti bulan + info tanggal */}
      {focus === 'calendar' && (
        <CalendarDock
          month={calMonth}
          setMonth={(m) => {
            sfx.page()
            setPicked(null)
            setCalMonth(m)
          }}
          picked={picked}
          owner={owner}
        />
      )}

      <nav className="sr-only" aria-label="Everything on the desk">
        {(Object.keys(LABEL) as ObjKey[]).filter((k) => k !== 'idcard').map((k) => (
          <button key={k} onClick={() => select(k)}>{LABEL[k]}</button>
        ))}
      </nav>

      {about && <AboutPanel onClose={() => setAbout(false)} />}
      <TrackToast text={toast.text} at={toast.at} />

      <div className="desk-hint swipe hide">← drag the desk →</div>
      <div className="desk-scroll-space" aria-hidden="true" />
    </div>
  )
}

/**
 * Kembali ke awal tanpa melewati semua bab: layar memudar sebentar, halaman
 * langsung ke atas, lalu pembukaan diputar ulang seperti saat web pertama dibuka.
 */
function backToStart(reduced: boolean) {
  if (reduced) {
    scrollTo({ top: 0, behavior: 'instant' })
    return
  }
  const veil = document.createElement('div')
  veil.className = 'desk-veil'
  document.body.appendChild(veil)
  requestAnimationFrame(() => veil.classList.add('on'))
  setTimeout(() => {
    scrollTo({ top: 0, behavior: 'instant' })
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        dispatchEvent(new Event('desk:intro'))
        replayIntro()
        veil.classList.remove('on')
        setTimeout(() => veil.remove(), 900)
      }),
    )
  }, 420)
}

const AUDIO_DEBUG = typeof location !== 'undefined' && location.search.includes('debug-audio')

const SOCIAL: { label: string; key: string }[] = [
  { label: 'Email', key: 'gmail' },
  { label: 'WhatsApp', key: 'whatsapp' },
  { label: 'LinkedIn', key: 'linkedin' },
  { label: 'GitHub', key: 'github' },
  { label: 'Instagram', key: 'instagram' },
  { label: 'TikTok', key: 'tiktok' },
]

function SocialIcon({ k }: { k: string }) {
  const icon = (brandIcons as Record<string, { path: string }>)[k]
  if (icon) return <svg viewBox="0 0 24 24" aria-hidden="true"><path d={icon.path} /></svg>
  // LinkedIn: logo "in" sederhana
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M4.98 3.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5zM3 9.5h4V21H3zM9.5 9.5h3.8v1.6h.05c.53-1 1.83-2.05 3.77-2.05 4.03 0 4.78 2.65 4.78 6.1V21h-4v-5.1c0-1.22-.02-2.78-1.7-2.78-1.7 0-1.96 1.33-1.96 2.7V21h-4z" />
    </svg>
  )
}

/** Bagian penutup di akhir scroll: latar diburamkan, ucapan terima kasih, sosmed, kembali ke awal. */
function Outro({ show, onTop }: { show: boolean; onTop: () => void }) {
  return (
    <section className={`desk-outro${show ? ' on' : ''}`} aria-hidden={!show}>
      <div className="desk-outro-in">
        <h2>
          That&apos;s my <em>desk.</em>
        </h2>
        <p className="desk-outro-sub">Got a project, or just want to say hi? Find me here.</p>
        <ul className="desk-outro-social">
          {SOCIAL.map((s) => {
            const c = profile.contacts.find((x) => x.label === s.label)
            if (!c) return null
            return (
              <li key={s.label}>
                <a href={c.url} target={c.url.startsWith('mailto:') ? undefined : '_blank'} rel="noopener noreferrer" tabIndex={show ? 0 : -1} aria-label={`${s.label}: ${c.value}`}>
                  <SocialIcon k={s.key} />
                  <span>{s.label}</span>
                </a>
              </li>
            )
          })}
        </ul>
        <button className="desk-totop" tabIndex={show ? 0 : -1} onClick={onTop}>
          Back to the start
        </button>
      </div>
      {/* kredit suara (wajib oleh lisensi CC BY 4.0): kecil di paling bawah layar */}
      <p className="desk-outro-credit">
        Pour sound: “Water Glass Pour” by{' '}
        <a href="https://budgetpixel.com/sfx/water-glass-pour-10ccbe19" target="_blank" rel="noreferrer">BudgetPixel AI</a>, CC BY 4.0
      </p>
    </section>
  )
}

/** Ikon trackpad dengan dua jari yang mengusap ke bawah (ajakan scroll). */
/** Kotak kecil untuk melacak suara hilang: buka web dengan ?debug-audio */
function AudioDebug() {
  const [, tick] = useState(0)
  useEffect(() => {
    const id = setInterval(() => tick((n) => n + 1), 500)
    return () => clearInterval(id)
  }, [])
  const a = audioState()
  return (
    <div className="desk-adebug">
      <b>audio: {a.state}</b> · {a.time.toFixed(1)}s · {a.rate} Hz · latency {Math.round((a.base + a.out) * 1000)} ms
      <br />
      contexts {dbg.created} · rebuilds {dbg.rebuilds}
      {dbg.lines.map((l, i) => (
        <div key={i}>{l}</div>
      ))}
    </div>
  )
}

/** Kontrol musik saat AirPods di-zoom: gayanya sama dengan kontrol bulan di kalender. */
function MusicPanel() {
  useSyncExternalStore(music.subscribe, () => music.index * 2 + (music.playing ? 1 : 0))
  const t = TRACKS[music.index]
  return (
    <div className="desk-dock cal music">
      <div className="cal-nav">
        <button className="cal-arrow" onClick={() => (sfx.click(), music.prev())} aria-label="Previous track">←</button>
        <b>{t.title}</b>
        <button className="cal-arrow" onClick={() => (sfx.click(), music.next())} aria-label="Next track">→</button>
      </div>
      <button className="music-toggle" onClick={() => (music.playing ? (sfx.close(), music.pause()) : (sfx.open(), music.play()))}>
        {music.playing ? 'Pause' : 'Play'}
      </button>
      <span className="desk-dock-hint">
        {t.mood} · {music.index + 1}/{TRACKS.length}
      </span>
    </div>
  )
}

/** Nama lagu yang sedang diputar, tampil sebentar di bawah layar setelah AirPods diklik. */
function TrackToast({ text, at }: { text: string; at: number }) {
  const [show, setShow] = useState(false)
  useEffect(() => {
    if (!at) return
    setShow(true)
    const t = setTimeout(() => setShow(false), 2400)
    return () => clearTimeout(t)
  }, [at])
  return (
    <p className={`desk-track${show ? ' on' : ''}`} aria-live="polite">
      {text}
    </p>
  )
}

/**
 * Layar pembuka. Browser baru mengizinkan suara setelah pengunjung klik/ketuk,
 * jadi klik "Enter" ini sekaligus menyalakan musik pembuka dan memulai kamera.
 */
function EntryGate() {
  const [gone, setGone] = useState(hasEntered)
  const [leaving, setLeaving] = useState(false)
  const [ready, setReady] = useState(isDeskReady)
  const { active } = useProgress()
  useEffect(() => {
    if (ready) return
    const on = () => setReady(true)
    addEventListener('desk:ready', on)
    return () => removeEventListener('desk:ready', on)
  }, [ready])
  const loaded = ready && !active
  // angka 0–100% di bawah kaktus: naik pelan (± 1,6 dtk), berhenti di 92% kalau meja belum siap
  const [pct, setPct] = useState(0)
  const loadedRef = useRef(loaded)
  loadedRef.current = loaded
  useEffect(() => {
    if (gone) return
    let raf = 0
    let p = 0
    let last = performance.now()
    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000)
      last = now
      const cap = loadedRef.current ? 100 : 92
      p = Math.min(cap, p + dt * (100 / 1.6))
      setPct(Math.floor(p))
      if (p < 100) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [gone])
  const canEnter = loaded && pct >= 100
  // tombol Enter/spasi di keyboard juga bisa masuk (tanpa memaksa fokus yang memunculkan garis tepi)
  const goRef = useRef<() => void>(() => {})
  useEffect(() => {
    if (gone) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault()
        goRef.current()
      }
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [gone])
  // halaman dikunci di atas selama layar pembuka tampil
  useEffect(() => {
    if (gone) return
    document.documentElement.classList.add('desk-gated')
    scrollTo(0, 0)
    return () => document.documentElement.classList.remove('desk-gated')
  }, [gone])
  if (gone) return null
  const go = () => {
    if (!canEnter || leaving) return
    enter()
    setLeaving(true)
    document.documentElement.classList.remove('desk-gated')
    setTimeout(() => setGone(true), 1100)
  }
  goRef.current = go
  return (
    <div className={`desk-gate${leaving ? ' out' : ''}`} role="dialog" aria-modal="true" aria-label="Welcome">
      <div className="desk-gate-in">
        <h1 className="desk-gate-name">
          Hi, welcome to my <em>desk.</em>
        </h1>
        {/* selama memuat: kaktus kecil bergoyang; setelah siap: tombol Enter */}
        <div className="desk-gate-slot">
          {canEnter ? (
            <button className="desk-gate-enter" onClick={go}>
              Enter
            </button>
          ) : (
            <div className="desk-gate-load">
              <CactusLoader />
              <span className="desk-gate-pct">{pct}%</span>
            </div>
          )}
        </div>
      </div>
      <p className="desk-gate-credit">Design concept by {profile.name}</p>
    </div>
  )
}

/** Animasi memuat: kaktus berbunga (seperti kaktus di kalender meja) yang bergoyang pelan. */
function CactusLoader() {
  return (
    <svg className="desk-cactus" viewBox="0 0 48 60" width="46" height="58" role="img" aria-label="Loading">
      <g className="desk-cactus-plant">
        <path d="M18 31H13.5V23.5M30 27.5h4.5V20" fill="none" stroke="#6DAF6B" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
        <rect x="17.5" y="13" width="13" height="31" rx="6.5" fill="#6DAF6B" />
        <path d="M24 16v26M20.8 18v22M27.2 18v22" stroke="#86C384" strokeWidth="0.9" strokeLinecap="round" />
        <circle cx="21.6" cy="26.5" r="1.05" fill="#24321F" />
        <circle cx="26.4" cy="26.5" r="1.05" fill="#24321F" />
        <ellipse cx="20.2" cy="29.2" rx="1.3" ry="0.75" fill="#F39AB5" opacity="0.8" />
        <ellipse cx="27.8" cy="29.2" rx="1.3" ry="0.75" fill="#F39AB5" opacity="0.8" />
        <path d="M22.9 28.6q1.1 1 2.2 0" fill="none" stroke="#24321F" strokeWidth="0.8" strokeLinecap="round" />
        <g className="desk-cactus-flower">
          {[0, 72, 144, 216, 288].map((a) => (
            <circle key={a} cx={24 + 2.6 * Math.sin((a * Math.PI) / 180)} cy={11 - 2.6 * Math.cos((a * Math.PI) / 180)} r="2.2" fill="#F39AB5" />
          ))}
          <circle cx="24" cy="11" r="1.5" fill="#FFD36E" />
        </g>
      </g>
      <path d="M11 42.5h26a1.5 1.5 0 0 1 1.5 1.5v1.5a1.5 1.5 0 0 1-1.5 1.5H11a1.5 1.5 0 0 1-1.5-1.5V44a1.5 1.5 0 0 1 1.5-1.5z" fill="#D98A5F" />
      <path d="M12 47h24l-3 11H15z" fill="#C9774E" />
    </svg>
  )
}

/** Di HP posisi tegak: minta diputar ke mode landscape supaya meja tampil penuh seperti di laptop. */
function RotateHint() {
  return (
    <div className="desk-rotate" role="dialog" aria-modal="true" aria-label="Rotate your phone">
      <svg className="desk-rotate-phone" viewBox="0 0 64 64" width="72" height="72" aria-hidden="true">
        <rect x="20" y="8" width="24" height="48" rx="5" fill="none" stroke="currentColor" strokeWidth="2.4" />
        <rect x="28" y="12" width="8" height="2.6" rx="1.3" fill="currentColor" />
      </svg>
      <p className="desk-rotate-title">Rotate your phone</p>
      <p className="desk-rotate-sub">This desk is best explored in landscape.</p>
    </div>
  )
}

function CalendarDock({ month, setMonth, picked, owner }: { month: Date; setMonth: (d: Date) => void; picked: string | null; owner: boolean }) {
  const events = useEvents()
  const [title, setTitle] = useState('')
  const [kind, setKind] = useState<'deadline' | 'jadwal'>('deadline')
  const monthKey = `${month.getFullYear()}-${String(month.getMonth() + 1).padStart(2, '0')}`
  const inMonth = events.filter((e) => e.date.startsWith(monthKey))
  const day = picked ? events.filter((e) => e.date === picked) : []
  const label = picked ? new Date(picked + 'T00:00').toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }) : ''
  return (
    <div className="desk-dock cal">
      <div className="cal-nav">
        <button className="cal-arrow" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))} aria-label="Previous month">←</button>
        <b>{month.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}</b>
        <button className="cal-arrow" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))} aria-label="Next month">→</button>
      </div>
      {picked ? (
        <div className="cal-day">
          <b>{label}</b>
          {day.length ? (
            <ul>
              {day.map((e) => (
                <li key={e.id} className={e.kind}>
                  {owner ? e.title : e.kind === 'deadline' ? 'Ela has a deadline' : 'Ela has something on'}
                  {owner && <button onClick={() => removeEvent(e.id)} aria-label={`Delete ${e.title}`}>×</button>}
                </li>
              ))}
            </ul>
          ) : (
            <span className="desk-dock-hint">nothing here, Ela's free 🙂</span>
          )}
          {owner && (
            <form
              className="cal-add"
              onSubmit={(e) => {
                e.preventDefault()
                if (!title.trim()) return
                addEvent({ date: picked, title: title.trim(), kind })
                setTitle('')
              }}
            >
              <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="deadline / event…" aria-label="Event title" />
              <select value={kind} onChange={(e) => setKind(e.target.value as 'deadline' | 'jadwal')} aria-label="Type">
                <option value="deadline">Deadline</option>
                <option value="jadwal">Event</option>
              </select>
              <button className="cal-plus" type="submit">Add</button>
            </form>
          )}
        </div>
      ) : (
        <span className="desk-dock-hint">{inMonth.length ? `${inMonth.length} this month · ` : ''}Click a date to see the schedule</span>
      )}
    </div>
  )
}
