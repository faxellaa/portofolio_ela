// Layar pembuka: kamera & musik baru mulai setelah pengunjung menekan "Enter".
// Disimpan di tingkat modul, jadi saat kembali dari /projects (tanpa muat ulang) tidak muncul lagi.
import { EDIT } from './layout'

let entered = EDIT
export const hasEntered = () => entered
export function enter() {
  if (entered) return
  entered = true
  dispatchEvent(new Event('desk:enter'))
}

/** Adegan 3D sudah tergambar (frame pertama). */
let ready = false
export const isDeskReady = () => ready
export function setDeskReady() {
  if (ready) return
  ready = true
  dispatchEvent(new Event('desk:ready'))
}
