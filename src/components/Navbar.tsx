import { useEffect, useState } from 'react'
import { usePrefs } from '../lib/prefs'
import { profile } from '../data/profile'
import { Close, Download, Menu, Moon, Sun } from './Icons'

const links = [
  { href: '#karya', key: 'work' },
  { href: '#layanan', key: 'services' },
  { href: '#tentang', key: 'about' },
  { href: '#kontak', key: 'contact' },
] as const

export function Navbar() {
  const { t, lang, setLang, theme, toggleTheme } = usePrefs()
  const [open, setOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  return (
    <header className={`nav-wrap ${scrolled ? 'is-scrolled' : ''}`}>
      <div className="nav glass">
        <a href="#home" className="brand" aria-label="Ela portofolio, ke atas">
          ela<span className="serif">portofolio</span>
        </a>

        <nav className="nav-links" aria-label="Navigasi utama">
          {links.map((l) => (
            <a key={l.href} href={l.href} className="nav-link">
              {t.nav[l.key]}
            </a>
          ))}
        </nav>

        <div className="nav-actions">
          <div className="seg" role="group" aria-label="Bahasa">
            <span className="seg-knob" style={{ transform: `translateX(${lang === 'en' ? 100 : 0}%)` }} />
            <button type="button" aria-pressed={lang === 'id'} onClick={() => setLang('id')}>ID</button>
            <button type="button" aria-pressed={lang === 'en'} onClick={() => setLang('en')}>EN</button>
          </div>

          <button type="button" className="icon-btn" aria-label={t.themeToggle} onClick={toggleTheme}>
            <span className="swap" key={theme}>{theme === 'dark' ? <Sun /> : <Moon />}</span>
          </button>

          <a href={profile.cvUrl} className="btn btn-solid btn-sm shine cv-btn" aria-label={t.cv} download={profile.cvUrl !== '#' ? true : undefined}>
            <span className="cv-text">{t.cv}</span>
            <Download />
          </a>

          <button
            type="button"
            className="icon-btn menu-btn"
            aria-label={open ? t.menuClose : t.menuOpen}
            aria-expanded={open}
            aria-controls="mobile-menu"
            onClick={() => setOpen((v) => !v)}
          >
            {open ? <Close /> : <Menu />}
          </button>
        </div>
      </div>

      <nav id="mobile-menu" className={`mobile-menu glass ${open ? 'is-open' : ''}`} aria-label="Menu" hidden={!open}>
        {links.map((l, i) => (
          <a key={l.href} href={l.href} onClick={() => setOpen(false)} style={{ transitionDelay: `${i * 40}ms` }}>
            {t.nav[l.key]}
          </a>
        ))}
      </nav>
    </header>
  )
}
