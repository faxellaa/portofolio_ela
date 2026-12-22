// Navigasi sederhana tanpa library: "/" = meja 3D, "/proyek" = folder proyek.
import { useSyncExternalStore } from 'react'

const subscribe = (f: () => void) => {
  addEventListener('popstate', f)
  return () => removeEventListener('popstate', f)
}

export function usePath() {
  return useSyncExternalStore(subscribe, () => location.pathname)
}

export function navigate(to: string, replace = false) {
  if (to === location.pathname) return
  if (replace) history.replaceState(null, '', to)
  else history.pushState(null, '', to)
  dispatchEvent(new PopStateEvent('popstate'))
  scrollTo(0, 0)
}
