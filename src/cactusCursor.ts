// Kursor kaktus hati berbunga (terbalik: ujung hati di atas = titik klik). Benda yang bisa diklik → bunganya membesar & lebih terang.
// Benda 3D mengatur document.body.style.cursor ('pointer' / 'grab'), jadi itu ikut dibaca di sini.
const HOT = 'a, button, [role="button"], label, select, summary, [data-hot]'

export function installCactusCursor() {
  if (typeof window === 'undefined' || !matchMedia('(pointer: fine)').matches) return
  if (new URLSearchParams(location.search).has('edit')) return // mode edit tetap pakai kursor biasa (grab, dll.)
  const root = document.documentElement
  root.classList.add('cactus-cur')
  let target: Element | null = null
  let raf = 0
  const update = () => {
    raf = 0
    const body = document.body.style.cursor
    const native = body === 'grab' || body === 'grabbing'
    const hot = !native && (body === 'pointer' || !!target?.closest(HOT))
    root.classList.toggle('cur-hot', hot)
    root.classList.toggle('cur-native', native)
  }
  const schedule = () => {
    if (!raf) raf = requestAnimationFrame(update)
  }
  addEventListener('pointermove', (e) => {
    target = e.target as Element
    schedule()
  }, { passive: true })
  addEventListener('pointerdown', schedule, { passive: true })
  addEventListener('pointerup', schedule, { passive: true })
  // benda 3D mengubah kursor saat disorot: pantau perubahan style body
  new MutationObserver(schedule).observe(document.body, { attributes: true, attributeFilter: ['style'] })
}
