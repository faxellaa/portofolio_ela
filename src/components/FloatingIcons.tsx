import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react'

type Spec = { key: string; logo: string; x: number; y: number; size: number; rot: number; delay: number }

// x dan y dalam persen dari area hero. Ubah angka di sini untuk memindah posisi awal.
const specs: Spec[] = [
  { key: 'figma', logo: '/logos/icon-figma.svg', x: 47, y: 9, size: 68, rot: -12, delay: 0 },
  { key: 'vscode', logo: '/logos/icon-vscode.svg', x: 91, y: 12, size: 60, rot: 10, delay: -1.5 },
  { key: 'react', logo: '/logos/icon-react.svg', x: 6, y: 80, size: 64, rot: 8, delay: -3 },
  { key: 'typescript', logo: '/logos/icon-typescript.svg', x: 53, y: 86, size: 54, rot: -8, delay: -2 },
  { key: 'javascript', logo: '/logos/icon-javascript.svg', x: 60, y: 42, size: 50, rot: 14, delay: -4 },
  { key: 'html', logo: '/logos/icon-html5.svg', x: 94, y: 60, size: 56, rot: -10, delay: -1 },
  { key: 'css', logo: '/logos/icon-css3.svg', x: 72, y: 5, size: 48, rot: 6, delay: -2.5 },
  { key: 'canva', logo: '/logos/icon-canva.svg', x: 30, y: 92, size: 58, rot: -6, delay: -3.5 },
]

type Body = { x: number; y: number; vx: number; vy: number; r: number }

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n))
const FRICTION = 0.93
const BOUNCE = 0.7
const MAX_SPEED = 40

export function FloatingIcons() {
  const layer = useRef<HTMLDivElement>(null)
  const els = useRef<(HTMLDivElement | null)[]>([])
  const bodies = useRef<Body[]>([])
  const area = useRef({ w: 0, h: 0 })
  const drag = useRef<{ i: number; id: number; ox: number; oy: number } | null>(null)
  const raf = useRef(0)
  const [shown, setShown] = useState(() => window.scrollY > 40)
  const [dragging, setDragging] = useState<number | null>(null)

  // Ikon baru muncul setelah halaman di-scroll.
  useEffect(() => {
    if (shown) return
    const onScroll = () => {
      if (window.scrollY > 40) {
        setShown(true)
        window.removeEventListener('scroll', onScroll)
      }
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [shown])

  const apply = () => {
    bodies.current.forEach((b, i) => {
      const el = els.current[i]
      if (el) el.style.transform = `translate3d(${b.x}px, ${b.y}px, 0)`
    })
  }

  const collide = () => {
    const bs = bodies.current
    const held = drag.current?.i
    for (let pass = 0; pass < 3; pass++) {
      for (let i = 0; i < bs.length; i++) {
        for (let j = i + 1; j < bs.length; j++) {
          const a = bs[i]
          const b = bs[j]
          const dx = b.x - a.x
          const dy = b.y - a.y
          const d = Math.hypot(dx, dy) || 0.001
          const min = a.r + b.r
          if (d >= min) continue
          const nx = dx / d
          const ny = dy / d
          const overlap = min - d
          // ikon yang sedang digeser tidak bisa terdorong
          const ia = i === held ? 0 : 1
          const ib = j === held ? 0 : 1
          const total = ia + ib
          a.x -= (nx * overlap * ia) / total
          a.y -= (ny * overlap * ia) / total
          b.x += (nx * overlap * ib) / total
          b.y += (ny * overlap * ib) / total
          const approach = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny
          if (approach > 0) {
            const impulse = (approach * (1 + BOUNCE)) / total
            a.vx -= impulse * ia * nx
            a.vy -= impulse * ia * ny
            b.vx += impulse * ib * nx
            b.vy += impulse * ib * ny
          }
        }
      }
    }
  }

  const step = () => {
    const bs = bodies.current
    const { w, h } = area.current
    const held = drag.current?.i
    bs.forEach((b, i) => {
      if (i === held) {
        b.vx *= 0.8
        b.vy *= 0.8
        return
      }
      b.x += b.vx
      b.y += b.vy
      b.vx = Math.abs(b.vx) < 0.05 ? 0 : b.vx * FRICTION
      b.vy = Math.abs(b.vy) < 0.05 ? 0 : b.vy * FRICTION
    })
    collide()
    bs.forEach((b) => {
      if (b.x < b.r) { b.x = b.r; b.vx = Math.abs(b.vx) * BOUNCE }
      if (b.x > w - b.r) { b.x = w - b.r; b.vx = -Math.abs(b.vx) * BOUNCE }
      if (b.y < b.r) { b.y = b.r; b.vy = Math.abs(b.vy) * BOUNCE }
      if (b.y > h - b.r) { b.y = h - b.r; b.vy = -Math.abs(b.vy) * BOUNCE }
    })
    apply()
    const active = drag.current !== null || bs.some((b) => b.vx !== 0 || b.vy !== 0)
    raf.current = active ? requestAnimationFrame(step) : 0
  }

  const kick = () => {
    if (!raf.current) raf.current = requestAnimationFrame(step)
  }

  // Posisi awal dari persen, lalu menyesuaikan saat ukuran hero berubah.
  useEffect(() => {
    const node = layer.current
    if (!node) return
    const ro = new ResizeObserver(() => {
      const w = node.clientWidth
      const h = node.clientHeight
      if (!w || !h) return
      const prev = area.current
      if (bodies.current.length === 0) {
        bodies.current = specs.map((s, i) => ({
          x: (s.x / 100) * w,
          y: (s.y / 100) * h,
          vx: 0,
          vy: 0,
          r: (els.current[i]?.offsetWidth ?? s.size) / 2,
        }))
      } else {
        bodies.current.forEach((b, i) => {
          b.x = (b.x / prev.w) * w
          b.y = (b.y / prev.h) * h
          b.r = (els.current[i]?.offsetWidth ?? b.r * 2) / 2
        })
      }
      area.current = { w, h }
      apply()
    })
    ro.observe(node)
    return () => {
      ro.disconnect()
      cancelAnimationFrame(raf.current)
      raf.current = 0
    }
  }, [])

  const onDown = (i: number) => (e: PointerEvent<HTMLDivElement>) => {
    const rect = layer.current?.getBoundingClientRect()
    const b = bodies.current[i]
    if (!rect || !b) return
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = { i, id: e.pointerId, ox: e.clientX - rect.left - b.x, oy: e.clientY - rect.top - b.y }
    b.vx = 0
    b.vy = 0
    setDragging(i)
    kick()
  }

  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current
    const rect = layer.current?.getBoundingClientRect()
    if (!d || d.id !== e.pointerId || !rect) return
    const b = bodies.current[d.i]
    const { w, h } = area.current
    const nx = clamp(e.clientX - rect.left - d.ox, b.r, w - b.r)
    const ny = clamp(e.clientY - rect.top - d.oy, b.r, h - b.r)
    b.vx = clamp(0.5 * b.vx + 0.5 * (nx - b.x), -MAX_SPEED, MAX_SPEED)
    b.vy = clamp(0.5 * b.vy + 0.5 * (ny - b.y), -MAX_SPEED, MAX_SPEED)
    b.x = nx
    b.y = ny
    kick()
  }

  const onUp = () => {
    drag.current = null
    setDragging(null)
    kick()
  }

  return (
    <div className={`floaters ${shown ? 'is-in' : ''}`} ref={layer} aria-hidden="true">
      {specs.map((s, i) => {
        const style = {
          '--size': `${s.size}px`,
          '--rot': `${s.rot}deg`,
          '--delay': `${s.delay}s`,
          '--in': `${i * 90}ms`,
        } as CSSProperties
        return (
          <div
            key={s.key}
            ref={(el) => { els.current[i] = el }}
            className={`floater ${dragging === i ? 'is-dragging' : ''}`}
            style={style}
            onPointerDown={onDown(i)}
            onPointerMove={onMove}
            onPointerUp={onUp}
            onPointerCancel={onUp}
          >
            <span className="floater-pop">
              <span className="floater-body">
                <img src={s.logo} alt="" draggable={false} />
              </span>
            </span>
          </div>
        )
      })}
    </div>
  )
}
