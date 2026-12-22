import { useSyncExternalStore } from 'react'

/** Tema web di layar MacBook (terang / gelap), dipakai bersama oleh web yang hidup & tekstur layar dari jauh. */
const KEY = 'scr-theme'
let dark = (() => {
  try {
    return localStorage.getItem(KEY) === 'dark'
  } catch {
    return false
  }
})()
const subs = new Set<() => void>()

export const screenTheme = {
  dark: () => dark,
  toggle() {
    dark = !dark
    try {
      localStorage.setItem(KEY, dark ? 'dark' : 'light')
    } catch {
      /* abaikan */
    }
    subs.forEach((f) => f())
  },
  subscribe(f: () => void) {
    subs.add(f)
    return () => {
      subs.delete(f)
    }
  },
}

export const useScreenDark = () => useSyncExternalStore(screenTheme.subscribe, screenTheme.dark, () => false)
