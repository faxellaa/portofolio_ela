import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { usePrefs } from '../lib/prefs'
import { works, type Category, type Work } from '../data/works'
import { ChevronLeft, ChevronRight } from './Icons'
import { Lightbox } from './Lightbox'
import { Reveal } from './Reveal'

type Filter = 'all' | Category
const filters: Filter[] = ['all', 'apparel', 'event', 'publication', 'social', 'digital', 'app']

export function Works() {
  const { t } = usePrefs()
  const [filter, setFilter] = useState<Filter>('all')
  const [active, setActive] = useState<number | null>(null)
  const [expanded, setExpanded] = useState(false)
  const [edges, setEdges] = useState({ start: true, end: false })
  const track = useRef<HTMLDivElement>(null)

  const list = useMemo(() => (filter === 'all' ? works : works.filter((w) => w.category === filter)), [filter])

  const updateEdges = () => {
    const el = track.current
    if (!el) return
    setEdges({ start: el.scrollLeft < 8, end: el.scrollLeft + el.clientWidth > el.scrollWidth - 8 })
  }

  useEffect(() => {
    track.current?.scrollTo({ left: 0, behavior: 'smooth' })
    const id = window.setTimeout(updateEdges, 400)
    return () => window.clearTimeout(id)
  }, [filter])

  const step = (dir: 1 | -1) => {
    const el = track.current
    if (!el) return
    const card = el.querySelector<HTMLElement>('.tile')
    const amount = card ? card.offsetWidth + 20 : el.clientWidth * 0.8
    el.scrollBy({ left: dir * amount, behavior: 'smooth' })
  }

  return (
    <section id="karya" className="section works">
      <Reveal from="left" className="container works-head">
        <div>
          <h2 className="h2">
            {t.works.title1} <span className="serif">{t.works.title2}</span>
          </h2>
          <p className="hint">{expanded ? t.works.hint : t.works.hintFan}</p>
        </div>
        <div className="works-controls">
          <div className="tabs glass" role="tablist" aria-label="Kategori karya">
            {filters.map((f) => (
              <button
                key={f}
                type="button"
                role="tab"
                aria-selected={filter === f}
                className={`tab ${filter === f ? 'is-active' : ''}`}
                onClick={() => setFilter(f)}
              >
                {t.categories[f]}
              </button>
            ))}
          </div>
          {expanded && (
            <div className="arrows">
              <button type="button" className="icon-btn icon-btn-lg glass" aria-label={t.works.prev} disabled={edges.start} onClick={() => step(-1)}>
                <ChevronLeft />
              </button>
              <button type="button" className="icon-btn icon-btn-lg solid" aria-label={t.works.next} disabled={edges.end} onClick={() => step(1)}>
                <ChevronRight />
              </button>
            </div>
          )}
        </div>
      </Reveal>

      {expanded ? (
        <div className="track" ref={track} onScroll={updateEdges}>
          {list.length === 0 && <p className="muted">{t.works.empty}</p>}
          {list.map((w, i) => (
            <Tile key={w.id} work={w} categoryLabel={t.categories[w.category]} label={`${t.works.open}: ${w.title}`} onClick={() => setActive(i)} />
          ))}
          <div className="track-end" aria-hidden="true" />
        </div>
      ) : (
        <Fan list={list.slice(0, 7)} categories={t.categories} label={t.works.expand} empty={t.works.empty} onExpand={() => setExpanded(true)} />
      )}

      {active !== null && (
        <Lightbox
          items={list}
          index={active}
          onChange={setActive}
          onClose={() => setActive(null)}
        />
      )}
    </section>
  )
}

type TileProps = {
  work: Work
  categoryLabel: string
  label: string
  onClick: () => void
  style?: CSSProperties
  className?: string
}

function Tile({ work, categoryLabel, label, onClick, style, className = '' }: TileProps) {
  const { t } = usePrefs()
  const count = work.images?.length ?? 0
  return (
    <button type="button" className={`tile ${className}`} style={style} aria-label={label} onClick={onClick}>
      <span className="folder-back" aria-hidden="true" />
      <FolderDocs work={work} />
      <span className="folder-front">
        <span className="tile-meta">
          <span className="eyebrow">{categoryLabel} · {work.year}</span>
          <strong>{work.title}</strong>
        </span>
        {count > 1 && <span className="tile-count">{count} {t.works.designs}</span>}
      </span>
    </button>
  )
}

const docPoses = [
  { r: 0, x: 0 },
  { r: -7, x: -6 },
  { r: 7, x: 6 },
]

function FolderDocs({ work }: { work: Work }) {
  const imgs = (work.images ?? []).slice(0, 3)
  const docs = imgs.length > 0 ? imgs : [null]
  return (
    <span className="folder-docs">
      {docs
        .map((src, i) => ({ src, pose: docPoses[i] }))
        .reverse()
        .map(({ src, pose }) => (
          <span
            key={src ?? 'mock'}
            className="folder-doc"
            style={{ background: work.bg, '--r': `${pose.r}deg`, '--x': `${pose.x}%` } as CSSProperties}
          >
            {src ? (
              <img
                src={src}
                alt=""
                loading="lazy"
                decoding="async"
                style={{ objectFit: work.fit ?? 'cover', objectPosition: work.position ?? 'center' }}
              />
            ) : (
              <span className="browser-mock" aria-hidden="true">
                <span className="browser-bar"><i /><i /><i /><span>{work.link?.replace('https://', '')}</span></span>
                <span className="browser-body">
                  <span className="serif">{work.title.split(' ').slice(0, 2).join(' ')}</span>
                  <span className="browser-lines"><i /><i /><i /></span>
                </span>
              </span>
            )}
          </span>
        ))}
    </span>
  )
}

type FanProps = {
  list: Work[]
  categories: Record<Filter, string>
  label: string
  empty: string
  onExpand: () => void
}

function Fan({ list, categories, label, empty, onExpand }: FanProps) {
  if (list.length === 0) return <p className="muted container">{empty}</p>
  const center = Math.floor((list.length - 1) / 2)
  return (
    <div className="fan" role="group" aria-label={label}>
      {list.map((w, i) => {
        const o = i - center
        const style = { '--o': o, '--ay': Math.abs(o), zIndex: 10 - Math.abs(o) } as CSSProperties
        return (
          <Tile
            key={w.id}
            work={w}
            categoryLabel={categories[w.category]}
            label={`${label}: ${w.title}`}
            onClick={onExpand}
            className={`fan-card ${o > 0 ? 'is-right' : ''}`}
            style={style}
          />
        )
      })}
    </div>
  )
}
