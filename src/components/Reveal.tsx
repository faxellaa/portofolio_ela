import { useEffect, useRef, useState, type ElementType, type ReactNode } from 'react'

type Direction = 'auto' | 'left' | 'right' | 'up' | 'down'
type Phase = 'below' | 'in' | 'above'

type Props = {
  children: ReactNode
  as?: ElementType
  delay?: number
  /** auto: naik/turun mengikuti arah scroll. Lainnya: selalu masuk dari sisi itu. */
  from?: Direction
  className?: string
  id?: string
}

/** Elemen masuk saat terlihat dan keluar lagi saat meninggalkan layar, ke arah scroll. */
export function Reveal({ children, as: Tag = 'div', delay = 0, from = 'auto', className = '', id }: Props) {
  const ref = useRef<HTMLElement>(null)
  const [phase, setPhase] = useState<Phase>(() => (typeof IntersectionObserver === 'undefined' ? 'in' : 'below'))

  useEffect(() => {
    const el = ref.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    const io = new IntersectionObserver(
      ([entry]) => {
        setPhase(entry.isIntersecting ? 'in' : entry.boundingClientRect.top < 0 ? 'above' : 'below')
      },
      { rootMargin: '0px 0px -8% 0px' },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [])

  const state = phase === 'in' ? 'is-in' : phase === 'above' ? 'is-above' : ''

  return (
    <Tag
      ref={ref}
      id={id}
      className={`reveal reveal-${from} ${state} ${className}`}
      style={{ '--d': `${delay}ms` }}
    >
      {children}
    </Tag>
  )
}
