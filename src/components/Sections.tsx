import type { CSSProperties } from 'react'
import { usePrefs } from '../lib/prefs'
import { profile } from '../data/profile'
import { brandIcons } from '../data/brandIcons'
import { ArrowUpRight, Banner, Code, Globe, Shirt, User } from './Icons'
import { Reveal } from './Reveal'

const YEAR = new Date().getFullYear()
const serviceIcons = [Globe, Shirt, Banner, Code]
const serviceTones = ['blue', 'yellow', 'blue', 'yellow']

export function Services() {
  const { t } = usePrefs()
  return (
    <section id="layanan" className="section container">
      <Reveal from="left">
        <h2 className="h2">
          {t.services.title1} <span className="serif">{t.services.title2}</span>
        </h2>
      </Reveal>
      <div className="services">
        {t.services.items.map((s, i) => {
          const Icon = serviceIcons[i]
          return (
            <Reveal key={s.title} delay={i * 80} className="service glass lift">
              <span className={`service-icon tone-${serviceTones[i]}`}><Icon /></span>
              <h3>{s.title}</h3>
              <p className="muted">{s.desc}</p>
            </Reveal>
          )
        })}
      </div>
    </section>
  )
}

export function About() {
  const { t } = usePrefs()
  return (
    <section id="tentang" className="section container about">
      <Reveal from="left" className="about-pic">
        <div className="about-frame">
          <img src="/images/web/ela.jpg" alt="Ela berpose membentuk hati dengan tangan" loading="lazy" width={1000} height={1000} />
        </div>
        <span className="about-caption glass float-1 serif">{t.about.caption}</span>
      </Reveal>
      <div>
        <Reveal from="right">
          <h2 className="h2">
            {t.about.title1} <span className="serif">{t.about.title2}</span>
          </h2>
          <p className="lead">{t.about.body}</p>
        </Reveal>
        <Reveal from="right" delay={100} className="timeline glass">
          {profile.experience.map((e) => (
            <div key={e.role} className="timeline-row">
              <div>
                <strong>{e.role}</strong>
                <span className="muted small">{e.org}</span>
              </div>
              <span className="muted small strong period">{e.end === e.start ? e.start : `${e.start}–${e.end ?? t.about.present}`}</span>
            </div>
          ))}
        </Reveal>
        <Reveal from="right" delay={180} className="facts">
          <div className="fact tone-blue">
            <span className="eyebrow">{t.about.education}</span>
            <strong>{profile.education.degree}</strong>
            <span className="small">{profile.education.school} · {profile.education.start}–{t.about.present}</span>
          </div>
          <div className="fact tone-yellow">
            <span className="eyebrow">{t.about.achievement}</span>
            <strong>{t.about.achievementTitle}</strong>
            <span className="small">{t.about.achievementDesc}</span>
          </div>
          <div className="fact fact-glass glass">
            <span className="eyebrow">{t.about.certificate}</span>
            <strong>{t.about.certificateTitle}</strong>
            <span className="small muted">{t.about.certificateDesc}</span>
          </div>
        </Reveal>
      </div>
    </section>
  )
}

export function Contact() {
  const { t } = usePrefs()
  return (
    <section id="kontak" className="section container">
      <Reveal className="cta glass">
        <span className="blob blob-blue cta-blob-1" aria-hidden="true" />
        <span className="blob blob-yellow cta-blob-2" aria-hidden="true" />
        <div className="cta-inner">
          <h2 className="display cta-title">
            {t.contact.title1}
            <br />
            <span className="serif">{t.contact.title2}</span>
          </h2>
          <p className="lead">{t.contact.lead}</p>
          <ul className="contact-grid">
            {profile.contacts.map((c, i) => {
              const icon = c.icon ? brandIcons[c.icon] : undefined
              const style = { '--brand': icon && icon.hex !== '#181717' && icon.hex !== '#000000' ? icon.hex : 'var(--ink)' } as CSSProperties
              const external = c.url.startsWith('http')
              return (
                <Reveal as="li" key={c.label} delay={i * 60}>
                  <a className="contact-card" href={c.url} style={style} target={external ? '_blank' : undefined} rel={external ? 'noreferrer' : undefined}>
                    <span className="contact-icon">
                      {icon ? (
                        <svg viewBox="0 0 24 24" aria-hidden="true"><path d={icon.path} /></svg>
                      ) : (
                        <User />
                      )}
                    </span>
                    <span className="contact-text">
                      <span className="eyebrow">{c.label}</span>
                      <span className="contact-value">{c.value}</span>
                    </span>
                    <span className="contact-go" aria-hidden="true"><ArrowUpRight size={14} /></span>
                  </a>
                </Reveal>
              )
            })}
          </ul>
        </div>
      </Reveal>
    </section>
  )
}

export function Footer() {
  const { t } = usePrefs()
  return (
    <footer className="container footer">
      <span>© {YEAR} {profile.name}</span>
      <span>{t.footer}</span>
    </footer>
  )
}
