import { profile } from '../data/profile'

/**
 * Panel cadangan "Tentang aku": dipakai di HP posisi tegak (layar MacBook
 * terlalu kecil untuk dibaca) dan di browser tanpa dukungan 3D.
 */
export function AboutPanel({ onClose }: { onClose: () => void }) {
  return (
    <div className="desk-panel-wrap" role="presentation" onClick={onClose}>
      <section className="desk-panel" role="dialog" aria-modal="true" aria-label="About me" onClick={(e) => e.stopPropagation()}>
        <header className="desk-panel-head">
          <h2>About me</h2>
          <button className="desk-btn ghost" onClick={onClose} autoFocus>
            ← Back
          </button>
        </header>
        <div className="desk-panel-body desk-about">
          <div className="desk-card desk-intro">
            <img src="/images/web/ela.jpg" alt="Photo of Ela" className="desk-photo" />
            <span className="desk-badge"><i />Open for freelance work</span>
            <h3>Hi, I&apos;m Ela.</h3>
            <p>
              {profile.name}, an Informatics Engineering student at UMP. I take websites from design all the way to launch, and I
              create graphic design for brands, events, and content. Need a website or a design? Let&apos;s talk.
            </p>
          </div>
          <div className="desk-card">
            <p className="desk-eyebrow">Skills & tools</p>
            {(['code', 'design', 'video'] as const).map((group) => (
              <div key={group} className="desk-skill-group">
                <h4>{group === 'code' ? 'Web development' : group === 'design' ? 'Graphic design' : 'Video'}</h4>
                <ul className="desk-chips">
                  {profile.tools
                    .filter((t) => t.group === group)
                    .map((t) => (
                      <li key={t.name}>
                        {t.logo && <img src={t.logo} alt="" width={18} height={18} />}
                        {t.name}
                      </li>
                    ))}
                </ul>
              </div>
            ))}
          </div>
          <div className="desk-card">
            <p className="desk-eyebrow">Experience</p>
            <ol className="desk-timeline">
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
          </div>
        </div>
      </section>
    </div>
  )
}
