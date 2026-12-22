import { useEffect, useRef, useState } from 'react'
import { usePrefs } from '../lib/prefs'
import type { Work } from '../data/works'
import { ArrowUpRight, ChevronLeft, ChevronRight, Close } from './Icons'

type Props = {
  items: Work[]
  index: number
  onChange: (i: number) => void
  onClose: () => void
}

function Media({ work }: { work: Work }) {
  const { t } = usePrefs()
  const [shot, setShot] = useState(0)
  const imgs = work.images ?? []
  if (imgs.length === 0) {
    return (
      <div className="lightbox-media" style={{ background: work.bg }}>
        <a className="btn btn-solid btn-lg" href={work.link} target="_blank" rel="noreferrer">
          {t.works.visit} <ArrowUpRight />
        </a>
      </div>
    )
  }
  return (
    <div className="lightbox-gallery">
      <div className="lightbox-media" style={{ background: work.bg }}>
        <img key={imgs[shot]} src={imgs[shot]} alt={`${work.title} ${shot + 1}`} />
      </div>
      {imgs.length > 1 && (
        <div className="lightbox-thumbs" role="tablist">
          {imgs.map((src, i) => (
            <button
              key={src}
              type="button"
              role="tab"
              aria-selected={i === shot}
              aria-label={`${work.title} ${i + 1}`}
              className={`lightbox-thumb ${i === shot ? 'is-active' : ''}`}
              style={{ background: work.bg }}
              onClick={() => setShot(i)}
            >
              <img src={src} alt="" loading="lazy" />
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

export function Lightbox({ items, index, onChange, onClose }: Props) {
  const { t, lang } = usePrefs()
  const closeRef = useRef<HTMLButtonElement>(null)
  const work = items[index]
  const go = (dir: 1 | -1) => onChange((index + dir + items.length) % items.length)

  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null
    closeRef.current?.focus()
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = ''
      prev?.focus()
    }
  }, [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
      if (e.key === 'ArrowRight') onChange((index + 1) % items.length)
      if (e.key === 'ArrowLeft') onChange((index - 1 + items.length) % items.length)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [index, items.length, onChange, onClose])

  if (!work) return null

  return (
    <div className="lightbox" role="dialog" aria-modal="true" aria-label={work.title} onClick={onClose}>
      <div className="lightbox-panel glass" onClick={(e) => e.stopPropagation()} key={work.id}>
        <Media work={work} />
        <div className="lightbox-info">
          <div>
            <span className="eyebrow accent-ink">{t.categories[work.category]} · {work.year}</span>
            <h3>{work.title}</h3>
            <p className="muted">{work.desc[lang]}</p>
          </div>
          <div className="lightbox-actions">
            {work.link && work.images?.length && (
              <a className="btn btn-glass glass" href={work.link} target="_blank" rel="noreferrer">
                {t.works.visit} <ArrowUpRight />
              </a>
            )}
            <button type="button" className="icon-btn icon-btn-lg glass" aria-label={t.works.prev} onClick={() => go(-1)}><ChevronLeft /></button>
            <span className="counter">{index + 1} / {items.length}</span>
            <button type="button" className="icon-btn icon-btn-lg glass" aria-label={t.works.next} onClick={() => go(1)}><ChevronRight /></button>
          </div>
        </div>
        <button ref={closeRef} type="button" className="icon-btn lightbox-close solid" aria-label={t.works.close} onClick={onClose}>
          <Close />
        </button>
      </div>
    </div>
  )
}
