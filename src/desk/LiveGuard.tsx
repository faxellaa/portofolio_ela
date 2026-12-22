import type { ReactNode, SyntheticEvent } from 'react'

const stop = (e: SyntheticEvent) => e.stopPropagation()

/**
 * Layar hidup (MacBook, iPad, iPhone) ada di atas kanvas 3D. Tanpa penahan ini,
 * klik di layar ikut "tembus" ke adegan 3D dan dianggap klik di luar, jadi zoom-nya keluar.
 */
export function LiveGuard({ children }: { children: ReactNode }) {
  return (
    <div onPointerDown={stop} onPointerUp={stop} onPointerMove={stop} onClick={stop} onWheel={stop} onTouchStart={stop}>
      {children}
    </div>
  )
}
