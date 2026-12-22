import { useEffect, useRef, useState } from 'react'
import { profile } from '../data/profile'
import { navigate } from '../router'
import { sfx } from './sound'

/** Lebar & tinggi layar dalam px. Dengan distanceFactor 10: 1156px = 28,9 cm (lebar layar MacBook Air M2). */
export const SCREEN_PX = { w: 1172, h: 762 }

function useClock() {
  const [t, setT] = useState(() => new Date())
  useEffect(() => {
    const id = setInterval(() => setT(new Date()), 15000)
    return () => clearInterval(id)
  }, [])
  // format jam seperti macOS: "Wed 23 Dec 01.58"
  const p = Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Asia/Jakarta' })
      .formatToParts(t)
      .map((x) => [x.type, x.value]),
  )
  return `${p.weekday} ${p.day} ${p.month} ${p.hour}.${p.minute}`
}

/* ikon-ikon kecil bar menu & Safari (SVG sederhana, garis putih) */
const I = {
  apple: (
    <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
      <path
        fill="currentColor"
        d="M11.2 8.5c0-1.5 1.2-2.2 1.3-2.3-.7-1-1.8-1.2-2.2-1.2-.9-.1-1.8.6-2.3.6s-1.2-.5-2-.5C4.9 5.1 3.9 5.7 3.4 6.7c-1.1 1.9-.3 4.7.8 6.2.5.7 1.1 1.6 1.9 1.5.8 0 1-.5 2-.5s1.2.5 2 .5c.8 0 1.3-.8 1.8-1.5.6-.8.8-1.6.8-1.6s-1.5-.6-1.5-2.3zM9.8 4c.4-.5.7-1.2.6-1.9-.6 0-1.3.4-1.8.9-.4.4-.7 1.1-.6 1.8.7.1 1.3-.3 1.8-.8z"
      />
    </svg>
  ),
  cloud: (
    <svg viewBox="0 0 20 14" width="17" height="12" aria-hidden="true">
      <path fill="currentColor" d="M5.2 13.2h10a3.6 3.6 0 0 0 .5-7.2A5.4 5.4 0 0 0 5.4 4.7 4.3 4.3 0 0 0 5.2 13.2z" />
    </svg>
  ),
  battery: (
    <svg viewBox="0 0 28 14" width="25" height="12" aria-hidden="true">
      <rect x="1" y="1.5" width="22" height="11" rx="3.2" fill="none" stroke="currentColor" strokeOpacity="0.55" strokeWidth="1.2" />
      <rect x="2.8" y="3.3" width="14" height="7.4" rx="1.6" fill="currentColor" />
      <path d="M24.6 5.2v3.6c.9-.3 1.4-1 1.4-1.8s-.5-1.5-1.4-1.8z" fill="currentColor" fillOpacity="0.55" />
    </svg>
  ),
  wifi: (
    <svg viewBox="0 0 18 14" width="16" height="12" aria-hidden="true">
      <path fill="currentColor" d="M9 12.8l2.1-2.5a3.3 3.3 0 0 0-4.2 0L9 12.8zM4.9 7.9l1.2 1.4a4.6 4.6 0 0 1 5.8 0l1.2-1.4a6.4 6.4 0 0 0-8.2 0zM2 4.5l1.2 1.4a8.9 8.9 0 0 1 11.6 0L16 4.5a10.8 10.8 0 0 0-14 0z" />
    </svg>
  ),
  control: (
    <svg viewBox="0 0 18 14" width="16" height="12" aria-hidden="true">
      <rect x="1" y="1" width="16" height="5" rx="2.5" fill="none" stroke="currentColor" strokeWidth="1.3" />
      <circle cx="5" cy="3.5" r="1.5" fill="currentColor" />
      <rect x="1" y="8" width="16" height="5" rx="2.5" fill="none" stroke="currentColor" strokeWidth="1.3" />
      <circle cx="13" cy="10.5" r="1.5" fill="currentColor" />
    </svg>
  ),
  sidebar: (
    <svg viewBox="0 0 20 16" width="19" height="15" aria-hidden="true">
      <rect x="1.5" y="1.5" width="17" height="13" rx="3" fill="none" stroke="currentColor" strokeWidth="1.4" />
      <path d="M7.5 1.5v13" stroke="currentColor" strokeWidth="1.4" />
      <path d="M3.6 5h2M3.6 7.5h2M3.6 10h2" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round" />
    </svg>
  ),
  chevDown: (
    <svg viewBox="0 0 10 6" width="9" height="6" aria-hidden="true">
      <path d="M1 1l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ),
  back: (
    <svg viewBox="0 0 10 16" width="9" height="15" aria-hidden="true">
      <path d="M8 1.5L2 8l6 6.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ),
  fwd: (
    <svg viewBox="0 0 10 16" width="9" height="15" aria-hidden="true">
      <path d="M2 1.5L8 8l-6 6.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ),
  reader: (
    <svg viewBox="0 0 16 12" width="14" height="11" aria-hidden="true">
      <path d="M1 1.5h14M1 6h14M1 10.5h9" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  ),
  lock: (
    <svg viewBox="0 0 12 14" width="10" height="12" aria-hidden="true">
      <rect x="1.5" y="6" width="9" height="7" rx="1.6" fill="currentColor" />
      <path d="M3.5 6V4.3a2.5 2.5 0 0 1 5 0V6" fill="none" stroke="currentColor" strokeWidth="1.4" />
    </svg>
  ),
  reload: (
    <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
      <path d="M13.2 8.6A5.3 5.3 0 1 1 11.6 4" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M12.6 1.4v3.3H9.3" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ),
  share: (
    <svg viewBox="0 0 16 20" width="14" height="18" aria-hidden="true">
      <path d="M8 12.5V1.8M4.6 5L8 1.6 11.4 5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M5.5 8H3.6A1.6 1.6 0 0 0 2 9.6v7.3a1.6 1.6 0 0 0 1.6 1.6h8.8a1.6 1.6 0 0 0 1.6-1.6V9.6A1.6 1.6 0 0 0 12.4 8h-1.9" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  ),
  plus: (
    <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
      <path d="M8 2v12M2 8h12" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  ),
  tabs: (
    <svg viewBox="0 0 18 18" width="16" height="16" aria-hidden="true">
      <rect x="1.5" y="4.5" width="12" height="12" rx="2.6" fill="none" stroke="currentColor" strokeWidth="1.4" />
      <path d="M4.5 1.5h9.4a2.6 2.6 0 0 1 2.6 2.6v9.4" fill="none" stroke="currentColor" strokeWidth="1.4" />
    </svg>
  ),
}

/**
 * Halaman web yang tampil DI LAYAR MacBook saat laptop diklik.
 * Bisa di-scroll seperti web sungguhan: hero → tentang aku → skill → pengalaman.
 */
/** "Hire me" membuka email (untuk kerja sama / lowongan); WhatsApp khusus order jasa. */
const HIRE_MAIL = `mailto:${profile.email}?subject=${encodeURIComponent('Work inquiry via your portfolio')}&body=${encodeURIComponent(
  'Hi Ela,\n\nI found your portfolio and would like to talk about:\n\n- Role / project:\n- Timeline:\n- Company / contact:\n\nThanks!',
)}`

/** Buka folder proyek (halaman Finder, sama seperti dari iPad). */
function openProjects() {
  try {
    sessionStorage.setItem('desk-return', 'top')
  } catch {
    /* abaikan */
  }
  navigate('/projects')
}

/**
 * Lanyard + ID card yang bisa ditarik: kartu tergantung dari ujung atas tali (bandul),
 * diseret = tali ikut miring & sedikit melar, dilepas = berayun balik dengan pegas lalu diam.
 */
function IdRig({ children }: { children: React.ReactNode }) {
  const rig = useRef<HTMLDivElement>(null)
  const card = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const r = rig.current
    const c = card.current
    if (!r || !c) return
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
    const st = { th: 0, thv: 0, s: 0, sv: 0, tilt: 0, drag: null as null | { x: number; y: number; L: number; k: number }, last: 0, raf: 0, px: 0, py: 0 }
    const apply = () => {
      r.style.transform = `rotate(${st.th}rad)`
      r.style.setProperty('--stretch', `${st.s}px`)
      c.style.transform = `rotate(${st.tilt}rad)`
      // kilau plastik ikut bergeser saat kartu miring
      c.style.setProperty('--gx', `${50 + st.th * 140}%`)
    }
    const tick = (now: number) => {
      const dt = Math.min(0.033, (now - (st.last || now)) / 1000)
      st.last = now
      if (!st.drag) {
        // pegas teredam: tali kembali tegak & tidak melar lagi
        st.thv += (-30 * st.th - 2.6 * st.thv) * dt
        st.th += st.thv * dt
        st.sv += (-260 * st.s - 16 * st.sv) * dt
        st.s += st.sv * dt
      }
      // kartu sedikit tertinggal dari tali (terasa ada berat)
      st.tilt += (-st.thv * 0.08 - st.tilt) * Math.min(1, dt * 10)
      apply()
      const still = !st.drag && Math.abs(st.th) < 0.0008 && Math.abs(st.thv) < 0.002 && Math.abs(st.s) < 0.05 && Math.abs(st.sv) < 0.05
      if (still) {
        st.th = st.thv = st.s = st.sv = st.tilt = 0
        apply()
        r.classList.remove('is-live')
        st.raf = 0
        st.last = 0
        return
      }
      st.raf = requestAnimationFrame(tick)
    }
    const start = () => {
      r.classList.add('is-live')
      if (!st.raf) st.raf = requestAnimationFrame(tick)
    }
    const down = (e: PointerEvent) => {
      if (e.button !== 0) return
      e.preventDefault()
      e.stopPropagation()
      c.setPointerCapture(e.pointerId)
      const b = r.getBoundingClientRect()
      // skala layar (Html 3D diperkecil): ubah jarak layar → px lokal
      const k = r.offsetWidth / Math.max(1, b.width)
      st.drag = { x: e.clientX, y: e.clientY, L: (e.clientY - b.top) * k, k }
      st.px = st.th
      st.py = st.s
      r.classList.add('is-held')
      start()
    }
    const move = (e: PointerEvent) => {
      const d = st.drag
      if (!d) return
      const dx = (e.clientX - d.x) * d.k
      const dy = (e.clientY - d.y) * d.k
      const th = Math.max(-1.1, Math.min(1.1, Math.atan2(dx, d.L + Math.max(0, dy))))
      // tali bisa melar sedikit saat ditarik ke bawah (makin jauh makin berat)
      const s = dy > 0 ? 70 * (1 - Math.exp(-dy / 90)) : Math.max(-6, dy * 0.1)
      st.thv = (th - st.th) * 30
      st.sv = (s - st.s) * 30
      st.th = th
      st.s = s
      if (reduce) {
        st.thv = 0
        st.sv = 0
      }
    }
    const up = () => {
      if (!st.drag) return
      st.drag = null
      r.classList.remove('is-held')
      sfxClack()
    }
    c.addEventListener('pointerdown', down)
    c.addEventListener('pointermove', move)
    c.addEventListener('pointerup', up)
    c.addEventListener('pointercancel', up)
    return () => {
      cancelAnimationFrame(st.raf)
      c.removeEventListener('pointerdown', down)
      c.removeEventListener('pointermove', move)
      c.removeEventListener('pointerup', up)
      c.removeEventListener('pointercancel', up)
    }
  }, [])
  return (
    <div className="idc-rig" ref={rig}>
      <div className="idc-strap" aria-hidden="true" />
      <div className="idc-clip" aria-hidden="true"><i /></div>
      <div className="idc-swing">
        <div className="idc-hold" ref={card} title="Drag me">
          {children}
        </div>
      </div>
    </div>
  )
}

/** bunyi klik kecil saat kartu dilepas */
function sfxClack() {
  try {
    sfx.clack()
  } catch {
    /* abaikan */
  }
}

/** tema web di layar MacBook: terang / gelap (disimpan di browser) */
function useScreenTheme() {
  const [dark, setDark] = useState(() => {
    try {
      return localStorage.getItem('scr-theme') === 'dark'
    } catch {
      return false
    }
  })
  const toggle = () =>
    setDark((d) => {
      try {
        localStorage.setItem('scr-theme', d ? 'light' : 'dark')
      } catch {
        /* abaikan */
      }
      return !d
    })
  return [dark, toggle] as const
}

export function ScreenSite({ onGo }: { onExit?: () => void; onGo: (k: 'ipad' | 'phone' | 'cv') => void }) {
  const box = useRef<HTMLDivElement>(null)
  // gulir di dalam layar saja (bukan halaman), supaya kamera tidak ikut bergerak
  const jump = (id: string) => {
    const el = box.current?.querySelector<HTMLElement>(`#${id}`)
    if (el && box.current) box.current.scrollTo({ top: el.offsetTop - 8, behavior: 'smooth' })
  }
  const clock = useClock()
  const [dark, toggleTheme] = useScreenTheme()
  return (
    <div className={dark ? 'scr is-dark' : 'scr'} style={{ width: SCREEN_PX.w, height: SCREEN_PX.h }}>
      {/* bar menu macOS (mode gelap, di atas wallpaper) */}
      <div className="scr-menubar" aria-hidden="true">
        <i className="scr-notch" />
        <span className="scr-menu-l">
          {I.apple}
          <b>Safari</b>
          <span>File</span>
          <span>Edit</span>
          <span>View</span>
          <span>History</span>
          <span>Bookmarks</span>
          <span>Window</span>
          <span>Help</span>
        </span>
        <span className="scr-menu-r">
          <span className="scr-wx">{I.cloud}24°C</span>
          {I.battery}
          {I.wifi}
          {I.control}
          <span>{clock}</span>
        </span>
      </div>
      {/* toolbar Safari */}
      <div className="scr-safari" aria-hidden="true">
        <span className="scr-lights"><i /><i /><i /></span>
        <span className="scr-pill scr-sb">{I.sidebar}{I.chevDown}</span>
        <span className="scr-pill scr-nav">{I.back}<i className="scr-sep" /><em>{I.fwd}</em></span>
        <span className="scr-url">
          <span className="scr-url-l">{I.reader}</span>
          <span className="scr-url-t">{I.lock}portofolioela.vercel.app</span>
          <span className="scr-url-r">{I.reload}</span>
        </span>
        <span className="scr-pill scr-act">{I.share}{I.plus}{I.tabs}</span>
      </div>
      <header className="scr-bar">
        <b>my portfolio</b>
        <nav>
          <button onClick={() => jump('scr-tentang')}>About</button>
          <button onClick={() => jump('scr-skill')}>Skills</button>
          <button onClick={() => jump('scr-pengalaman')}>Experience</button>
          <button onClick={() => onGo('ipad')}>Projects</button>
          <button onClick={() => onGo('cv')}>Resume</button>
          <button className="scr-theme" onClick={toggleTheme} aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'} title={dark ? 'Light mode' : 'Dark mode'}>
            <svg className="sun" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
              <circle cx="12" cy="12" r="4.2" fill="none" stroke="currentColor" strokeWidth="1.8" />
              <path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
            <svg className="moon" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
              <path d="M19.5 14.6A7.8 7.8 0 0 1 9.4 4.5a7.8 7.8 0 1 0 10.1 10.1z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
            </svg>
          </button>
        </nav>
      </header>

      <div className="scr-scroll" ref={box}>
        <section className="scr-hero">
          <div>
            <span className="desk-badge"><i />Open for freelance work</span>
            <h1>Hi, I&apos;m Ela.<br />I build websites<br />&amp; design.</h1>
            <p>Web developer &amp; graphic designer studying Informatics Engineering at UMP. Need a website or a design? Let&apos;s talk.</p>
            <div className="scr-actions">
              <button className="desk-btn" onClick={openProjects}>See projects</button>
              <button className="desk-btn ghost" onClick={() => onGo('phone')}>Order now</button>
            </div>
            <p className="scr-hint">scroll this screen ↓</p>
          </div>
          {/* ID card di lanyard, menggantikan foto kotak */}
          <div className="idc-wrap" aria-label="Ela's ID card">
            <IdRig>
              <div className="idc-holder">
                <span className="idc-slot" aria-hidden="true" />
                <div className="idc-card">
                  <span className="idc-corner tr" aria-hidden="true" />
                  <span className="idc-corner bl" aria-hidden="true" />
                  <div className="idc-brand">
                    <b className="idc-logo">e</b>
                    <div>
                      <strong>ELA.STUDIO</strong>
                      <small>Design · Code · Craft</small>
                    </div>
                  </div>
                  <div className="idc-photo"><img src="/images/web/ela.jpg" alt="Photo of Ela" draggable={false} /></div>
                  <h3>Nur Laela Khusniarti</h3>
                  <span className="idc-rule" aria-hidden="true" />
                  <p className="idc-role">Web Developer &amp; Graphic Designer</p>
                  <div className="idc-meta">
                    <div><small>BASED IN</small><b>Purwokerto, ID</b></div>
                    <div><small>STATUS</small><b className="idc-open">● Available</b></div>
                  </div>
                  <div className="idc-foot">Let&apos;s build something great</div>
                </div>
                <span className="idc-glare" aria-hidden="true" />
              </div>
            </IdRig>
          </div>
        </section>

        <section id="scr-tentang" className="scr-sec">
          <p className="desk-eyebrow">About me</p>
          <h2>{profile.name}</h2>
          <p className="scr-lead">
            Most people call me Ela. I&apos;m an Informatics Engineering student at {profile.education.school}. I take websites from
            design all the way to launch, and I create graphic design for brands, events, and content. Almost every week I design for
            real needs with real deadlines.
          </p>
          <div className="desk-offer scr-offer">
            <div style={{ background: '#CFE3F7' }}><b>Websites</b><span>Profiles, landing pages, small web apps</span></div>
            <div style={{ background: '#FFE9A3' }}><b>Graphic design</b><span>Posters, IG feeds, apparel, lanyards</span></div>
          </div>
        </section>

        <section id="scr-skill" className="scr-sec">
          <p className="desk-eyebrow">Skills &amp; tools</p>
          <div className="scr-skill">
            {(['code', 'design', 'video'] as const).map((group) => (
              <div key={group}>
                <h3>{group === 'code' ? 'Web development' : group === 'design' ? 'Graphic design' : 'Video'}</h3>
                <ul className="desk-chips">
                  {profile.tools
                    .filter((t) => t.group === group)
                    .map((t) => (
                      <li key={t.name}>
                        {t.logo && <img src={t.logo} alt="" width={20} height={20} />}
                        {t.name}
                      </li>
                    ))}
                </ul>
              </div>
            ))}
          </div>
        </section>

        <section id="scr-pengalaman" className="scr-sec">
          <p className="desk-eyebrow">Experience</p>
          <ol className="desk-timeline scr-timeline">
            {profile.experience.map((x) => (
              <li key={x.role + x.org}>
                <span>{x.start}{x.end && x.end !== x.start ? `–${x.end}` : ''}</span>
                <b>{x.role}</b>
                <em>{x.org}</em>
              </li>
            ))}
            <li>
              <span>{profile.education.start}–present</span>
              <b>{profile.education.degree}</b>
              <em>{profile.education.school}</em>
            </li>
          </ol>
        </section>

        <section className="scr-sec scr-end">
          <h2>Let&apos;s make something together.</h2>
          <div className="scr-actions">
            <a className="desk-btn" href={HIRE_MAIL}>Hire me →</a>
            <button className="desk-btn ghost" onClick={() => onGo('cv')}>View resume</button>
          </div>
          <p className="scr-hint">
            Quick order for editing, design or a website?{' '}
            <button className="scr-link" onClick={() => onGo('phone')}>Chat on WhatsApp →</button>
          </p>
        </section>
      </div>
    </div>
  )
}
