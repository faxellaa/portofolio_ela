import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import { Environment, Html } from '@react-three/drei'
import { Bloom, EffectComposer, N8AO, Noise, ToneMapping, Vignette } from '@react-three/postprocessing'
import { BlendFunction, ToneMappingMode, type BloomEffect, type VignetteEffect } from 'postprocessing'
import * as THREE from 'three'
import { FOCUS, FOV, LABEL, NEED_HALF_HFOV_DEG, OBJ, mid, POSE_FRONT, POSE_TOP, isTool, type ObjKey, type Pose, type ToolKey, type V3 } from './scene'
import { canvasTexture, cover, img, roundRect, wrapText } from './textures'
import { works } from '../data/works'
import { profile } from '../data/profile'
import { LiveGuard } from './LiveGuard'
import type { DeskEvent } from './store'
import { LaptopOnStand } from './Laptop'
import { ScreenSite } from './ScreenSite'
import { Ipad } from './Ipad'
import { IpadScreen } from './IpadScreen'
import { PhoneOnStand } from './Phone'
import { PhoneChat } from './PhoneChat'
import { AirPods } from './AirPods'
import { CvEnvelope } from './CvEnvelope'
import { Cactus, Lamp, LedClock, MatchaGlass } from './Decor'
import { NotebookSet, PencilHolder } from './Notebook'
import { Board } from './Board'
import { Calendar3D } from './Calendar3D'
import { Room, WallPlates } from './Room'
import { ChargerCable, MagSafePlug, WallAdapter } from './Charger'
import { AirDust } from './Dust'
import { hasEntered, setDeskReady } from './entry'
import { EDIT, ZERO, layout, movOf, useLayout, type MovKey } from './layout'
import { EditController, EditGuides, Movable } from './Movable'
import { MAC_ICONS, drawMacIcon } from './macIcons'
import { useScreenDark } from './screenTheme'
import { PlantLeft, PlantRight } from './Plants'

const NAVY = '#1B2A4A'
const deg = THREE.MathUtils.degToRad

export type DeskProps = {
  progress: React.MutableRefObject<number>
  pan: React.MutableRefObject<number>
  musicOn: boolean
  focus: ObjKey | null
  night: boolean
  reduced: boolean
  lite: boolean
  hovered: ObjKey | null
  setHovered: (k: ObjKey | null) => void
  onSelect: (k: ObjKey) => void
  shake: { clock: number; cactus: number; lamp: number }
  live: ObjKey | null
  onExit: () => void
  onGo: (k: 'ipad' | 'phone' | 'cv') => void
  tool: ToolKey | null
  clearInk: number
  calMonth: Date
  events: DeskEvent[]
  onPickDate: (d: string) => void
}

/* ------------------------------------------------------------ kamera */
export function isPortrait(aspect: number) {
  return aspect < 1
}
function fitDistance(aspect: number) {
  const halfV = deg(FOV / 2)
  const halfH = Math.atan(Math.tan(halfV) * aspect)
  const need = deg(isPortrait(aspect) ? 21 : NEED_HALF_HFOV_DEG)
  return Math.max(1, Math.tan(need) / Math.tan(halfH))
}
function scaled(p: Pose, k: number): Pose {
  return { pos: p.pos.map((v, i) => p.target[i] + (v - p.target[i]) * k) as V3, target: p.target }
}
const smooth = (t: number) => t * t * (3 - 2 * t)

/**
 * Jalur kamera saat scroll: tiap "bab" mendatangi satu benda dengan fungsinya.
 * Urutannya sama dengan BEATS di DeskApp.
 */
export const STORY: Pose[] = [
  POSE_FRONT, // pembuka
  { pos: [58, 30, 64], target: [70, 20, 24] }, // MacBook · tentang aku
  { pos: [40, 27, 58], target: [33, 20, 2] }, // papan + lampu hias + jam
  { pos: [30, 20, 46], target: [40, 3, 16] }, // AirPods · musik (dekat jam)
  { pos: [27.5, 34, 79], target: [22.5, 0, 43] }, // amplop CV
  { pos: [39.8, 30, 74], target: [46.8, 0, 50] }, // iPad · proyek
  { pos: [104, 32, 82], target: [101, 0, 54] }, // buku catatan
  { pos: [108, 20, 60], target: [102, 11, 31] }, // iPhone · order
  { pos: [136, 38, 80], target: [120, 15, 22] }, // kalender + lampu
  POSE_TOP, // tampak atas
]
/** Benda tiap bab (supaya kamera ikut kalau bendanya kamu geser di mode edit). */
const STORY_KEYS: (MovKey | null)[] = [null, 'laptop', 'board', 'airpods', 'cv', 'ipad', 'notebook', 'phone', 'calendar', null]
/** Sudut kamera mode edit: seluruh meja kelihatan dari depan-atas. */
const EDIT_POSE: Pose = { pos: [70, 96, 118], target: [70, 2, 30] }

function CameraRig({ progress, pan, focus, reduced }: Pick<DeskProps, 'progress' | 'pan' | 'focus' | 'reduced'>) {
  const { camera, size: view } = useThree()
  const look = useRef(new THREE.Vector3(...POSE_FRONT.target))
  const want = useMemo(() => ({ pos: new THREE.Vector3(), target: new THREE.Vector3() }), [])
  // waktu mulai pembukaan: diisi di frame pertama setelah adegan siap (bukan saat komponen dibuat)
  const intro = useRef(0)
  const introSent = useRef(false)
  const readySent = useRef(false)
  const shift = useRef(0)
  const curves = useMemo(() => {
    const mk = (k: number) => {
      const poses = STORY.map((p, i) => {
        const sp = scaled(p, i === 0 ? k : i === STORY.length - 1 ? Math.max(1, k * 0.92) : Math.max(1, Math.pow(k, 0.6)))
        const o = STORY_KEYS[i] ? layout.get(STORY_KEYS[i]!) : ZERO
        return { pos: [sp.pos[0] + o.x, sp.pos[1] + o.y, sp.pos[2] + o.z] as V3, target: [sp.target[0] + o.x, sp.target[1] + o.y, sp.target[2] + o.z] as V3 }
      })
      return {
        pos: new THREE.CatmullRomCurve3(poses.map((p) => new THREE.Vector3(...p.pos)), false, 'centripetal'),
        target: new THREE.CatmullRomCurve3(poses.map((p) => new THREE.Vector3(...p.target)), false, 'centripetal'),
      }
    }
    return mk
  }, [])
  const cache = useRef<{ k: number; v: number; c: ReturnType<typeof curves> } | null>(null)
  // "Back to the start": putar ulang pembukaan (kamera langsung ke awal, tidak melewati semua bab)
  useEffect(() => {
    const replay = () => {
      intro.current = 0
    }
    addEventListener('desk:intro', replay)
    return () => removeEventListener('desk:intro', replay)
  }, [])
  useFrame((_, dt) => {
    // frame pertama tergambar → layar pembuka boleh menampilkan tombol Enter
    if (!readySent.current) {
      readySent.current = true
      setDeskReady()
    }
    // sebelum "Enter": kamera menunggu di posisi awal (jauh), pembukaan belum dimulai
    let first = false
    if (!hasEntered()) {
      first = true
      intro.current = performance.now()
      introSent.current = false
    } else if (intro.current === 0 || !introSent.current) {
      first = intro.current === 0
      intro.current = performance.now()
      introSent.current = true
      dispatchEvent(new Event('desk:intro-start'))
    }
    const aspect = view.width / view.height
    const k = fitDistance(aspect)
    const lv = layout.version()
    if (!cache.current || Math.abs(cache.current.k - k) > 0.001 || cache.current.v !== lv) cache.current = { k, v: lv, c: curves(k) }
    const c = cache.current.c
    // HP tegak: CV di-zoom sampai lebar kertasnya pas layar supaya tulisannya terbaca
    const base = focus && !EDIT ? FOCUS[focus] : undefined
    const f = base && focus === 'cv' && isPortrait(aspect) ? { ...base, w: 21.5, h: 29.5 } : base
    if (EDIT) {
      const e = scaled(EDIT_POSE, Math.max(1, k * 0.95))
      want.pos.set(...e.pos)
      want.target.set(...e.target)
    } else if (f) {
      const halfV = deg(FOV / 2)
      const halfH = Math.atan(Math.tan(halfV) * aspect)
      const d = Math.max(f.h / 2 / Math.tan(halfV), f.w / 2 / Math.tan(halfH))
      const dir = new THREE.Vector3(...f.dir).normalize()
      const fo = layout.get(movOf(focus) ?? 'laptop')
      const mo = movOf(focus) ? fo : ZERO
      want.target.set(f.target[0] + mo.x, f.target[1] + mo.y, f.target[2] + mo.z)
      want.pos.copy(want.target).addScaledVector(dir, d)
    } else {
      const p = Math.min(1, Math.max(0, progress.current))
      const seg = p * (STORY.length - 1)
      const i = Math.min(STORY.length - 2, Math.floor(seg))
      const u = (i + smooth(seg - i)) / (STORY.length - 1)
      c.pos.getPoint(u, want.pos)
      c.target.getPoint(u, want.target)
      // pembukaan: kamera mendekat pelan saat halaman pertama dibuka
      const t0 = Math.min(1, (performance.now() - intro.current) / 3200)
      if (!reduced && !EDIT && t0 < 1) want.pos.lerp(new THREE.Vector3(want.pos.x, want.pos.y + 14, want.pos.z + 36), 1 - smooth(t0))
      const px = isPortrait(aspect) ? pan.current * Math.max(0, (p - 0.8) / 0.2) : 0
      want.pos.x += px
      want.target.x += px
    }
    const s = reduced ? 1 : 1 - Math.pow(f ? 0.004 : 0.02, dt)
    // HP tegak: benda ditaruh di setengah atas layar supaya teks bab di bawah tidak menutupinya
    const pr = progress.current
    const wantShift = isPortrait(aspect) && !f && pr > 0.06 && pr < 0.94 ? 0.34 : 0
    shift.current += (wantShift - shift.current) * (reduced ? 1 : 1 - Math.pow(0.02, dt))
    // frame pertama: langsung taruh kamera di posisi awal pembukaan, lalu meluncur mendekat
    if (first && !f) {
      camera.position.copy(want.pos)
      look.current.copy(want.target)
    }
    const cam = camera as THREE.PerspectiveCamera
    if (shift.current > 0.002) cam.setViewOffset(view.width, view.height * (1 + shift.current), 0, view.height * shift.current, view.width, view.height)
    else if (cam.view) cam.clearViewOffset()
    camera.position.lerp(want.pos, s)
    look.current.lerp(want.target, s)
    camera.lookAt(look.current)
  })
  return null
}

/* ------------------------------------------------------------ benda yang bisa diklik */
const CENTERED = new Set<ObjKey>(['cv', 'board', 'notebook', 'matcha'])
/** label di atas benda (tidak menumpuk di bendanya, tetap terbaca) */
const ABOVE = new Set<ObjKey>(['laptop', 'clock', 'airpods', 'ipad', 'calendar', 'phone'])

function Pickable({ k, children, hovered, setHovered, onSelect, labelAt, focus }: {
  k: ObjKey
  children: ReactNode
  labelAt: V3
} & Pick<DeskProps, 'hovered' | 'setHovered' | 'onSelect' | 'focus'>) {
  const g = useRef<THREE.Group>(null)
  const zoomed = focus === k
  const on = hovered === k && !zoomed
  // label tepat di tengah benda (pusat kotak pembatasnya), bukan melayang di atas
  const [mid3, setMid3] = useState<V3 | null>(null)
  const measure = () => {
    const grp = g.current
    if (!grp || mid3) return
    // benda yang punya titik fokus (tengah layar/permukaannya): pakai itu
    const ft = CENTERED.has(k) ? FOCUS[k]?.target : undefined
    if (ft) {
      setMid3(ft)
      return
    }
    const box = new THREE.Box3()
    grp.children.forEach((ch) => box.expandByObject(ch))
    if (box.isEmpty()) return
    const c = box.getCenter(new THREE.Vector3())
    if (ABOVE.has(k)) {
      // benda berdiri: sedikit di atas puncaknya; benda rebahan (iPad): di belakang tepi jauhnya
      const flat = box.max.y - box.min.y < 3
      c.y = box.max.y + (flat ? 0.8 : 2.2)
      if (flat) c.z = box.min.z - 1.5
    }
    grp.worldToLocal(c)
    setMid3([c.x, c.y, c.z])
  }
  useFrame((_, dt) => {
    if (!g.current) return
    const target = on && !focus ? 0.7 : 0
    g.current.position.y += (target - g.current.position.y) * (1 - Math.pow(0.001, dt))
  })
  return (
    <group
      ref={g}
      onPointerOver={(e: ThreeEvent<PointerEvent>) => {
        e.stopPropagation()
        if (zoomed) return
        measure()
        setHovered(k)
        document.body.style.cursor = 'pointer'
      }}
      onPointerOut={() => {
        setHovered(null)
        document.body.style.cursor = ''
      }}
      onClick={(e: ThreeEvent<MouseEvent>) => {
        e.stopPropagation()
        if (!zoomed) onSelect(k)
      }}
    >
      {children}
      {on && (
        <Html position={mid3 ?? labelAt} center zIndexRange={[20, 0]} style={{ pointerEvents: 'none' }}>
          <span className={ABOVE.has(k) ? 'desk-tip above' : 'desk-tip'}>{LABEL[k]}</span>
        </Html>
      )}
    </group>
  )
}

/* ------------------------------------------------------------ tekstur layar (saat belum di-zoom) */
function useMacScreen(dark: boolean) {
  const tex = useMemo(() => {
    // warna bagian web (kartu ID tetap putih seperti aslinya)
    const T = dark
      ? { bg: '#11151E', ink: '#E9EDF6', ink2: '#A9B3C8', line: '#283043', badge: 'rgba(46,158,91,0.18)', badgeInk: '#7FD9A3', btnInk: '#11151E', holder: 'rgba(255,255,255,0.14)', holderLine: 'rgba(255,255,255,0.3)' }
      : { bg: '#FFFDF7', ink: NAVY, ink2: '#3D4C6B', line: '#E4E7EC', badge: '#E7F5EC', badgeInk: '#1E6B40', btnInk: '#FFFFFF', holder: 'rgba(244,247,251,0.95)', holderLine: '#C3CCD8' }
    const t = canvasTexture(1216, 791, (g, w, h) => {
      g.fillStyle = T.bg
      g.fillRect(0, 0, w, h)
      // bar menu macOS (gelap di atas wallpaper) + toolbar Safari gelap, sama dengan layar saat di-zoom
      const wp = g.createLinearGradient(0, 0, w, 30)
      wp.addColorStop(0, '#6E5A4A')
      wp.addColorStop(0.38, '#8C7663')
      wp.addColorStop(0.62, '#5F5046')
      wp.addColorStop(1, '#7D6A5B')
      g.fillStyle = wp
      // wallpaper sampai di balik toolbar (tanpa celah putih di antara bar menu & Safari)
      g.fillRect(0, 0, w, 86)
      g.fillStyle = '#fff'
      drawMacIcon(g, MAC_ICONS.apple, 19, 6, 17)
      g.font = '700 13.5px -apple-system, Manrope, sans-serif'
      g.fillText('Safari', 46, 21)
      g.font = '500 13.5px -apple-system, Manrope, sans-serif'
      let mx = 46 + g.measureText('Safari').width + 22
      for (const m of ['File', 'Edit', 'View', 'History', 'Bookmarks', 'Window', 'Help']) {
        g.fillText(m, mx, 21)
        mx += g.measureText(m).width + 17
      }
      // sisi kanan bar menu: cuaca · baterai · wifi · control center · tanggal (seperti macOS)
      const p = Object.fromEntries(
        new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Asia/Jakarta' })
          .formatToParts(new Date())
          .map((x) => [x.type, x.value]),
      )
      const date = `${p.weekday} ${p.day} ${p.month} ${p.hour}.${p.minute}`
      g.textAlign = 'right'
      g.fillText(date, w - 18, 21)
      g.textAlign = 'left'
      // ikon kanan, dari kanan ke kiri (ukuran & jarak seperti macOS)
      let rx = w - 18 - g.measureText(date).width - 22
      const put = (ic: (typeof MAC_ICONS)['wifi'], hh: number, y: number, gap = 22) => {
        const ww = (ic.w / ic.h) * hh
        rx -= ww
        drawMacIcon(g, ic, rx, y, hh)
        rx -= gap
      }
      put(MAC_ICONS.control, 16, 7.5)
      put(MAC_ICONS.wifi, 13.5, 8.5)
      put(MAC_ICONS.battery, 13.5, 8.5, 24)
      g.fillStyle = '#fff'
      g.textAlign = 'right'
      g.fillText('24°C', rx, 21)
      rx -= g.measureText('24°C').width + 5
      g.textAlign = 'left'
      put(MAC_ICONS.cloud, 13, 9)
      // toolbar Safari
      g.fillStyle = '#2B2A2E'
      roundRect(g, 0, 32, w, 54, 11)
      g.fill()
      g.fillRect(0, 60, w, 26)
      ;['#FF5F57', '#FEBC2E', '#28C840'].forEach((c, i) => {
        g.fillStyle = c
        g.beginPath()
        g.arc(26 + i * 21, 59, 6.5, 0, Math.PI * 2)
        g.fill()
      })
      g.fillStyle = '#38373B'
      roundRect(g, 102, 43, 64, 32, 16)
      g.fill()
      roundRect(g, 178, 43, 72, 32, 16)
      g.fill()
      roundRect(g, w - 130, 43, 114, 32, 16)
      g.fill()
      roundRect(g, w / 2 - 280, 43, 560, 32, 16)
      g.fill()
      g.strokeStyle = '#DCDCE0'
      g.fillStyle = '#DCDCE0'
      g.lineWidth = 1.5
      // sidebar + panah kecil
      roundRect(g, 112, 51.5, 18, 15, 3.2)
      g.stroke()
      g.beginPath()
      g.moveTo(118, 51.5)
      g.lineTo(118, 66.5)
      g.moveTo(141, 57)
      g.lineTo(145, 61)
      g.lineTo(149, 57)
      g.stroke()
      // back / forward
      g.lineWidth = 1.8
      g.beginPath()
      g.moveTo(198, 52)
      g.lineTo(192, 59)
      g.lineTo(198, 66)
      g.stroke()
      g.globalAlpha = 0.4
      g.beginPath()
      g.moveTo(228, 52)
      g.lineTo(234, 59)
      g.lineTo(228, 66)
      g.stroke()
      g.globalAlpha = 0.2
      g.fillRect(213, 51, 1, 16)
      g.globalAlpha = 1
      // baris pembaca & muat ulang di kolom alamat
      g.lineWidth = 1.4
      g.beginPath()
      g.moveTo(w / 2 - 264, 53.5)
      g.lineTo(w / 2 - 250, 53.5)
      g.moveTo(w / 2 - 264, 59)
      g.lineTo(w / 2 - 250, 59)
      g.moveTo(w / 2 - 264, 64.5)
      g.lineTo(w / 2 - 255, 64.5)
      g.stroke()
      g.beginPath()
      g.arc(w / 2 + 260, 59, 6, -Math.PI * 0.35, Math.PI * 1.55)
      g.stroke()
      g.beginPath()
      g.moveTo(w / 2 + 264, 51)
      g.lineTo(w / 2 + 264, 55)
      g.lineTo(w / 2 + 260, 55)
      g.stroke()
      // share, +, tabs
      const ax = w - 116
      g.lineWidth = 1.5
      g.beginPath()
      g.moveTo(ax + 7, 49)
      g.lineTo(ax + 7, 60)
      g.moveTo(ax + 3.5, 52.5)
      g.lineTo(ax + 7, 49)
      g.lineTo(ax + 10.5, 52.5)
      g.stroke()
      roundRect(g, ax + 1, 55, 12, 13, 2)
      g.stroke()
      g.beginPath()
      g.moveTo(ax + 45, 52)
      g.lineTo(ax + 45, 66)
      g.moveTo(ax + 38, 59)
      g.lineTo(ax + 52, 59)
      g.stroke()
      roundRect(g, ax + 76, 54, 12, 12, 2.6)
      g.stroke()
      g.beginPath()
      g.moveTo(ax + 79, 51)
      g.lineTo(ax + 88.5, 51)
      g.quadraticCurveTo(ax + 91, 51, ax + 91, 53.5)
      g.lineTo(ax + 91, 63)
      g.stroke()
      // alamat + gembok
      g.fillStyle = '#EDEDF0'
      g.font = '500 15px -apple-system, Manrope, sans-serif'
      g.textAlign = 'center'
      const url = 'portofolioela.vercel.app'
      g.fillText(url, w / 2 + 8, 64)
      const ux = w / 2 + 8 - g.measureText(url).width / 2 - 16
      g.globalAlpha = 0.6
      roundRect(g, ux, 57, 9, 7.5, 1.6)
      g.fill()
      g.lineWidth = 1.4
      g.strokeStyle = '#EDEDF0'
      g.beginPath()
      g.arc(ux + 4.5, 56.5, 2.6, Math.PI, 0)
      g.stroke()
      g.globalAlpha = 1
      g.textAlign = 'left'
      g.fillStyle = T.bg
      g.fillRect(0, 86, w, h - 86)
      g.translate(0, 50)
      g.fillStyle = T.ink
      g.font = '700 25px Manrope, sans-serif'
      g.fillText('my portfolio', 44, 78)
      g.font = '500 21px Manrope, sans-serif'
      g.textAlign = 'right'
      g.fillText('About · Skills · Experience · Projects · Resume', w - 44, 78)
      g.textAlign = 'left'
      g.fillStyle = T.line
      g.fillRect(0, 104, w, 2)
      roundRect(g, 44, 150, 290, 44, 22)
      g.fillStyle = T.badge
      g.fill()
      g.fillStyle = '#2E9E5B'
      g.beginPath()
      g.arc(70, 172, 8, 0, Math.PI * 2)
      g.fill()
      g.fillStyle = T.badgeInk
      g.font = '600 21px Manrope, sans-serif'
      g.fillText('Open for freelance work', 88, 180)
      g.fillStyle = T.ink
      g.font = '800 64px Manrope, sans-serif'
      g.fillText("Hi, I'm Ela.", 44, 282)
      g.fillText('I build websites', 44, 356)
      g.fillText('& design.', 44, 430)
      g.fillStyle = T.ink2
      g.font = '500 25px Manrope, sans-serif'
      wrapText(g, 'Web developer & graphic designer studying Informatics Engineering at UMP. Need a website or a design? Let\'s talk.', 44, 490, 620, 36)
      roundRect(g, 44, 590, 230, 64, 16)
      g.fillStyle = T.ink
      g.fill()
      g.fillStyle = T.btnInk
      g.font = '700 24px Manrope, sans-serif'
      g.fillText('See projects', 78, 630)
      roundRect(g, 292, 590, 250, 64, 16)
      g.lineWidth = 3
      g.strokeStyle = T.ink
      g.stroke()
      g.fillStyle = T.ink
      g.fillText('Order now', 320, 630)
      // ID card di lanyard (sama seperti versi web yang hidup)
      const photo = img('/images/web/ela.jpg', () => t.redraw())
      const cxm = 955
      g.fillStyle = '#7A7F8B'
      g.fillRect(cxm - 17, 118, 34, 92)
      g.fillStyle = '#C4C8CE'
      roundRect(g, cxm - 27, 198, 54, 36, 8)
      g.fill()
      g.strokeStyle = '#B3B8C0'
      g.lineWidth = 5
      roundRect(g, cxm - 21, 226, 42, 26, 5)
      g.stroke()
      g.save()
      g.shadowColor = 'rgba(27,42,74,0.25)'
      g.shadowBlur = 30
      g.shadowOffsetY = 14
      g.fillStyle = T.holder
      roundRect(g, cxm - 168, 258, 336, 500, 18)
      g.fill()
      g.restore()
      g.strokeStyle = T.holderLine
      g.lineWidth = 2
      roundRect(g, cxm - 168, 258, 336, 500, 18)
      g.stroke()
      g.fillStyle = 'rgba(160,170,185,0.45)'
      roundRect(g, cxm - 35, 270, 70, 9, 5)
      g.fill()
      // kartu
      g.save()
      roundRect(g, cxm - 152, 292, 304, 452, 12)
      g.clip()
      g.fillStyle = '#FFFFFF'
      g.fillRect(cxm - 152, 292, 304, 452)
      g.fillStyle = '#2F5AA8'
      g.beginPath()
      g.moveTo(cxm + 152, 292)
      g.lineTo(cxm + 70, 292)
      g.lineTo(cxm + 152, 374)
      g.fill()
      g.fillStyle = '#1B2A4A'
      roundRect(g, cxm - 92, 314, 34, 34, 9)
      g.fill()
      g.fillStyle = '#fff'
      g.font = '900 24px Manrope, sans-serif'
      g.fillText('e', cxm - 82, 340)
      g.fillStyle = NAVY
      g.font = '800 16px Manrope, sans-serif'
      g.fillText('ELA.STUDIO', cxm - 48, 330)
      g.fillStyle = '#5B6478'
      g.font = '500 11px Manrope, sans-serif'
      g.fillText('Design · Code · Craft', cxm - 48, 346)
      g.fillStyle = '#2F5AA8'
      roundRect(g, cxm - 77, 366, 154, 176, 14)
      g.fill()
      g.save()
      roundRect(g, cxm - 74, 369, 148, 170, 11)
      g.clip()
      if (photo) cover(g, photo, cxm - 74, 369, 148, 170, 0.22)
      else {
        g.fillStyle = '#CFE3F7'
        g.fillRect(cxm - 74, 369, 148, 170)
      }
      g.restore()
      g.textAlign = 'center'
      g.fillStyle = NAVY
      g.font = '800 21px Manrope, sans-serif'
      g.fillText('Nur Laela Khusniarti', cxm, 578)
      g.fillStyle = '#2F5AA8'
      g.fillRect(cxm - 19, 590, 38, 3)
      g.fillStyle = '#3D475C'
      g.font = '500 14px Manrope, sans-serif'
      g.fillText('Web Developer & Graphic Designer', cxm, 618)
      g.fillStyle = '#E2E6EE'
      g.fillRect(cxm - 128, 636, 256, 1)
      g.fillStyle = '#2F5AA8'
      g.font = '700 10px Manrope, sans-serif'
      g.fillText('BASED IN', cxm - 64, 660)
      g.fillText('STATUS', cxm + 64, 660)
      g.fillStyle = NAVY
      g.font = '700 13px Manrope, sans-serif'
      g.fillText('Purwokerto, ID', cxm - 64, 680)
      g.fillStyle = '#1F9D55'
      g.fillText('● Available', cxm + 64, 680)
      g.fillStyle = '#24407A'
      g.fillRect(cxm - 152, 706, 304, 38)
      g.fillStyle = '#fff'
      g.font = '600 12px Manrope, sans-serif'
      g.fillText("Let's build something great", cxm, 730)
      g.textAlign = 'left'
      g.restore()
    })
    return t.tex
  }, [dark])
  useEffect(() => () => tex.dispose(), [tex])
  return tex
}

function useIpadScreen() {
  return useMemo(() => {
    const covers = works.filter((w) => w.images?.length).slice(0, 6)
    const t = canvasTexture(600, 898, (g, w, h) => {
      g.fillStyle = '#F5F4F0'
      g.fillRect(0, 0, w, h)
      g.fillStyle = '#111'
      g.font = '600 15px -apple-system, Manrope, sans-serif'
      g.fillText(new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta' }).replace('.', ':'), 26, 26)
      // Wi-Fi + baterai berangka (sama seperti layar iPad yang hidup)
      g.save()
      g.translate(w - 76, 14)
      g.scale(17 / 16, 13 / 12)
      g.fill(new Path2D('M8 11.2 5.6 8.7a3.4 3.4 0 0 1 4.8 0Z'))
      g.fill(new Path2D('M3.4 6.5a6.6 6.6 0 0 1 9.2 0l-1.3 1.3a4.8 4.8 0 0 0-6.6 0Z'))
      g.fill(new Path2D('M1.1 4.2a9.9 9.9 0 0 1 13.8 0l-1.3 1.3a8.1 8.1 0 0 0-11.2 0Z'))
      g.restore()
      const bx = w - 53
      const by = 14.5
      g.fillStyle = 'rgba(17,17,17,0.35)'
      roundRect(g, bx, by, 27, 13, 4.2)
      g.fill()
      g.save()
      roundRect(g, bx, by, 27, 13, 4.2)
      g.clip()
      g.fillStyle = '#111'
      g.fillRect(bx, by, 27 * 0.72, 13)
      g.restore()
      g.fillStyle = 'rgba(17,17,17,0.4)'
      roundRect(g, bx + 28.4, by + 4.3, 1.6, 4.5, 0.8)
      g.fill()
      g.fillStyle = '#fff'
      g.font = '700 10px -apple-system, Manrope, sans-serif'
      g.textAlign = 'center'
      g.fillText('72', bx + 13.5, by + 10)
      g.textAlign = 'left'
      g.fillStyle = NAVY
      g.font = '800 40px Manrope, sans-serif'
      g.fillText('Projects', 26, 86)
      g.fillStyle = '#6B7385'
      g.font = '500 16px Manrope, sans-serif'
      g.fillText(`${works.length} works · web & design`, 26, 112)
      const cw = (w - 26 * 3) / 2
      const ch = 190
      covers.forEach((wk, i) => {
        const x = 26 + (i % 2) * (cw + 26)
        const y = 150 + Math.floor(i / 2) * (ch + 50)
        g.save()
        roundRect(g, x, y, cw, ch, 16)
        g.clip()
        g.fillStyle = wk.bg
        g.fillRect(x, y, cw, ch)
        const im = img(wk.images![0], () => t.redraw())
        if (im) cover(g, im, x, y, cw, ch, 0.3)
        g.restore()
        g.fillStyle = NAVY
        g.font = '700 16px Manrope, sans-serif'
        g.fillText(wk.title.slice(0, 30), x, y + ch + 24)
      })
    })
    return t.tex
  }, [])
}

function usePhoneScreen() {
  return useMemo(
    () =>
      canvasTexture(360, 782, (g, w, h) => {
        g.fillStyle = '#EFE7DE'
        g.fillRect(0, 0, w, h)
        g.fillStyle = '#F6F5F3'
        g.fillRect(0, 0, w, 104)
        // Dynamic Island
        g.fillStyle = '#000'
        roundRect(g, w / 2 - 56, 10, 112, 33, 16.5)
        g.fill()
        // status bar: jam, sinyal, Wi-Fi, baterai
        g.fillStyle = '#111'
        g.font = '600 15px -apple-system, Manrope, sans-serif'
        g.fillText(new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta' }), 34, 33)
        for (let i = 0; i < 4; i++) {
          roundRect(g, 262 + i * 4.6, 31 - i * 2.8, 3.2, 3 + i * 2.8, 0.9)
          g.fill()
        }
        g.beginPath()
        g.arc(290, 34, 10, Math.PI * 1.25, Math.PI * 1.75)
        g.lineWidth = 2.2
        g.strokeStyle = '#111'
        g.stroke()
        g.beginPath()
        g.arc(290, 34, 5.5, Math.PI * 1.25, Math.PI * 1.75)
        g.stroke()
        roundRect(g, 304, 22, 25, 12.5, 4)
        g.fillStyle = 'rgba(17,17,17,.35)'
        g.fill()
        roundRect(g, 304, 22, 13.5, 12.5, 4)
        g.fillStyle = '#111'
        g.fill()
        const ph = img('/images/web/ela.jpg', () => {})
        g.save()
        g.beginPath()
        g.arc(66, 74, 18, 0, Math.PI * 2)
        g.clip()
        if (ph) cover(g, ph, 48, 56, 36, 36, 0.2)
        else {
          g.fillStyle = '#CFE3F7'
          g.fillRect(48, 56, 36, 36)
        }
        g.restore()
        g.fillStyle = '#111'
        g.font = '700 17px -apple-system, Manrope, sans-serif'
        g.fillText('Ela', 94, 72)
        g.fillStyle = '#6B7385'
        g.font = '400 13px -apple-system, Manrope, sans-serif'
        g.fillText('online', 94, 90)
        const bubble = (x: number, y: number, bw: number, text: string, me: boolean) => {
          roundRect(g, x, y, bw, 44, 12)
          g.fillStyle = me ? '#D9FDD3' : '#fff'
          g.fill()
          g.fillStyle = '#111'
          g.font = '400 15px -apple-system, Manrope, sans-serif'
          g.fillText(text, x + 12, y + 28)
        }
        bubble(14, 140, 250, "Hi! 👋 I'm Ela.", false)
        bubble(14, 194, 300, 'What can I make for you? 😊', false)
        bubble(150, 260, 196, 'A website', true)
        g.fillStyle = '#F6F5F3'
        g.fillRect(0, h - 70, w, 70)
        roundRect(g, 14, h - 58, w - 76, 40, 20)
        g.fillStyle = '#fff'
        g.fill()
        g.fillStyle = '#25D366'
        g.beginPath()
        g.arc(w - 34, h - 38, 20, 0, Math.PI * 2)
        g.fill()
      }).tex,
    [],
  )
}

/* ------------------------------------------------------------ ruangan */
function useBlinds() {
  // pola jendela bertirai yang diproyeksikan cahaya pagi/sore ke dinding & meja
  return useMemo(
    () =>
      canvasTexture(512, 512, (g, w, h) => {
        g.fillStyle = '#000'
        g.fillRect(0, 0, w, h)
        const grad = g.createRadialGradient(w / 2, h / 2, 40, w / 2, h / 2, 250)
        grad.addColorStop(0, '#fff')
        grad.addColorStop(1, '#000')
        g.fillStyle = grad
        g.fillRect(0, 0, w, h)
        g.fillStyle = '#000'
        for (let y = 0; y < h; y += 34) g.fillRect(0, y, w, 11)
        g.fillRect(w / 2 - 8, 0, 16, h)
        g.filter = 'blur(6px)'
        g.drawImage(g.canvas, 0, 0)
      }).tex,
    [],
  )
}

/* ------------------------------------------------------------ adegan */
/**
 * Semua lampu selalu terpasang; saat siang ↔ malam hanya intensitas & warnanya
 * yang dipudarkan pelan (±0.7 dtk). Dulu lampu dipasang/dicabut & castShadow
 * diganti → three.js meng-compile ulang semua shader, makanya sempat nge-lag.
 */
function NightLights({ night, lite, lampTarget, sunTarget, blinds, head }: {
  night: boolean; lite: boolean; lampTarget: THREE.Object3D; sunTarget: THREE.Object3D; blinds: THREE.Texture; head: readonly number[]
}) {
  const scene = useThree((s) => s.scene)
  const mix = useRef(night ? 1 : 0)
  const amb = useRef<THREE.AmbientLight>(null)
  const dir = useRef<THREE.DirectionalLight>(null)
  const sun = useRef<THREE.SpotLight>(null)
  const lamp = useRef<THREE.SpotLight>(null)
  const glow = useRef<THREE.PointLight>(null)
  const shelf = useRef<THREE.PointLight>(null)
  const c = useMemo(() => ({
    ambD: new THREE.Color('#FFFFFF'), ambN: new THREE.Color('#6F82B0'),
    dirD: new THREE.Color('#FFF0DB'), dirN: new THREE.Color('#9DB2E0'),
  }), [])
  const S = OBJ.shelf
  const so = useLayout().shelf ?? ZERO
  const mid = (S.x[0] + S.x[1]) / 2 + so.x
  useFrame((_, dt) => {
    const goal = night ? 1 : 0
    const m0 = mix.current
    const m = (mix.current = THREE.MathUtils.damp(m0, goal, 6, Math.min(dt, 0.05)))
    if (Math.abs(m - goal) < 0.002) mix.current = goal
    const k = mix.current
    const e = k * k * (3 - 2 * k)
    if (amb.current) { amb.current.intensity = THREE.MathUtils.lerp(0.05, 0.06, e); amb.current.color.lerpColors(c.ambD, c.ambN, e) }
    if (dir.current) { dir.current.intensity = THREE.MathUtils.lerp(1.9, 0.18, e); dir.current.color.lerpColors(c.dirD, c.dirN, e) }
    if (sun.current) sun.current.intensity = 9000 * (1 - e)
    // lampu meja menyala sedikit lebih cepat dari matahari meredup (terasa seperti klik saklar)
    const on = Math.min(1, k * 1.6)
    if (lamp.current) lamp.current.intensity = 1100 * on
    if (glow.current) glow.current.intensity = 60 * on
    if (shelf.current) shelf.current.intensity = 260 * on
    scene.environmentIntensity = THREE.MathUtils.lerp(0.55, 0.16, e)
  })
  return (
    <>
      <ambientLight ref={amb} intensity={0.05} />
      <directionalLight
        ref={dir}
        position={[-70, 120, 110]}
        intensity={1.9}
        castShadow
        shadow-mapSize={lite ? [1024, 1024] : [2048, 2048]}
        shadow-camera-left={-110}
        shadow-camera-right={110}
        shadow-camera-top={110}
        shadow-camera-bottom={-110}
        shadow-camera-near={10}
        shadow-camera-far={500}
        shadow-bias={-0.0003}
        shadow-normalBias={0.04}
      />
      {/* sinar jendela bertirai (siang) */}
      {!lite && (
        <spotLight ref={sun} position={[-40, 90, 150]} target={sunTarget} angle={0.42} penumbra={0.6} intensity={0} decay={2} distance={600} color="#FFD9A8" map={blinds} castShadow shadow-mapSize={[1024, 1024]} shadow-bias={-0.0004} />
      )}
      <spotLight
        ref={lamp}
        position={[head[0], head[1] - 2, head[2]]}
        target={lampTarget}
        angle={0.9}
        penumbra={0.85}
        distance={240}
        decay={1.4}
        intensity={0}
        color="#FFC774"
        castShadow={!lite}
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.0005}
      />
      <pointLight ref={glow} position={[head[0], head[1] - 1, head[2]]} intensity={0} distance={70} decay={1.6} color="#FFB45E" />
      <pointLight ref={shelf} position={[mid, S.y - 2 + so.y, 4]} intensity={0} distance={80} decay={1.5} color="#FFCF8F" />
    </>
  )
}

export function Desk3D(p: DeskProps) {
  // ujung-ujung kabel charger MacBook
  const portEnd = useRef<THREE.Object3D>(null)
  const adapterEnd = useRef<THREE.Object3D>(null)
  const { night, reduced, shake, focus } = p
  const macTex = useMacScreen(useScreenDark())
  const ipadTex = useIpadScreen()
  const phoneTex = usePhoneScreen()
  const blinds = useBlinds()
  const pick = { hovered: p.hovered, setHovered: p.setHovered, onSelect: p.onSelect, focus }
  const portrait = useThree((st) => isPortrait(st.size.width / st.size.height))

  // lampu meja ikut pindah kalau digeser di mode edit (diputar di sekitar kakinya)
  const lampOff = useLayout().lamp ?? ZERO
  const moveLamp = (x: number, y: number, z: number): V3 => {
    const [bx, bz] = OBJ.lamp.base
    const a = THREE.MathUtils.degToRad(lampOff.r)
    const dx = x - bx
    const dz = z - bz
    return [bx + dx * Math.cos(a) + dz * Math.sin(a) + lampOff.x, y + lampOff.y, bz - dx * Math.sin(a) + dz * Math.cos(a) + lampOff.z]
  }
  const lampTarget = useMemo(() => new THREE.Object3D(), [])
  lampTarget.position.set(...moveLamp(104, 0, 34))
  const sunTarget = useMemo(() => {
    const o = new THREE.Object3D()
    o.position.set(60, 10, 10)
    return o
  }, [])
  const head = moveLamp(...OBJ.lamp.head)
  // bloom & vignette dipudarkan lewat ref (ganti prop = efek dibuat ulang = shader compile ulang = lag)
  const bloomRef = useRef<BloomEffect | null>(null)
  const vigRef = useRef<VignetteEffect | null>(null)
  const fx = useRef(night ? 1 : 0)
  useFrame((_, dt) => {
    fx.current = THREE.MathUtils.damp(fx.current, night ? 1 : 0, 6, Math.min(dt, 0.05))
    const e = fx.current
    if (bloomRef.current) bloomRef.current.intensity = 0.3 + 0.6 * e
    if (vigRef.current) vigRef.current.darkness = 0.5 + 0.22 * e
  })
  const [ready, setReady] = useState(false)
  useEffect(() => {
    const id = setTimeout(() => setReady(true), 50)
    return () => clearTimeout(id)
  }, [])

  return (
    <>
      <CameraRig progress={p.progress} pan={p.pan} focus={focus} reduced={reduced} />
      <Environment files="/hdri/lebombo_1k.hdr" environmentIntensity={0.55} />
      <primitive object={lampTarget} />
      {!p.lite && <primitive object={sunTarget} />}
      <NightLights night={night} lite={!!p.lite} lampTarget={lampTarget} sunTarget={sunTarget} blinds={blinds} head={head} />

      <Room night={night} />
      {/* partikel udara lembut */}
      {!EDIT && <AirDust night={night} reduced={p.reduced} />}
      {EDIT && <EditController />}
      {EDIT && <EditGuides />}
      {/* tanaman pot di lantai kiri & kanan meja */}
      <Movable k="plantL">
        <PlantLeft />
      </Movable>
      <Movable k="plantR">
        <PlantRight />
      </Movable>

      <Movable k="plates">
        <WallPlates night={night} onToggle={() => p.onSelect('lamp')} plug={<WallAdapter anchor={adapterEnd} />} />
      </Movable>

      {/* papan kesan & pesan */}
      <Movable k="board">
      <Pickable k="board" {...pick} labelAt={[mid(OBJ.board.x), OBJ.board.y[1] + 3, 3]}>
        <Board active={focus === 'board'} night={night} />
      </Pickable>
      </Movable>

      {/* MacBook Air M2 di atas stand */}
      <Movable k="laptop">
      <Pickable k="laptop" {...pick} labelAt={[70, 38, 22]}>
        <LaptopOnStand screen={macTex} live={p.live === 'laptop' ? <ScreenSite onExit={p.onExit} onGo={p.onGo} /> : undefined} />
        <MagSafePlug anchor={portEnd} />
      </Pickable>
      </Movable>
      {/* kabel charger: dari MacBook, menyusur belakang meja, naik ke stop kontak */}
      <ChargerCable from={portEnd} to={adapterEnd} />


      {/* gelas matcha latte hangat */}
      <Movable k="matcha">
      <MatchaGlass reduced={reduced} focused={focus === 'matcha'} other={!!focus && focus !== 'matcha'} onFocus={() => p.onSelect('matcha')} />
      </Movable>

      <Movable k="ipad">
      <Pickable k="ipad" {...pick} labelAt={[OBJ.ipad.cx, 3, OBJ.ipad.cz]}>
        <Ipad screen={ipadTex} live={p.live === 'ipad' ? <IpadScreen onExit={p.onExit} /> : undefined} />
      </Pickable>
      </Movable>

      <Movable k="airpods">
      <Pickable k="airpods" {...pick} labelAt={[41, 10.5, 16]}>
        <AirPods open={p.musicOn || focus === 'airpods'} reduced={reduced} />
      </Pickable>
      </Movable>

      <Movable k="cv">
      <Pickable k="cv" {...pick} labelAt={[21.5, 3, 43]}>
        <CvEnvelope open={focus === 'cv'} reduced={reduced} />
        {/* tulisan unduh kecil, menempel di samping kanan atas amplop */}
        {focus === 'cv' && (
          <Html
            position={portrait ? [mid(OBJ.cv.x), 0.4, OBJ.cv.z[1] + 1.5] : [OBJ.cv.x[1] + 1.2, 0.4, OBJ.cv.z[0] + 1.5]}
            center={portrait}
            zIndexRange={[20, 0]}
          >
            <LiveGuard>
              <a className="desk-dl3" href={profile.cvUrl} download>
                Download CV
              </a>
            </LiveGuard>
          </Html>
        )}
      </Pickable>
      </Movable>

      <Movable k="phone">
      <Pickable k="phone" {...pick} labelAt={[OBJ.phone.cx, 22.5, 31]}>
        <PhoneOnStand screen={phoneTex} live={p.live === 'phone' ? <PhoneChat onExit={p.onExit} /> : undefined} />
      </Pickable>
      </Movable>

      <Movable k="notebook">
      <NotebookSet tool={p.tool} active={focus === 'notebook' || isTool(focus)} clearAt={p.clearInk} onSelect={p.onSelect} />
      </Movable>

      <Movable k="holder">
        <PencilHolder />
      </Movable>

      <Movable k="cactus">
      <group
        onClick={(e: ThreeEvent<MouseEvent>) => {
          e.stopPropagation()
          p.onSelect('cactus')
        }}
        onPointerOver={() => (document.body.style.cursor = 'pointer')}
        onPointerOut={() => (document.body.style.cursor = '')}
      >
        <Cactus shakeAt={shake.cactus} />
      </group>
      </Movable>

      <Movable k="lamp">
      <Pickable k="lamp" {...pick} labelAt={[head[0], head[1] + 6, head[2]]}>
        <Lamp night={night} pullAt={shake.lamp} />
      </Pickable>
      </Movable>

      <Movable k="clock">
      <Pickable k="clock" {...pick} labelAt={[24.5, 10, 7]}>
        <ShakeX at={shake.clock}>
          <LedClock night={night} />
        </ShakeX>
      </Pickable>
      </Movable>

      <Movable k="calendar">
      <Pickable k="calendar" {...pick} labelAt={[OBJ.calendar.cx, 16.5, 28]}>
        <Calendar3D month={p.calMonth} events={p.events} active={focus === 'calendar'} onPickDate={p.onPickDate} reduced={reduced} />
      </Pickable>
      </Movable>

      {ready && (
        <EffectComposer multisampling={p.lite ? 0 : 4} enableNormalPass={false}>
          {p.lite ? <></> : <N8AO aoRadius={7} distanceFalloff={0.8} intensity={night ? 1.6 : 2.4} quality="medium" halfRes />}
          <Bloom ref={bloomRef} mipmapBlur intensity={0.3} luminanceThreshold={1.3} luminanceSmoothing={0.15} />
          <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
          <Vignette ref={vigRef} offset={0.28} darkness={0.5} />
          <Noise premultiply blendFunction={BlendFunction.SOFT_LIGHT} opacity={0.12} />
        </EffectComposer>
      )}
    </>
  )
}

function ShakeX({ at, children }: { at: number; children: ReactNode }) {
  const g = useRef<THREE.Group>(null)
  useFrame(() => {
    if (!g.current) return
    const a = Math.max(0, 1 - (performance.now() - at) / 600)
    g.current.position.x = Math.sin(performance.now() * 0.12) * 0.35 * a
  })
  return <group ref={g}>{children}</group>
}
