import { useEffect, useRef, useState } from 'react'
import { profile } from '../data/profile'
import { navigate } from '../router'

/** Lebar & tinggi layar dalam px. Dengan distanceFactor 10: 1156px = 28,9 cm (lebar layar MacBook Air M2). */
export const SCREEN_PX = { w: 1172, h: 762 }

function useClock() {
  const [t, setT] = useState(() => new Date())
  useEffect(() => {
    const id = setInterval(() => setT(new Date()), 15000)
    return () => clearInterval(id)
  }, [])
  return t.toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta' }).replace('.', ':')
}

/**
 * Halaman web yang tampil DI LAYAR MacBook saat laptop diklik.
 * Bisa di-scroll seperti web sungguhan: hero → tentang aku → skill → pengalaman.
 */
/** "Hire me" membuka email (untuk kerja sama / lowongan); WhatsApp khusus order jasa. */
const HIRE_MAIL = `mailto:${profile.email}?subject=${encodeURIComponent('Work inquiry via ela.studio')}&body=${encodeURIComponent(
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

export function ScreenSite({ onGo }: { onExit?: () => void; onGo: (k: 'ipad' | 'phone' | 'cv') => void }) {
  const box = useRef<HTMLDivElement>(null)
  // gulir di dalam layar saja (bukan halaman), supaya kamera tidak ikut bergerak
  const jump = (id: string) => {
    const el = box.current?.querySelector<HTMLElement>(`#${id}`)
    if (el && box.current) box.current.scrollTo({ top: el.offsetTop - 8, behavior: 'smooth' })
  }
  const clock = useClock()
  return (
    <div className="scr" style={{ width: SCREEN_PX.w, height: SCREEN_PX.h }}>
      <div className="scr-menubar" aria-hidden="true">
        <i className="scr-notch" />
        <span className="scr-menu-l"><b>Safari</b><span>File</span><span>Edit</span><span>View</span><span>History</span><span>Window</span></span>
        <span className="scr-menu-r"><span>{clock}</span></span>
      </div>
      <header className="scr-bar">
        <b>ela.studio</b>
        <nav>
          <button onClick={() => jump('scr-tentang')}>About</button>
          <button onClick={() => jump('scr-skill')}>Skills</button>
          <button onClick={() => jump('scr-pengalaman')}>Experience</button>
          <button onClick={() => onGo('ipad')}>Projects</button>
          <button onClick={() => onGo('cv')}>Resume</button>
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
            <div className="idc-strap" aria-hidden="true" />
            <div className="idc-clip" aria-hidden="true"><i /></div>
            <div className="idc-swing">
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
                  <div className="idc-photo"><img src="/images/web/ela.jpg" alt="Photo of Ela" /></div>
                  <h3>Nur Laela Khusniarti</h3>
                  <span className="idc-rule" aria-hidden="true" />
                  <p className="idc-role">Web Developer &amp; Graphic Designer</p>
                  <div className="idc-meta">
                    <div><small>BASED IN</small><b>Purwokerto, ID</b></div>
                    <div><small>STATUS</small><b className="idc-open">● Available</b></div>
                  </div>
                  <div className="idc-foot">Let&apos;s build something great</div>
                </div>
              </div>
            </div>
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
