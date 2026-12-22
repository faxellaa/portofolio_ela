import { useEffect, useRef, useState, type PointerEvent as RPointerEvent } from 'react'
import { sfx } from './sound'

const PAGES = ['/cv/hal-1.jpg', '/cv/hal-2.jpg']

/** Jepitan kertas segitiga (seperti paper clip kawat). */
function PaperClip() {
  return (
    <svg className="cvv-clip" viewBox="0 0 40 92" aria-hidden="true">
      <defs>
        <linearGradient id="clipg" x1="0" x2="1">
          <stop offset="0" stopColor="#8d939b" />
          <stop offset="0.45" stopColor="#f4f6f8" />
          <stop offset="1" stopColor="#9aa1a9" />
        </linearGradient>
      </defs>
      <path d="M12 88 L4 10 Q3 3 9 4 Q14 5 16 12 L33 72 Q35 80 28 80 Q22 80 21 73 L13 30" fill="none" stroke="rgba(0,0,0,.25)" strokeWidth="4.6" strokeLinecap="round" strokeLinejoin="round" transform="translate(1.5 2)" />
      <path d="M12 88 L4 10 Q3 3 9 4 Q14 5 16 12 L33 72 Q35 80 28 80 Q22 80 21 73 L13 30" fill="none" stroke="url(#clipg)" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

/**
 * CV asli Ela: dua lembar kertas ditarik keluar dari amplop lalu berdiri,
 * dijepit paper clip di ujung. Klik kertas / panah untuk membalik ke lembar berikutnya.
 */
export function CvViewer({ onClose }: { onClose: () => void }) {
  const [phase, setPhase] = useState<'in' | 'open' | 'out'>('in')
  const [front, setFront] = useState(0)
  const [flipping, setFlipping] = useState(false)
  const stage = useRef<HTMLDivElement>(null)
  const tilt = useRef<HTMLDivElement>(null)

  useEffect(() => {
    // gambar CV di-decode dulu supaya animasi masuk mulus (tidak tersendat saat gambar besar dimuat)
    let alive = true
    const ready = Promise.all(
      PAGES.map((src) => {
        const im = new Image()
        im.src = src
        return im.decode().catch(() => {})
      }),
    )
    const timeout = new Promise((r) => setTimeout(r, 450))
    void Promise.race([ready, timeout]).then(() => {
      if (!alive) return
      sfx.paperOut()
      requestAnimationFrame(() => alive && setPhase('open'))
      stage.current?.focus({ preventScroll: true })
    })
    return () => {
      alive = false
    }
  }, [])

  const close = () => {
    if (phase === 'out') return
    sfx.paperIn()
    setPhase('out')
    setTimeout(onClose, 640)
  }
  const flip = () => {
    if (flipping || phase !== 'open') return
    sfx.flip()
    // lembar depan diangkat, digeser ke samping, lalu diselipkan ke belakang;
    // lembar belakang maju ke depan. Kelas animasi dilepas setelah selesai.
    setFlipping(true)
    setTimeout(() => {
      setFront((f) => 1 - f)
      setFlipping(false)
    }, 820)
  }
  // kertas sedikit mengikuti arah kursor (terasa dipegang)
  const onMove = (e: RPointerEvent) => {
    const el = tilt.current
    if (!el || e.pointerType !== 'mouse') return
    const r = el.getBoundingClientRect()
    const x = (e.clientX - r.left) / r.width - 0.5
    const y = (e.clientY - r.top) / r.height - 0.5
    el.style.setProperty('--ry', `${x * 7}deg`)
    el.style.setProperty('--rx', `${-y * 5}deg`)
  }
  const onLeave = () => {
    tilt.current?.style.setProperty('--ry', '0deg')
    tilt.current?.style.setProperty('--rx', '0deg')
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopImmediatePropagation()
        close()
      }
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        e.stopImmediatePropagation()
        flip()
      }
    }
    addEventListener('keydown', onKey, true)
    return () => removeEventListener('keydown', onKey, true)
  })

  return (
    <div className={`cvv ${phase}`} role="dialog" aria-modal="true" aria-label="CV Nur Laela Khusniarti" onClick={close}>
      <div className="cvv-stage" ref={stage} tabIndex={-1} onClick={(e) => e.stopPropagation()} onPointerMove={onMove} onPointerLeave={onLeave}>
        <div className="cvv-tilt" ref={tilt}>
        <div className="cvv-stack">
          {PAGES.map((src, i) => {
            const isFront = i === front
            return (
              <button
                key={src}
                className={`cvv-sheet ${isFront ? 'front' : 'back'}${flipping ? (isFront ? ' to-back' : ' to-front') : ''}`}
                onClick={flip}
                aria-label={isFront ? `Page ${i + 1} of 2, click to flip` : `Page ${i + 1}`}
                tabIndex={isFront ? 0 : -1}
              >
                <img src={src} alt={`Resume page ${i + 1}`} draggable={false} />
                <i className="cvv-shade" aria-hidden="true" />
              </button>
            )
          })}
          <PaperClip />
        </div>
        </div>
      </div>
    </div>
  )
}
