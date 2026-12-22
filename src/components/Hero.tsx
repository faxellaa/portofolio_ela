import { usePrefs } from '../lib/prefs'
import { FloatingIcons } from './FloatingIcons'
import { MusicCard } from './MusicCard'
import { Reveal } from './Reveal'

export function Hero() {
  const { t } = usePrefs()

  return (
    <section id="home" className="hero container">
      <FloatingIcons />
      <div className="hero-text">
        <Reveal as="p" from="up" className="pill glass">
          <span className="pill-dot"><span /></span>
          {t.hero.status}
        </Reveal>
        <h1 className="display">
          <Reveal as="span" from="left" delay={100} className="line">{t.hero.line1}</Reveal>
          <Reveal as="span" from="right" delay={220} className="line serif accent-ink">{t.hero.line2}</Reveal>
          <Reveal as="span" from="left" delay={340} className="line">{t.hero.line3}</Reveal>
        </h1>
        <Reveal as="p" from="down" delay={460} className="lead">{t.hero.lead}</Reveal>
      </div>

      <div className="hero-visual">
        <div className="arch" aria-hidden="true">
          <span className="arch-sun" />
        </div>
        <img
          className="hero-photo rise r2"
          src="/images/web/ela-hero.png"
          alt="Ela memakai jas almamater biru, tangan bersedekap"
          width={933}
          height={1300}
          fetchPriority="high"
        />
        <div className="chip chip-tag glass float-2"><i className="sq sq-yellow" />Graphic design</div>
        <div className="chip chip-tag2 glass float-3"><i className="sq sq-blue" />UI/UX · Front-end</div>
        <MusicCard />
      </div>
    </section>
  )
}
