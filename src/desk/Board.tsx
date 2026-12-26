import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import * as THREE from 'three'
import { OBJ, mid, size } from './scene'
import { alphaTexture, canvasTexture, cover, img, stops, wrapText } from './textures'
import { COMPOSE, NOTE_COLORS, NOTE_SIZE, addNote, clampNote, moveNote, removeNote, useNotes, type Note } from './store'
import { LiveGuard } from './LiveGuard'
import { sfx } from './sound'

const NAVY = '#1B2A4A'
const W = size(OBJ.board.x)
const H = size(OBJ.board.y)
const CX = mid(OBJ.board.x)
const CY = mid(OBJ.board.y)
const FACE = 1.2



function polaroidTex() {
  const t = canvasTexture(310, 370, (g, w, h) => {
    g.fillStyle = '#FBFAF6'
    g.fillRect(0, 0, w, h)
    const ph = img('/images/web/ela.jpg', () => t.redraw())
    if (ph) cover(g, ph, 18, 18, w - 36, w - 36, 0.2)
    else {
      g.fillStyle = '#CFE3F7'
      g.fillRect(18, 18, w - 36, w - 36)
    }
    g.fillStyle = NAVY
    g.font = '40px "Gochi Hand", cursive'
    g.textAlign = 'center'
    g.fillText("that's me :)", w / 2, h - 22)
  })
  return t.tex
}
function todoTex() {
  return canvasTexture(300, 260, (g, w, h) => {
    g.fillStyle = '#FFFCEF'
    g.fillRect(0, 0, w, h)
    g.strokeStyle = 'rgba(126,200,227,.7)'
    g.lineWidth = 2
    for (let y = 70; y < h; y += 36) {
      g.beginPath()
      g.moveTo(0, y)
      g.lineTo(w, y)
      g.stroke()
    }
    g.strokeStyle = 'rgba(232,93,117,.5)'
    g.beginPath()
    g.moveTo(34, 0)
    g.lineTo(34, h)
    g.stroke()
    g.fillStyle = NAVY
    g.font = '44px "Gochi Hand", cursive'
    g.fillText('to-do', 44, 52)
    g.font = '30px "Gochi Hand", cursive'
    ;['☑ design 3D desk', '☐ add new projects', '☐ send client brief', '☐ get enough sleep :)'].forEach((l, i) => g.fillText(l, 44, 100 + i * 36))
  }).tex
}
function titleTex() {
  return canvasTexture(420, 165, (g, w) => {
    g.fillStyle = '#FFFFFF'
    g.fillRect(0, 0, w, 165)
    g.fillStyle = NAVY
    g.textAlign = 'center'
    g.font = '800 40px Manrope, sans-serif'
    g.fillText('GUESTBOOK', w / 2, 62)
    g.font = '700 24px Manrope, sans-serif'
    g.fillText('NOTES FROM YOU TO ELA', w / 2, 100)
    g.font = '26px "Gochi Hand", cursive'
    g.fillStyle = '#3D4C6B'
    g.fillText('pin your note anywhere ↓', w / 2, 140)
  }).tex
}

/** Kertas yang ditempel di papan (dengan bayangan). */
function Paper({ map, w, h, at, rot }: { map: THREE.Texture; w: number; h: number; at: [number, number]; rot: number }) {
  return (
    <mesh position={[at[0], at[1], FACE + 0.45]} rotation={[0, 0, rot]} castShadow receiveShadow>
      <planeGeometry args={[w, h]} />
      <meshStandardMaterial map={map} roughness={0.9} />
    </mesh>
  )
}

/** Notes sedikit melengkung di ujung bawah seperti sticky note asli. */
const noteGeo = (() => {
  const g = new THREE.PlaneGeometry(NOTE_SIZE, NOTE_SIZE, 1, 8)
  const p = g.attributes.position as THREE.BufferAttribute
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i)
    const k = Math.max(0, (-y + NOTE_SIZE * 0.1) / NOTE_SIZE)
    p.setZ(i, k * k * 0.9)
  }
  g.computeVertexNormals()
  return g
})()

function noteTexture(n: Note) {
  return canvasTexture(360, 360, (g, w, h) => {
    g.fillStyle = n.color
    g.fillRect(0, 0, w, h)
    g.fillStyle = 'rgba(0,0,0,.06)'
    g.fillRect(0, 0, w, 40)
    g.fillStyle = NAVY
    const len = n.text.length
    const fs = len < 40 ? 44 : len < 80 ? 36 : len < 120 ? 30 : 25
    g.font = `${fs}px "Gochi Hand", "Comic Sans MS", cursive`
    const end = wrapText(g, n.text, 26, 64 + fs * 0.6, w - 48, fs * 1.15)
    g.font = '28px "Gochi Hand", cursive'
    g.textAlign = 'right'
    g.fillText(`— ${n.name}`, w - 24, Math.min(h - 22, Math.max(end + 10, h - 60)))
  }).tex
}

const CLIP_COLORS = ['#3A78C9', '#E24A5A', '#F2B90F', '#4FAE6A', '#F08DB4']

/** Jepit mini plastik warna-warni (cuma menjepit tepi atas kertas, tidak menutupi tulisan). */
function Peg({ at = [0, 0, 0], rot = 0, color = CLIP_COLORS[0] }: { at?: [number, number, number]; rot?: number; color?: string }) {
  return (
    <group position={at} rotation={[0, 0, rot]}>
      {[-0.09, 0.09].map((x) => (
        <mesh key={x} position={[x, 0, 0]} castShadow>
          <boxGeometry args={[0.16, 1.15, 0.26]} />
          <meshPhysicalMaterial color={color} roughness={0.35} clearcoat={0.6} />
        </mesh>
      ))}
      <mesh position={[0, 0.12, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.07, 0.07, 0.42, 10]} />
        <meshStandardMaterial color="#C9CDD2" metalness={0.9} roughness={0.3} />
      </mesh>
    </group>
  )
}

const GRID = 4.2 // jarak antar kawat (cm)
/** Wire grid besi hitam yang menempel di dinding. */
function WireGrid() {
  const rods = useMemo(() => {
    const out: { p: [number, number, number]; len: number; horiz: boolean; r: number }[] = []
    const nx = Math.round(W / GRID)
    const ny = Math.round(H / GRID)
    for (let i = 0; i <= nx; i++) out.push({ p: [-W / 2 + (i * W) / nx, 0, 0], len: H, horiz: false, r: i === 0 || i === nx ? 0.24 : 0.12 })
    for (let j = 0; j <= ny; j++) out.push({ p: [0, -H / 2 + (j * H) / ny, 0.18], len: W, horiz: true, r: j === 0 || j === ny ? 0.24 : 0.12 })
    return out
  }, [])
  return (
    <group position={[0, 0, FACE]}>
      {rods.map((r, i) => (
        <mesh key={i} position={r.p} rotation={[0, 0, r.horiz ? Math.PI / 2 : 0]} castShadow>
          <cylinderGeometry args={[r.r, r.r, r.len + (r.r > 0.15 ? 0.48 : 0), 12]} />
          <meshStandardMaterial color="#1B1C1F" metalness={0.6} roughness={0.45} />
        </mesh>
      ))}
      {/* pengait ke dinding */}
      {[-1, 1].map((k) => (
        <mesh key={k} position={[k * (W / 2 - 3), H / 2 - 0.4, -0.6]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.18, 0.18, 1.3, 8]} />
          <meshStandardMaterial color="#C9CDD2" metalness={0.9} roughness={0.3} />
        </mesh>
      ))}
    </group>
  )
}

/** Tanaman rambat (ivy) di sepanjang tepi atas & kanan. */
function Ivy() {
  const leaf = useMemo(
    () =>
      canvasTexture(128, 128, (g) => {
        g.clearRect(0, 0, 128, 128)
        g.fillStyle = '#3F6B3A'
        g.beginPath()
        g.moveTo(64, 120)
        g.bezierCurveTo(30, 100, 4, 80, 14, 52)
        g.bezierCurveTo(24, 40, 36, 44, 40, 46)
        g.bezierCurveTo(36, 24, 50, 6, 64, 4)
        g.bezierCurveTo(78, 6, 92, 24, 88, 46)
        g.bezierCurveTo(92, 44, 104, 40, 114, 52)
        g.bezierCurveTo(124, 80, 98, 100, 64, 120)
        g.fill()
        g.strokeStyle = 'rgba(200,230,170,.45)'
        g.lineWidth = 2
        g.beginPath()
        g.moveTo(64, 118)
        g.lineTo(64, 18)
        g.moveTo(64, 80)
        g.lineTo(26, 56)
        g.moveTo(64, 80)
        g.lineTo(102, 56)
        g.stroke()
      }).tex,
    [],
  )
  const leaves = useMemo(() => {
    const out: { p: [number, number, number]; r: number; s: number; tint: string }[] = []
    let seed = 7
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
    // sepanjang atas, lalu menjuntai di kanan
    for (let i = 0; i < 46; i++) {
      const t = i / 45
      const x = -W / 2 + 2 + t * (W - 2) + (rnd() - 0.5) * 1.5
      const y = H / 2 + 0.4 + Math.sin(t * 9) * 1.2 + (rnd() - 0.5) * 1.4
      out.push({ p: [x, y, FACE + 0.6 + rnd() * 0.5], r: (rnd() - 0.5) * 1.6, s: 1.4 + rnd() * 0.9, tint: rnd() < 0.5 ? '#ffffff' : '#C9DDB9' })
    }
    for (let i = 0; i < 26; i++) {
      const t = i / 25
      const y = H / 2 - t * (H * 0.85)
      out.push({ p: [W / 2 + 0.3 + Math.sin(t * 7) * 1 + (rnd() - 0.5), y, FACE + 0.6 + rnd() * 0.5], r: Math.PI + (rnd() - 0.5) * 1.4, s: 1.3 + rnd() * 0.8, tint: rnd() < 0.5 ? '#ffffff' : '#C9DDB9' })
    }
    return out
  }, [])
  return (
    <group>
      {leaves.map((l, i) => (
        <mesh key={i} position={l.p} rotation={[0, (i % 3) * 0.25 - 0.25, l.r]} castShadow>
          <planeGeometry args={[l.s, l.s]} />
          <meshStandardMaterial map={leaf} color={l.tint} alphaTest={0.4} side={THREE.DoubleSide} roughness={0.6} />
        </mesh>
      ))}
    </group>
  )
}

/** Bintang kecil 5 sudut (bohlam lampu hias). */
function starGeo(R: number, r: number, t: number) {
  const sh = new THREE.Shape()
  for (let i = 0; i < 10; i++) {
    const a = Math.PI / 2 + (i * Math.PI) / 5
    const rr = i % 2 ? r : R
    const x = Math.cos(a) * rr
    const y = Math.sin(a) * rr
    if (i) sh.lineTo(x, y)
    else sh.moveTo(x, y)
  }
  const g = new THREE.ExtrudeGeometry(sh, { depth: t, bevelEnabled: true, bevelThickness: t * 0.5, bevelSize: R * 0.12, bevelSegments: 3 })
  g.translate(0, 0, -t / 2)
  return g
}
/** Cahaya bulat lembut (dipakai untuk pendar di dinding di belakang tiap bintang). */
function glowTex() {
  // pendar lebih lebar & lembut: inti terang lalu memudar jauh (tanpa kanvas: bebas noise Safari)
  return alphaTexture(128, 128, [255, 196, 125], (x, y) =>
    stops(Math.hypot(x - 64, y - 64) / 64, [[0, 1], [0.12, 0.6], [0.4, 0.2], [0.7, 0.06], [1, 0]]),
  )
}

/**
 * Lampu hias bintang (fairy lights) yang menjuntai mengikuti ivy: melengkung
 * di sepanjang tepi atas lalu turun sedikit di kanan, panjangnya tak melebihi
 * daunnya. Tiap bintang punya pendar hangat di dinding & berkedip pelan.
 */
const LIGHT_MODES = [
  { k: 'steady', label: 'Always on' },
  { k: 'blink', label: 'Blink' },
  { k: 'fast', label: 'Fast blink' },
  { k: 'slow', label: 'Slow fade' },
  { k: 'off', label: 'Off' },
] as const
const OFF = LIGHT_MODES.length - 1

/** Kecerahan 0..1 tiap bintang menurut mode (dua kelompok bergantian seperti lampu tumblr asli). */
function lightLevel(mode: number, t: number, i: number, ph: number) {
  const grp = i % 2
  const sq = (period: number, soft: number) => {
    const x = ((t / period + grp * 0.5) % 1) * 2 * Math.PI
    return 0.5 + 0.5 * Math.tanh(Math.sin(x) * soft)
  }
  switch (mode) {
    case 1: return 0.08 + 0.92 * sq(1.2, 6)
    case 2: return 0.08 + 0.92 * sq(0.34, 8)
    case 3: return 0.12 + 0.88 * (0.5 + 0.5 * Math.sin((t / 3.2 + grp * 0.5) * 2 * Math.PI))
    case 4: return 0
    default: return 0.92 + 0.08 * Math.sin(t * 1.1 + ph)
  }
}

/**
 * Lampu hias bintang (fairy lights) kuning hangat yang menjuntai mengikuti ivy:
 * melengkung di tepi atas lalu turun di kanan, panjangnya tak melebihi daunnya.
 * Ada kotak kontrol kecil di ujung kabel: klik tombolnya untuk ganti mode
 * (nyala terus → kedip → kedip cepat → kedip lambat → mati).
 */
function FairyLights({ night }: { night: boolean }) {
  const { wire, stars, end } = useMemo(() => {
    const hooks: [number, number][] = [
      [-W / 2 + 1.5, H / 2 + 0.6], [-W / 2 + 10, H / 2 + 0.9], [-W / 2 + 19, H / 2 + 0.5], [-W / 2 + 28, H / 2 + 0.9], [W / 2 + 0.4, H / 2 + 0.4],
    ]
    const pts: THREE.Vector3[] = []
    for (let i = 0; i < hooks.length - 1; i++) {
      const [x0, y0] = hooks[i]
      const [x1, y1] = hooks[i + 1]
      for (let k = 0; k < 8; k++) {
        const t = k / 8
        const sag = Math.sin(t * Math.PI) * 2.6
        pts.push(new THREE.Vector3(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t - sag, FACE + 0.95))
      }
    }
    for (let k = 0; k <= 10; k++) {
      const t = k / 10
      pts.push(new THREE.Vector3(W / 2 + 0.5 + Math.sin(t * 5) * 0.8, H / 2 + 0.4 - t * H * 0.55, FACE + 0.95))
    }
    const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal')
    const wire = new THREE.TubeGeometry(curve, 260, 0.05, 6, false)
    const n = 26
    const stars = Array.from({ length: n }, (_, i) => {
      const p = curve.getPointAt((i + 0.5) / n)
      return { p: [p.x, p.y - 0.35, p.z + 0.12] as [number, number, number], rot: ((i * 37) % 11) * 0.08 - 0.4, ph: i * 1.7 }
    })
    const e = curve.getPointAt(1)
    return { wire, stars, end: [e.x, e.y - 1.9, e.z + 0.2] as [number, number, number] }
  }, [])
  const star = useMemo(() => starGeo(0.55, 0.24, 0.22), [])
  const glow = useMemo(() => glowTex(), [])
  const mats = useRef<(THREE.MeshStandardMaterial | null)[]>([])
  const halos = useRef<(THREE.MeshBasicMaterial | null)[]>([])
  const btn = useRef<THREE.Mesh>(null)
  const ledMat = useRef<THREE.MeshBasicMaterial>(null)
  const mix = useRef(night ? 1 : 0)
  // seperti lampu lain: nyala otomatis saat malam, padam saat siang (tombol tetap bisa mengubahnya)
  const [mode, setMode] = useState(night ? 0 : OFF)
  const lastOn = useRef(0)
  useEffect(() => {
    setMode(night ? lastOn.current : OFF)
  }, [night])
  useEffect(() => {
    if (mode !== OFF) lastOn.current = mode
  }, [mode])
  const [hover, setHover] = useState(false)
  const [toast, setToast] = useState(0)
  const press = useRef(0)
  useFrame(({ clock }, dt) => {
    mix.current = THREE.MathUtils.damp(mix.current, night ? 1 : 0, 6, Math.min(dt, 0.05))
    const m = mix.current
    const t = clock.elapsedTime
    stars.forEach((s, i) => {
      const lv = lightLevel(mode, t, i, s.ph)
      const mat = mats.current[i]
      // mati: bohlam benar-benar padam (tanpa sisa cahaya dasar)
      if (mat) mat.emissiveIntensity = mode === OFF ? 0 : 0.25 + (1.3 + 4.2 * m) * lv
      const h = halos.current[i]
      if (h) h.opacity = (0.16 + 0.2 * m) * lv
    })
    // tombol ditekan masuk sebentar
    press.current = Math.max(0, press.current - dt * 6)
    if (btn.current) btn.current.position.z = 0.42 - press.current * 0.14
    if (ledMat.current) ledMat.current.color.setScalar(mode === OFF ? 0.12 : 0.4 + 0.6 * lightLevel(mode, t, 0, 0)).multiply(LED_WARM)
  })
  const cycle = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation()
    press.current = 1
    // mode terakhir = mati; klik lagi menyalakan kembali
    sfx.lamp(mode !== OFF - 1)
    setMode((m) => (m + 1) % LIGHT_MODES.length)
    setToast(performance.now())
  }
  useEffect(() => {
    if (!toast) return
    const id = setTimeout(() => setToast(0), 1400)
    return () => clearTimeout(id)
  }, [toast])
  return (
    <group>
      <mesh geometry={wire} castShadow>
        <meshStandardMaterial color="#B9B2A4" roughness={0.6} />
      </mesh>
      {stars.map((s, i) => (
        <group key={i} position={s.p}>
          <mesh geometry={star} rotation={[0, 0, s.rot]} castShadow>
            <meshStandardMaterial ref={(m) => { mats.current[i] = m }} color="#FFE7B0" emissive="#FFB347" emissiveIntensity={1.4} roughness={0.35} toneMapped={false} />
          </mesh>
          <mesh position={[0, 0, -s.p[2] + 0.04]}>
            <planeGeometry args={[9, 9]} />
            <meshBasicMaterial ref={(m) => { halos.current[i] = m }} map={glow} transparent opacity={0.22} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
          </mesh>
        </group>
      ))}
      {/* kabel ke kotak kontrol + kotak kontrol dengan satu tombol */}
      <mesh position={[end[0], end[1] + 1.05, end[2] - 0.2]}>
        <cylinderGeometry args={[0.05, 0.05, 1.3, 6]} />
        <meshStandardMaterial color="#B9B2A4" roughness={0.6} />
      </mesh>
      <group
        position={end}
        onClick={cycle}
        onPointerOver={(e) => { e.stopPropagation(); setHover(true); document.body.style.cursor = 'pointer' }}
        onPointerOut={() => { setHover(false); document.body.style.cursor = '' }}
      >
        <mesh castShadow>
          <boxGeometry args={[1.5, 2.3, 0.7]} />
          <meshStandardMaterial color="#F3F1EC" roughness={0.45} />
        </mesh>
        <mesh ref={btn} position={[0, 0.25, 0.42]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.42, 0.42, 0.16, 24]} />
          <meshStandardMaterial color={hover ? '#E6DED0' : '#DCD5C8'} roughness={0.5} />
        </mesh>
        <mesh position={[0, -0.7, 0.36]}>
          <circleGeometry args={[0.1, 16]} />
          <meshBasicMaterial ref={ledMat} color="#FFB347" toneMapped={false} />
        </mesh>
        {(hover || toast > 0) && (
          <Html position={[0, 0, 0.5]} center zIndexRange={[20, 0]} style={{ pointerEvents: 'none' }}>
            <div className="desk-tip">{toast ? LIGHT_MODES[mode].label : `Lights · ${LIGHT_MODES[mode].label.toLowerCase()} · tap to change`}</div>
          </Html>
        )}
      </group>
    </group>
  )
}
const LED_WARM = new THREE.Color('#FFB347')

const hash = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, 0)

type DragState = { id: string; dx: number; dy: number; sx: number; sy: number; moved: boolean; x: number; y: number }

function NoteMesh({ n, active, reading, drag, onDown, onMove, onUp, onRemove }: {
  n: Note
  active: boolean
  reading: boolean
  drag: React.MutableRefObject<DragState | null>
  onDown: (e: ThreeEvent<PointerEvent>, n: Note) => void
  onMove: (e: ThreeEvent<PointerEvent>) => void
  onUp: (e: ThreeEvent<PointerEvent>) => void
  onRemove: (id: string) => void
}) {
  const ref = useRef<THREE.Group>(null)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const tex = useMemo(() => noteTexture(n), [n.id, n.text, n.color, n.name])
  const fresh = Date.now() - n.at < 2500
  useFrame((_, dt) => {
    const g = ref.current
    if (!g) return
    const d = drag.current
    const s = 1 - Math.pow(0.0008, dt)
    if (d && d.id === n.id && d.moved) {
      g.position.set(d.x, d.y, FACE + 0.9)
      g.rotation.z += (n.rot * 0.4 - g.rotation.z) * s
      return
    }
    const want = reading ? new THREE.Vector3(0, -0.5, FACE + 9) : new THREE.Vector3(n.x, n.y, FACE + 0.5 + n.order * 0.004)
    g.position.lerp(want, s)
    const sc = reading ? 2.5 : 1
    g.scale.setScalar(g.scale.x + (sc - g.scale.x) * s)
    g.rotation.z += ((reading ? 0 : n.rot) - g.rotation.z) * s
  })
  return (
    <group ref={ref} position={fresh ? [n.x, n.y, FACE + 7] : [n.x, n.y, FACE + 0.05]} scale={fresh ? 1.6 : 1} rotation={[0, 0, n.rot]}>
      <Peg at={[0, NOTE_SIZE / 2 + 0.05, 0.3]} rot={(n.order % 3) * 0.08 - 0.08} color={CLIP_COLORS[Math.abs(hash(n.id)) % CLIP_COLORS.length]} />
      <mesh
        geometry={noteGeo}
        castShadow
        onPointerDown={(e) => active && onDown(e, n)}
        onPointerMove={(e) => active && onMove(e)}
        onPointerUp={(e) => active && onUp(e)}
        onClick={(e) => active && e.stopPropagation()}
        onPointerOver={(e) => {
          if (!active) return
          e.stopPropagation()
          document.body.style.cursor = 'grab'
        }}
        onPointerOut={() => active && (document.body.style.cursor = '')}
      >
        <meshStandardMaterial map={tex} emissiveMap={tex} emissive="#ffffff" emissiveIntensity={0.15} roughness={0.85} side={THREE.DoubleSide} />
      </mesh>
      {/* saat notes dibaca: tombol buang */}
      {reading && (
        <Html transform distanceFactor={(NOTE_SIZE / 328) * 400} position={[0, -NOTE_SIZE / 2 - 0.55, 0.05]} zIndexRange={[30, 0]}>
          <button
            type="button"
            className="note-del"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation()
              sfx.paper()
              onRemove(n.id)
            }}
          >
            remove note ✕
          </button>
        </Html>
      )}
    </group>
  )
}

const CN = NOTE_SIZE
const composeGeo = (() => {
  const g = new THREE.PlaneGeometry(CN, CN, 1, 8)
  const p = g.attributes.position as THREE.BufferAttribute
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i)
    const k = Math.max(0, (-y + CN * 0.1) / CN)
    p.setZ(i, k * k * 1.1)
  }
  g.computeVertexNormals()
  return g
})()

function composeTexture(blank: boolean) {
  return canvasTexture(400, 400, (g, w) => {
    g.fillStyle = NOTE_COLORS[0]
    g.fillRect(0, 0, w, w)
    g.fillStyle = 'rgba(0,0,0,.06)'
    g.fillRect(0, 0, w, 44)
    // garis tipis seperti kertas memo
    g.strokeStyle = 'rgba(27,42,74,.10)'
    g.lineWidth = 2
    for (let y = 120; y < w - 40; y += 52) {
      g.beginPath()
      g.moveTo(28, y)
      g.lineTo(w - 28, y)
      g.stroke()
    }
    if (blank) return
    g.fillStyle = NAVY
    g.font = '46px "Gochi Hand", cursive'
    g.fillText('Write your note', 34, 112)
    g.fillText('here ✎', 34, 164)
    g.fillStyle = 'rgba(27,42,74,.6)'
    g.font = '30px "Gochi Hand", cursive'
    g.fillText('leave me a message', 34, 228)
    g.textAlign = 'right'
    g.fillText('— your name', w - 30, w - 40)
  }).tex
}

/**
 * Sticky note kuning tempat pengunjung menulis langsung.
 * Saat papan di-zoom, kertasnya bisa langsung diketik, lalu "Tempel" →
 * jadi notes baru yang dijepit di papan.
 */
function ComposeNote({ active, covered }: { active: boolean; covered: boolean }) {
  const tex = useMemo(() => ({ hint: composeTexture(false), blank: composeTexture(true) }), [])
  const [text, setText] = useState('')
  const [name, setName] = useState('')
  const [err, setErr] = useState('')
  const [sent, setSent] = useState(false)
  const submit = (e?: FormEvent) => {
    e?.preventDefault()
    if (!text.trim()) return setErr('write your message first')
    if (!name.trim()) return setErr("what's your name?")
    addNote(name.trim().slice(0, 30), text.trim().slice(0, 140))
    sfx.paper()
    setText('')
    setName('')
    setErr('')
    setSent(true)
    setTimeout(() => setSent(false), 2200)
  }
  return (
    <group position={[COMPOSE.x, COMPOSE.y, FACE + 0.45]} rotation={[0, 0, COMPOSE.rot]}>
      <Peg at={[0, CN / 2 + 0.05, 0.3]} color={CLIP_COLORS[3]} />
      <mesh geometry={composeGeo} castShadow>
        <meshStandardMaterial map={active ? tex.blank : tex.hint} emissiveMap={active ? tex.blank : tex.hint} emissive="#ffffff" emissiveIntensity={0.15} roughness={0.85} side={THREE.DoubleSide} />
      </mesh>
      {/* form HTML selalu tampil di atas kanvas, jadi disembunyikan saat ada notes lain yang sedang dibaca */}
      {active && !covered && (
        <Html transform distanceFactor={(CN / 328) * 400} position={[0, 0, 0.05]} zIndexRange={[30, 0]}>
          <LiveGuard>
            <form className="cn" onSubmit={submit}>
              <textarea
                className="cn-text"
                rows={5}
                maxLength={140}
                value={text}
                onChange={(e) => {
                  setText(e.target.value)
                  setErr('')
                }}
                onKeyDown={(e) => {
                  e.stopPropagation()
                  if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) submit()
                }}
                placeholder={sent ? 'pinned, thank you! ♡' : 'Write your note here — say hi or leave a message…'}
                aria-label="Your message"
              />
              <div className="cn-foot">
                <button type="submit" className="cn-pin" disabled={!text.trim()}>
                  pin it ✓
                </button>
                <span>—</span>
                <input
                  className="cn-name"
                  value={name}
                  maxLength={30}
                  onChange={(e) => {
                    setName(e.target.value)
                    setErr('')
                  }}
                  onKeyDown={(e) => e.stopPropagation()}
                  placeholder="your name"
                  aria-label="Name"
                />
              </div>
              {err && (
                <p className="cn-err" role="alert">
                  {err}
                </p>
              )}
            </form>
          </LiveGuard>
        </Html>
      )}
    </group>
  )
}

/**
 * Papan gabus kesan & pesan. Saat papan di-zoom, setiap notes bisa diseret
 * (drag & drop) ke mana saja; klik sekali untuk membaca notes lebih besar.
 */
export function Board({ active, night = false }: { active: boolean; night?: boolean }) {
  const papers = useMemo(() => ({ polaroid: polaroidTex(), todo: todoTex(), title: titleTex() }), [])
  const notes = useNotes()
  const drag = useRef<DragState | null>(null)
  const [reading, setReading] = useState<string | null>(null)
  const plane = useMemo(() => new THREE.Plane(new THREE.Vector3(0, 0, 1), -(FACE + 0.9)), [])
  const hit = useMemo(() => new THREE.Vector3(), [])
  // n0 = notes sambutan lama, sekarang diganti sticky note untuk menulis
  const sorted = useMemo(() => notes.filter((n) => n.id !== 'n0').sort((a, b) => a.order - b.order), [notes])

  const local = (e: ThreeEvent<PointerEvent>) => {
    if (!e.ray.intersectPlane(plane, hit)) return null
    return { x: hit.x - CX, y: hit.y - CY }
  }
  const onDown = (e: ThreeEvent<PointerEvent>, n: Note) => {
    e.stopPropagation()
    ;(e.target as Element).setPointerCapture?.(e.pointerId)
    const p = local(e)
    if (!p) return
    drag.current = { id: n.id, dx: n.x - p.x, dy: n.y - p.y, sx: p.x, sy: p.y, moved: false, x: n.x, y: n.y }
    document.body.style.cursor = 'grabbing'
  }
  const onMove = (e: ThreeEvent<PointerEvent>) => {
    const d = drag.current
    if (!d) return
    e.stopPropagation()
    const p = local(e)
    if (!p) return
    if (!d.moved && Math.hypot(p.x - d.sx, p.y - d.sy) > 0.35) {
      d.moved = true
      setReading(null)
    }
    const c = clampNote(p.x + d.dx, p.y + d.dy)
    d.x = c.x
    d.y = c.y
  }
  const onUp = (e: ThreeEvent<PointerEvent>) => {
    const d = drag.current
    if (!d) return
    e.stopPropagation()
    ;(e.target as Element).releasePointerCapture?.(e.pointerId)
    drag.current = null
    document.body.style.cursor = 'grab'
    if (d.moved) {
      moveNote(d.id, d.x, d.y)
      sfx.paper()
    } else {
      sfx.click()
      setReading((r) => (r === d.id ? null : d.id))
    }
  }

  return (
    <group position={[CX, CY, 0]}>
      {/* area klik papan (tak terlihat) */}
      <mesh position={[0, 0, FACE]} onClick={() => active && setReading(null)}>
        <planeGeometry args={[W, H]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
      <WireGrid />
      <Ivy />
      <FairyLights night={night} />
      {/* foto, to-do, judul dijepit di kawat */}
      <Paper map={papers.polaroid} w={6.2} h={7.4} at={[-12.2, 4.4]} rot={-0.05} />
      <Peg at={[-12.2, 8.15, FACE + 0.7]} color={CLIP_COLORS[1]} />
      <Paper map={papers.todo} w={7.4} h={6.4} at={[-11, -5.8]} rot={0.03} />
      <Peg at={[-11, -2.55, FACE + 0.7]} rot={0.05} color={CLIP_COLORS[0]} />
      <Paper map={papers.title} w={10.4} h={4.1} at={[8.8, 8.3]} rot={0.02} />
      <Peg at={[5.2, 10.45, FACE + 0.7]} color={CLIP_COLORS[2]} />
      <Peg at={[12.4, 10.45, FACE + 0.7]} color={CLIP_COLORS[3]} />
      <ComposeNote active={active} covered={!!reading} />
      {sorted.map((n) => (
        <NoteMesh key={n.id} n={n} active={active} reading={active && reading === n.id} drag={drag} onDown={onDown} onMove={onMove} onUp={onUp} onRemove={(id) => {
            setReading(null)
            removeNote(id)
          }} />
      ))}
    </group>
  )
}

