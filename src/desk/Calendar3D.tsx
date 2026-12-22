import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import * as THREE from 'three'
import { OBJ, calPoint } from './scene'
import { canvasTexture } from './textures'
import type { DeskEvent } from './store'

const deg = THREE.MathUtils.degToRad
const C = OBJ.calendar
const PAGE_W = C.w
const PAGE_H = C.pageH
const TW = 960
const TH = 800
const GRID = { x0: 46, x1: 914, y0: 300, y1: 746 }
const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

export const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

/** Tanggal hari ini di WIB. */
export function todayWIB() {
  const s = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' })
  const [y, m, d] = s.split('-').map(Number)
  return new Date(y, m - 1, d)
}

function cells(month: Date) {
  const first = new Date(month.getFullYear(), month.getMonth(), 1)
  const start = new Date(first)
  start.setDate(1 - first.getDay())
  return Array.from({ length: 42 }, (_, i) => {
    const d = new Date(start)
    d.setDate(start.getDate() + i)
    return d
  })
}

function drawMonth(g: CanvasRenderingContext2D, month: Date, events: DeskEvent[], today: Date) {
  g.fillStyle = '#FFFFFF'
  g.fillRect(0, 0, TW, TH)
  // lubang spiral
  g.fillStyle = '#DADDE2'
  for (let i = 0; i < 10; i++) {
    g.beginPath()
    g.arc(88 + i * 87.5, 30, 9, 0, Math.PI * 2)
    g.fill()
  }
  g.fillStyle = '#3B3F47'
  g.font = '600 104px Manrope, sans-serif'
  g.fillText(month.toLocaleDateString('en-GB', { month: 'long' }), 50, 172)
  g.font = '500 34px Manrope, sans-serif'
  g.textAlign = 'right'
  g.fillStyle = '#8A9099'
  g.fillText(String(month.getFullYear()), TW - 50, 168)

  const cw = (GRID.x1 - GRID.x0) / 7
  g.textAlign = 'center'
  g.font = '600 24px Manrope, sans-serif'
  DOW.forEach((d, i) => {
    g.fillStyle = i === 0 ? '#D2475E' : '#5B616B'
    g.fillText(d, GRID.x0 + cw * (i + 0.5), 252)
  })
  const days = cells(month)
  const rows = days[35].getMonth() === month.getMonth() ? 6 : 5
  const rh = (GRID.y1 - GRID.y0) / rows
  const tk = ymd(today)
  days.slice(0, rows * 7).forEach((d, i) => {
    const x = GRID.x0 + cw * ((i % 7) + 0.5)
    const y = GRID.y0 + rh * (Math.floor(i / 7) + 0.5)
    const inMonth = d.getMonth() === month.getMonth()
    const key = ymd(d)
    if (key === tk) {
      g.fillStyle = '#E85D75'
      g.beginPath()
      g.arc(x, y - 2, Math.min(cw, rh) * 0.42, 0, Math.PI * 2)
      g.fill()
    }
    g.font = `${inMonth ? 600 : 500} 50px Manrope, sans-serif`
    g.fillStyle = key === tk ? '#fff' : !inMonth ? '#D3D6DB' : d.getDay() === 0 ? '#D2475E' : '#2E333B'
    g.fillText(String(d.getDate()), x, y + 16)
    const ev = events.filter((e) => e.date === key)
    ev.slice(0, 3).forEach((e, j) => {
      g.fillStyle = e.kind === 'deadline' ? '#F2B700' : '#4F9BE8'
      g.beginPath()
      g.arc(x - (ev.length - 1) * 7 + j * 14, y + 36, 5.5, 0, Math.PI * 2)
      g.fill()
    })
  })
  g.textAlign = 'left'
  g.fillStyle = '#D2475E'
  g.font = '600 22px Manrope, sans-serif'
  g.fillText(`Today: ${today.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}`, 50, TH - 20)
  g.textAlign = 'right'
  g.fillStyle = '#8A9099'
  g.font = '30px "Gochi Hand", cursive'
  g.fillText('ela.studio', TW - 50, TH - 18)
}

/** Hiasan kaktus kecil di atas kalender (stiker potong, buatan sendiri). */
function useTopper() {
  return useMemo(
    () =>
      canvasTexture(512, 420, (g) => {
        g.clearRect(0, 0, 512, 420)
        const body = new Path2D()
        body.roundRect(186, 70, 140, 330, 70)
        const armL = new Path2D()
        armL.roundRect(104, 170, 70, 150, 35)
        const armR = new Path2D()
        armR.roundRect(338, 130, 70, 150, 35)
        const shapes = [body, armL, armR]
        // pinggir putih ala stiker die-cut
        g.lineJoin = 'round'
        g.strokeStyle = '#FFFFFF'
        g.lineWidth = 34
        shapes.forEach((s) => g.stroke(s))
        g.beginPath()
        g.arc(256, 62, 44, 0, Math.PI * 2)
        g.fillStyle = '#FFFFFF'
        g.fill()
        // badan
        g.fillStyle = '#6DB57F'
        shapes.forEach((s) => g.fill(s))
        g.fillStyle = '#5A9E6C'
        g.fillRect(170, 280, 20, 40)
        g.fillRect(322, 240, 20, 40)
        // garis duri
        g.strokeStyle = 'rgba(255,255,255,.35)'
        g.lineWidth = 4
        for (const x of [222, 256, 290]) {
          g.beginPath()
          g.moveTo(x, 92)
          g.lineTo(x, 380)
          g.stroke()
        }
        // bunga
        g.fillStyle = '#F7A6B8'
        for (let i = 0; i < 5; i++) {
          const a = (i / 5) * Math.PI * 2
          g.beginPath()
          g.arc(256 + Math.cos(a) * 18, 62 + Math.sin(a) * 18, 15, 0, Math.PI * 2)
          g.fill()
        }
        g.fillStyle = '#FFE08A'
        g.beginPath()
        g.arc(256, 62, 11, 0, Math.PI * 2)
        g.fill()
        // wajah
        g.fillStyle = '#1B2A4A'
        g.beginPath()
        g.ellipse(226, 200, 9, 12, 0, 0, Math.PI * 2)
        g.ellipse(286, 200, 9, 12, 0, 0, Math.PI * 2)
        g.fill()
        g.strokeStyle = '#1B2A4A'
        g.lineWidth = 6
        g.lineCap = 'round'
        g.beginPath()
        g.arc(256, 218, 16, 0.2 * Math.PI, 0.8 * Math.PI)
        g.stroke()
        g.fillStyle = 'rgba(247,140,160,.7)'
        g.beginPath()
        g.ellipse(208, 230, 16, 10, 0, 0, Math.PI * 2)
        g.ellipse(304, 230, 16, 10, 0, 0, Math.PI * 2)
        g.fill()
      }).tex,
    [],
  )
}

function useMonthTexture(month: Date, events: DeskEvent[], today: Date) {
  const key = `${ymd(month)}|${ymd(today)}|${events.map((e) => e.id + e.date + e.kind).join(',')}`
  const t = useMemo(
    () => canvasTexture(TW, TH, (g) => drawMonth(g, month, events, today)).tex,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [key],
  )
  useEffect(() => () => t.dispose(), [t])
  return t
}

/**
 * Kalender meja mini: satu bulan penuh, realtime (hari ini dilingkari).
 * Saat di-zoom, tanggal bisa diklik. Ganti bulan = halaman dibalik ke atas.
 */
export function Calendar3D({ month, events, active, onPickDate, reduced }: {
  month: Date
  events: DeskEvent[]
  active: boolean
  onPickDate: (date: string) => void
  reduced: boolean
}) {
  const [today, setToday] = useState(todayWIB)
  useEffect(() => {
    const id = setInterval(() => setToday((t) => (ymd(t) === ymd(todayWIB()) ? t : todayWIB())), 60000)
    return () => clearInterval(id)
  }, [])
  const tex = useMonthTexture(month, events, today)
  const topper = useTopper()

  // halaman lama yang sedang dibalik
  const [flip, setFlip] = useState<{ tex: THREE.Texture; at: number } | null>(null)
  const last = useRef(tex)
  const lastMonth = useRef(ymd(month))
  useEffect(() => {
    if (lastMonth.current !== ymd(month) && !reduced) setFlip({ tex: last.current, at: performance.now() })
    lastMonth.current = ymd(month)
    last.current = tex
  }, [tex, month, reduced])
  const flipRef = useRef<THREE.Group>(null)
  const flipMat = useRef<THREE.MeshStandardMaterial>(null)
  useFrame(() => {
    if (!flip || !flipRef.current) return
    const k = Math.min(1, (performance.now() - flip.at) / 650)
    const e = 1 - Math.pow(1 - k, 3)
    flipRef.current.rotation.x = -e * Math.PI * 1.08
    if (flipMat.current) flipMat.current.opacity = k < 0.75 ? 1 : 1 - (k - 0.75) / 0.25
    if (k >= 1) setFlip(null)
  })

  const lean = deg(C.lean)
  const pivotY = PAGE_H + 0.2
  // kaki belakang: dari belakang atas kartu ke meja
  const leg = useMemo(() => {
    const top = new THREE.Vector3(...calPoint(PAGE_H + 0.3)).add(new THREE.Vector3(0, -0.1, -0.35))
    const foot = new THREE.Vector3(C.cx, 0, C.frontZ - 9)
    const dir = foot.clone().sub(top)
    return {
      pos: top.clone().add(foot).multiplyScalar(0.5),
      quat: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize()),
      len: dir.length(),
    }
  }, [])

  const pick = (e: ThreeEvent<MouseEvent>) => {
    if (!active || !e.uv) return
    e.stopPropagation()
    const px = e.uv.x * TW
    const py = (1 - e.uv.y) * TH
    if (py < GRID.y0 || py > GRID.y1 || px < GRID.x0 || px > GRID.x1) return
    const days = cells(month)
    const rows = days[35].getMonth() === month.getMonth() ? 6 : 5
    const col = Math.floor(((px - GRID.x0) / (GRID.x1 - GRID.x0)) * 7)
    const row = Math.floor(((py - GRID.y0) / (GRID.y1 - GRID.y0)) * rows)
    onPickDate(ymd(days[row * 7 + col]))
  }

  return (
    <>
      <group position={[C.cx, 0, C.frontZ]} rotation={[-lean, 0, 0]}>
        {/* papan belakang */}
        <mesh position={[0, PAGE_H / 2 + 0.2, -0.16]} castShadow receiveShadow>
          <boxGeometry args={[PAGE_W + 0.6, PAGE_H + 0.6, 0.24]} />
          <meshStandardMaterial color="#F3EFE6" roughness={0.9} />
        </mesh>
        {/* hiasan kaktus di atas */}
        <mesh position={[-2.6, PAGE_H + 2.5, -0.22]}>
          <planeGeometry args={[6.2, 5.1]} />
          <meshStandardMaterial map={topper} transparent alphaTest={0.4} side={THREE.DoubleSide} roughness={0.7} />
        </mesh>
        {/* halaman bulan ini */}
        <group position={[0, pivotY, 0.02]}>
          <mesh position={[0, -PAGE_H / 2, 0]} onClick={pick} onPointerOver={() => active && (document.body.style.cursor = 'pointer')} onPointerOut={() => active && (document.body.style.cursor = '')} receiveShadow>
            <planeGeometry args={[PAGE_W, PAGE_H]} />
            <meshStandardMaterial map={tex} emissiveMap={tex} emissive="#ffffff" emissiveIntensity={0.08} roughness={0.85} />
          </mesh>
        </group>
        {/* halaman lama yang sedang dibalik ke atas */}
        {flip && (
          <group ref={flipRef} position={[0, pivotY, 0.06]}>
            <mesh position={[0, -PAGE_H / 2, 0]}>
              <planeGeometry args={[PAGE_W, PAGE_H]} />
              <meshStandardMaterial ref={flipMat} map={flip.tex} side={THREE.DoubleSide} transparent roughness={0.85} />
            </mesh>
          </group>
        )}
        {/* spiral */}
        {Array.from({ length: 10 }, (_, i) => (
          <mesh key={i} position={[-PAGE_W / 2 + 1.1 + (i * (PAGE_W - 2.2)) / 9, pivotY + 0.08, -0.06]} rotation={[0, Math.PI / 2, 0]} castShadow>
            <torusGeometry args={[0.34, 0.05, 6, 16]} />
            <meshStandardMaterial color="#B9BEC6" metalness={0.8} roughness={0.3} />
          </mesh>
        ))}
      </group>
      {/* alas karton yang rebah di meja (kalender meja model tenda): menyatukan kartu & kaki dengan meja */}
      <mesh position={[C.cx, 0.09, C.frontZ - 4.4]} castShadow receiveShadow>
        <boxGeometry args={[PAGE_W + 0.6, 0.18, 9.4]} />
        <meshStandardMaterial color="#E9E4D8" roughness={0.9} />
      </mesh>
      {/* kaki penyangga */}
      <mesh position={leg.pos} quaternion={leg.quat} castShadow receiveShadow>
        <boxGeometry args={[PAGE_W - 1, leg.len, 0.2]} />
        <meshStandardMaterial color="#E9E4D8" roughness={0.9} />
      </mesh>
    </>
  )
}
