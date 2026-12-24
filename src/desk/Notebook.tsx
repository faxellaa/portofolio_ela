import { useEffect, useMemo, useRef, useState, type ComponentType } from 'react'
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import { Html, RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { LABEL, OBJ, type ObjKey, type ToolKey } from './scene'
import { EDIT } from './layout'
import { loadInk, saveInk } from './store'
import { sfx } from './sound'
import { paperTexture, slab } from './geo'
import { canvasTexture } from './textures'

const N = OBJ.notebook
const H = OBJ.holder
const PAGE_T = 1.35 // tebal tumpukan kertas (±120 lembar)
/** segitiga sudut kanan-bawah halaman yang terlipat */
const dogEar = (() => {
  const sh = new THREE.Shape()
  sh.moveTo(1, -1)
  sh.lineTo(-1, -1)
  sh.lineTo(1, 1)
  sh.closePath()
  return sh
})()
const TOP = 0.16 + PAGE_T // tinggi permukaan halaman
const CW = 740
const CH = 1050
/** kanvas halaman digambar 2× lebih tajam; koordinat coretan tetap CW×CH */
const PX = 2

/* ---------------------------------------------------------------- alat tulis */
/** Tekstur label kecil yang dicetak di badan alat tulis. */
function labelTex(bg: string, ink: string, text: string, w = 512, h = 64, font = '700 34px Manrope, sans-serif') {
  return canvasTexture(w, h, (g) => {
    g.fillStyle = bg
    g.fillRect(0, 0, w, h)
    g.fillStyle = ink
    g.font = font
    g.textBaseline = 'middle'
    g.fillText(text, 40, h / 2 + 2)
  }).tex
}

function PencilModel() {
  const body = useMemo(() => labelTex('#F2B90F', '#1E5631', '●  ELA STUDIO  ·  2B  ·  ✎ sketch', 1024, 64), [])
  return (
    <group>
      {/* grafit + kayu yang diserut */}
      <mesh position={[0, 0.2, 0]} rotation={[Math.PI, 0, 0]}>
        <coneGeometry args={[0.07, 0.4, 16]} />
        <meshStandardMaterial color="#2B2C30" roughness={0.35} metalness={0.3} />
      </mesh>
      <mesh position={[0, 0.95, 0]}>
        <cylinderGeometry args={[0.37, 0.07, 1.2, 6, 4]} />
        <meshStandardMaterial color="#E9C9A0" roughness={0.85} flatShading />
      </mesh>
      {/* badan heksagonal dengan sisi tajam & label */}
      <mesh position={[0, 8.3, 0]} castShadow>
        <cylinderGeometry args={[0.37, 0.37, 13.5, 6, 1]} />
        <meshPhysicalMaterial map={body} color="#ffffff" roughness={0.35} clearcoat={0.6} clearcoatRoughness={0.2} flatShading />
      </mesh>
      {/* ferrule logam beralur */}
      {[0, 1, 2, 3, 4].map((i) => (
        <mesh key={i} position={[0, 15.1 + i * 0.16, 0]}>
          <cylinderGeometry args={[i % 2 ? 0.395 : 0.405, i % 2 ? 0.395 : 0.405, 0.16, 32]} />
          <meshStandardMaterial color="#D2D5DA" metalness={1} roughness={0.22} />
        </mesh>
      ))}
      <mesh position={[0, 16.15, 0]}>
        <capsuleGeometry args={[0.36, 0.45, 8, 24]} />
        <meshStandardMaterial color="#EF8FA2" roughness={0.75} />
      </mesh>
    </group>
  )
}
function PenModel() {
  const label = useMemo(() => labelTex('#1B2A4A', '#C9D2E6', 'ela.studio  ·  0.5 gel', 1024, 64, '600 30px Manrope, sans-serif'), [])
  return (
    <group>
      {/* ujung logam + bola */}
      <mesh position={[0, 0.04, 0]}>
        <sphereGeometry args={[0.045, 12, 8]} />
        <meshStandardMaterial color="#9EA3AA" metalness={1} roughness={0.15} />
      </mesh>
      <mesh position={[0, 0.42, 0]} rotation={[Math.PI, 0, 0]}>
        <coneGeometry args={[0.13, 0.8, 32]} />
        <meshStandardMaterial color="#D2D5DA" metalness={1} roughness={0.18} />
      </mesh>
      {/* grip karet beralur */}
      <mesh position={[0, 1.65, 0]} castShadow>
        <cylinderGeometry args={[0.43, 0.3, 1.7, 40]} />
        <meshStandardMaterial color="#17191D" roughness={0.85} />
      </mesh>
      {Array.from({ length: 7 }, (_, i) => (
        <mesh key={i} position={[0, 1.05 + i * 0.2, 0]}>
          <torusGeometry args={[0.33 + i * 0.014, 0.025, 8, 40]} />
          <meshStandardMaterial color="#0E0F12" roughness={0.9} />
        </mesh>
      ))}
      {/* badan mengkilap dengan cetakan */}
      <mesh position={[0, 7.8, 0]} rotation={[0, Math.PI / 2, 0]} castShadow>
        <cylinderGeometry args={[0.43, 0.43, 10.4, 48]} />
        <meshPhysicalMaterial map={label} color="#ffffff" roughness={0.18} clearcoat={1} clearcoatRoughness={0.08} />
      </mesh>
      <mesh position={[0, 13.15, 0]}>
        <cylinderGeometry args={[0.44, 0.44, 0.3, 48]} />
        <meshStandardMaterial color="#D2D5DA" metalness={1} roughness={0.2} />
      </mesh>
      <mesh position={[0, 13.5, 0]}>
        <sphereGeometry args={[0.43, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshPhysicalMaterial color="#1B2A4A" roughness={0.18} clearcoat={1} />
      </mesh>
      {/* klip logam */}
      <mesh position={[0.5, 11.3, 0]} castShadow>
        <capsuleGeometry args={[0.09, 3.4, 6, 12]} />
        <meshStandardMaterial color="#D2D5DA" metalness={1} roughness={0.16} />
      </mesh>
      <mesh position={[0.5, 9.5, 0]}>
        <sphereGeometry args={[0.15, 16, 12]} />
        <meshStandardMaterial color="#D2D5DA" metalness={1} roughness={0.16} />
      </mesh>
    </group>
  )
}
/** Penampang oval-pipih (seperti stabilo asli) untuk diekstrusi sepanjang badan. */
function flatOval(w: number, t: number) {
  const sh = new THREE.Shape()
  const n = 48
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2
    // superelips: sisi agak rata, sudut membulat
    const c = Math.cos(a)
    const sn = Math.sin(a)
    const x = (w / 2) * Math.sign(c) * Math.pow(Math.abs(c), 0.6)
    const y = (t / 2) * Math.sign(sn) * Math.pow(Math.abs(sn), 0.6)
    if (i === 0) sh.moveTo(x, y)
    else sh.lineTo(x, y)
  }
  return sh
}
function extrudeY(shape: THREE.Shape, len: number, bevel = 0.12) {
  const g = new THREE.ExtrudeGeometry(shape, { depth: len, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel * 0.8, bevelSegments: 5, curveSegments: 48 })
  g.rotateX(-Math.PI / 2)
  return g
}

/** Stabilo (highlighter) gaya klasik: badan pipih lebar, tutup beralur dengan klip, ujung pahat. */
function MarkerModel() {
  const label = useMemo(() => labelTex('#F6E85A', '#2B2D31', 'HI-LITE  ·  ela', 512, 96, '800 44px Manrope, sans-serif'), [])
  const body = useMemo(() => extrudeY(flatOval(1.9, 1.05), 7.6), [])
  const cap = useMemo(() => extrudeY(flatOval(1.98, 1.12), 3.6), [])
  const neck = useMemo(() => extrudeY(flatOval(1.2, 0.7), 0.8, 0.08), [])
  return (
    <group>
      {/* ujung pahat stabilo */}
      <mesh position={[0, 0.25, 0]} rotation={[0, 0, 0.5]}>
        <boxGeometry args={[0.5, 0.55, 0.22]} />
        <meshStandardMaterial color="#F9EE7C" roughness={0.85} />
      </mesh>
      <mesh geometry={neck} position={[0, 0.5, 0]} castShadow>
        <meshPhysicalMaterial color="#F6E85A" roughness={0.4} clearcoat={0.4} />
      </mesh>
      <mesh geometry={body} position={[0, 1.35, 0]} castShadow>
        <meshPhysicalMaterial color="#F6E85A" roughness={0.38} clearcoat={0.5} />
      </mesh>
      <mesh position={[0, 5.2, 0.55]}>
        <planeGeometry args={[1.4, 4.4]} />
        <meshStandardMaterial map={label} roughness={0.5} transparent />
      </mesh>
      {/* tutup belakang hitam + klip */}
      <mesh geometry={cap} position={[0, 9.0, 0]} castShadow>
        <meshPhysicalMaterial color="#2B2D31" roughness={0.38} clearcoat={0.5} />
      </mesh>
      <RoundedBox args={[0.55, 2.6, 0.18]} radius={0.08} smoothness={3} position={[0, 10.9, -0.66]}>
        <meshPhysicalMaterial color="#2B2D31" roughness={0.38} clearcoat={0.5} />
      </RoundedBox>
    </group>
  )
}
/** Penghapus putih bersudut lembut dengan sleeve kertas biru. */
function EraserModel() {
  const sleeve = useMemo(() => labelTex('#2F6BB5', '#FFFFFF', 'ERASER', 256, 128, '800 52px Manrope, sans-serif'), [])
  const rubber = useMemo(() => {
    const g = extrudeY(flatOval(1.0, 2.0), 4.0, 0.2)
    g.rotateZ(Math.PI / 2)
    g.translate(2.2, 0.66, 0)
    return g
  }, [])
  return (
    <group>
      <mesh geometry={rubber} castShadow receiveShadow>
        <meshStandardMaterial color="#F4F3EF" roughness={0.92} />
      </mesh>
      <RoundedBox args={[2.6, 1.42, 2.5]} radius={0.12} smoothness={4} position={[0.75, 0.66, 0]} castShadow receiveShadow>
        <meshStandardMaterial attach="material" color="#2F6BB5" roughness={0.55} />
      </RoundedBox>
      <mesh position={[0.75, 1.375, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[2.3, 2.1]} />
        <meshStandardMaterial map={sleeve} roughness={0.55} />
      </mesh>
    </group>
  )
}
// ukuran area klik tiap alat (lebar menutup celah ke tetangganya, panjang sedikit lebih dari bendanya)
const HIT = { pencil: { w: 2, l: 17.4 }, pen: { w: 2, l: 14.6 }, marker: { w: 2.6, l: 13.2 }, eraser: { w: 6.6, l: 3.6 } }
const MODEL: Record<ToolKey, ComponentType> = { pencil: PencilModel, pen: PenModel, marker: MarkerModel, eraser: EraserModel }

const STYLE: Record<ToolKey, { color: string; width: number; erase?: boolean }> = {
  pencil: { color: 'rgba(60,60,66,.85)', width: 3 },
  pen: { color: '#1B2A4A', width: 3.4 },
  marker: { color: 'rgba(250,226,70,.32)', width: 24 },
  eraser: { color: '#000', width: 60, erase: true },
}

/* ---------------------------------------------------------------- isi tempat pensil (pajangan) */
function ColorPencil({ color }: { color: string }) {
  return (
    <group>
      <mesh position={[0, 7.4, 0]} castShadow>
        <cylinderGeometry args={[0.36, 0.36, 13, 6]} />
        <meshStandardMaterial color={color} roughness={0.5} />
      </mesh>
      <mesh position={[0, 14.4, 0]}>
        <coneGeometry args={[0.36, 1, 6]} />
        <meshStandardMaterial color="#E7C79E" roughness={0.9} />
      </mesh>
      <mesh position={[0, 15, 0]}>
        <coneGeometry args={[0.1, 0.3, 8]} />
        <meshStandardMaterial color={color} roughness={0.6} />
      </mesh>
    </group>
  )
}
function Ruler() {
  return (
    <mesh position={[0, 8, 0]} castShadow>
      <boxGeometry args={[2.6, 16, 0.18]} />
      <meshPhysicalMaterial color="#DDEFF5" transparent opacity={0.55} roughness={0.15} clearcoat={1} />
    </mesh>
  )
}
function Brush() {
  return (
    <group>
      <mesh position={[0, 6.5, 0]} castShadow>
        <cylinderGeometry args={[0.32, 0.22, 12, 14]} />
        <meshStandardMaterial color="#2B2D31" roughness={0.35} />
      </mesh>
      <mesh position={[0, 13, 0]}>
        <cylinderGeometry args={[0.3, 0.32, 1.2, 14]} />
        <meshStandardMaterial color="#C9CDD2" metalness={0.9} roughness={0.25} />
      </mesh>
      <mesh position={[0, 14.3, 0]}>
        <coneGeometry args={[0.3, 1.6, 14]} />
        <meshStandardMaterial color="#5A4636" roughness={0.9} />
      </mesh>
    </group>
  )
}

/** Batang di tempat pensil: diketuk = bergoyang, dan wadahnya ikut bergeser sedikit karena getarannya. */
function DecoStick({ dx, dz, rx, rz, kick, onTap, children }: { dx: number; dz: number; rx: number; rz: number; kick: number; onTap: () => void; children: React.ReactNode }) {
  const g = useRef<THREE.Group>(null)
  const st = useRef({ x: 0, z: 0, vx: 0, vz: 0 })
  // ketukan di wadah / isi lain ikut menggetarkan batang ini
  useEffect(() => {
    if (!kick) return
    const s = st.current
    s.vz += (Math.random() - 0.5) * 7
    s.vx += (Math.random() - 0.5) * 5
  }, [kick])
  useFrame((_, dt) => {
    const s = st.current
    dt = Math.min(dt, 0.05)
    s.vx += (-120 * s.x - 5 * s.vx) * dt
    s.vz += (-120 * s.z - 5 * s.vz) * dt
    s.x += s.vx * dt
    s.z += s.vz * dt
    if (g.current) g.current.rotation.set(rx + s.x, 0, rz + s.z)
  })
  return (
    <group
      ref={g}
      position={[dx, 0.5, dz]}
      onPointerDown={(e) => {
        if (EDIT) return // mode edit: klik isi tempat pensil = pilih tempat pensilnya
        e.stopPropagation()
        const s = st.current
        s.vz += (Math.random() < 0.5 ? -1 : 1) * (3 + Math.random() * 2)
        s.vx += (Math.random() - 0.5) * 3
        onTap()
      }}
      onClick={(e) => e.stopPropagation()}
      onPointerOver={(e) => {
        e.stopPropagation()
        document.body.style.cursor = 'pointer'
      }}
      onPointerOut={() => (document.body.style.cursor = '')}
    >
      {children}
    </group>
  )
}

/** Tekstur kawat jaring (diamond mesh) untuk wadah pensil besi. Putih = kawat, hitam = lubang. */
function meshAlpha() {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const g = c.getContext('2d')!
  g.fillStyle = '#000'
  g.fillRect(0, 0, 128, 128)
  g.strokeStyle = '#fff'
  g.lineWidth = 9
  for (let i = -128; i <= 256; i += 32) {
    g.beginPath()
    g.moveTo(i, 0)
    g.lineTo(i + 128, 128)
    g.stroke()
    g.beginPath()
    g.moveTo(i, 128)
    g.lineTo(i + 128, 0)
    g.stroke()
  }
  const t = new THREE.CanvasTexture(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(14, 5)
  t.anisotropy = 8
  return t
}

function Tip({ text, at }: { text: string; at: [number, number, number] }) {
  return (
    <Html position={at} center zIndexRange={[20, 0]} style={{ pointerEvents: 'none' }}>
      <span className="desk-tip">{text}</span>
    </Html>
  )
}

/* ---------------------------------------------------------------- buku + alat */
/** Tempat pensil besi jaring: berdiri sendiri (bisa dipindah terpisah dari buku catatan). */
export function PencilHolder() {
  const wire = useMemo(() => meshAlpha(), [])
  // ketukan: wadah tetap diam, isinya yang bergoyang
  const [kick, setKick] = useState(0)
  const nudge = () => {
    setKick((k) => k + 1)
    sfx.clack()
  }
  return (
    <>
      {/* tempat pensil besi jaring hitam: diketuk = isinya bergoyang */}
      <group position={[H.cx, 0, H.cz]} onPointerDown={(e) => {
        if (EDIT) return // mode edit: biarkan Movable yang menangkap (untuk diseret)
        e.stopPropagation()
        nudge()
      }}>
        <mesh position={[0, H.h / 2, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[H.r, H.r, H.h, 64, 1, true]} />
          <meshStandardMaterial color="#1A1B1E" metalness={0.6} roughness={0.42} alphaMap={wire} alphaTest={0.5} side={THREE.DoubleSide} />
        </mesh>
        <mesh position={[0, H.h, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <torusGeometry args={[H.r, 0.17, 12, 64]} />
          <meshStandardMaterial color="#161719" metalness={0.65} roughness={0.35} />
        </mesh>
        <mesh position={[0, 0.35, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[H.r + 0.08, H.r + 0.08, 0.7, 64, 1, true]} />
          <meshStandardMaterial color="#161719" metalness={0.65} roughness={0.35} side={THREE.DoubleSide} />
        </mesh>
        <mesh position={[0, 0.06, 0]} receiveShadow>
          <cylinderGeometry args={[H.r, H.r, 0.12, 64]} />
          <meshStandardMaterial color="#1A1B1E" metalness={0.5} roughness={0.5} />
        </mesh>
        {/* isinya: klik = goyang, seret = pindah ke mana saja di meja */}
        <DecoStick dx={-1.3} dz={-0.5} rx={-0.12} rz={0.18} kick={kick} onTap={nudge}><ColorPencil color="#D9534F" /></DecoStick>
        <DecoStick dx={1.2} dz={-0.6} rx={-0.08} rz={-0.16} kick={kick} onTap={nudge}><ColorPencil color="#3A78C9" /></DecoStick>
        <DecoStick dx={0.2} dz={1.3} rx={0.18} rz={0.05} kick={kick} onTap={nudge}><Ruler /></DecoStick>
        <DecoStick dx={-0.4} dz={0.4} rx={0.05} rz={-0.05} kick={kick} onTap={nudge}><Brush /></DecoStick>
      </group>
    </>
  )
}

export function NotebookSet({ tool, active, clearAt, onSelect }: { tool: ToolKey | null; active: boolean; clearAt: number; onSelect: (k: ObjKey) => void }) {
  const [hover, setHover] = useState<ObjKey | null>(null)
  const { camera, pointer, raycaster } = useThree()
  const kraftTex = useMemo(() => paperTexture('#B88A58', '#7A5229', 1024, 1440, 8800), [])
  // sisi tumpukan kertas: garis-garis lembar tipis (terlihat tebal & nyata)
  const edgeTex = useMemo(() => {
    const mk = (len: number) =>
      canvasTexture(len, 64, (g, w, h) => {
        g.fillStyle = '#F3F1EA'
        g.fillRect(0, 0, w, h)
        let seed = len
        const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
        for (let y = 0; y < h; y += 1.6) {
          g.fillStyle = `rgba(140,130,110,${0.08 + rnd() * 0.14})`
          g.fillRect(0, y, w, 0.6)
        }
        const sh = g.createLinearGradient(0, 0, 0, h)
        sh.addColorStop(0, 'rgba(255,255,255,0.25)')
        sh.addColorStop(1, 'rgba(0,0,0,0.08)')
        g.fillStyle = sh
        g.fillRect(0, 0, w, h)
      }).tex
    return { x: mk(512), z: mk(512) }
  }, [])

  // halaman = kertas bergaris + lapisan coretan
  const page = useMemo(() => {
    const mk = () => {
      const c = document.createElement('canvas')
      c.width = CW * PX
      c.height = CH * PX
      return c
    }
    const canvas = mk()
    const base = mk()
    const ink = mk()
    const b = base.getContext('2d')!
    b.scale(PX, PX)
    b.fillStyle = '#FBFAF6'
    b.fillRect(0, 0, CW, CH)
    // serat kertas halus
    let seed = 11
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
    for (let i = 0; i < 9000; i++) {
      b.fillStyle = rnd() < 0.5 ? 'rgba(120,110,90,0.05)' : 'rgba(255,255,255,0.35)'
      b.fillRect(rnd() * CW, rnd() * CH, 0.6 + rnd() * 1.6, 0.5)
    }
    // garis kepala + garis-garis biru muda tajam
    b.strokeStyle = '#9DB4D6'
    b.lineWidth = 1.1
    for (let y = 118; y < CH - 50; y += 40) {
      b.beginPath()
      b.moveTo(62, y + 0.5)
      b.lineTo(CW - 26, y + 0.5)
      b.stroke()
    }
    b.strokeStyle = '#7F9CC8'
    b.lineWidth = 1.6
    b.beginPath()
    b.moveTo(62, 78.5)
    b.lineTo(CW - 26, 78.5)
    b.stroke()
    // garis margin merah
    b.strokeStyle = 'rgba(214,92,92,0.7)'
    b.lineWidth = 1.3
    b.beginPath()
    b.moveTo(112.5, 0)
    b.lineTo(112.5, CH)
    b.stroke()
    // kolom tanggal kecil di kanan atas
    b.fillStyle = '#8A93A6'
    b.font = '600 15px Manrope, sans-serif'
    b.fillText('DATE  ____ / ____ / ________', CW - 286, 60)
    // lubang spiral dengan bayangan dalam
    for (let i = 0; i < 17; i++) {
      const y = 34 + (i * (CH - 68)) / 16
      const gr = b.createRadialGradient(26, y - 2, 1, 26, y, 8)
      gr.addColorStop(0, '#BDB9AF')
      gr.addColorStop(1, '#E6E3DC')
      b.fillStyle = gr
      b.beginPath()
      b.arc(26, y, 7, 0, Math.PI * 2)
      b.fill()
    }
    const tex = new THREE.CanvasTexture(canvas)
    tex.colorSpace = THREE.SRGBColorSpace
    tex.anisotropy = 16
    tex.generateMipmaps = true
    tex.minFilter = THREE.LinearMipmapLinearFilter
    const g = canvas.getContext('2d')!
    const compose = () => {
      g.drawImage(base, 0, 0)
      g.drawImage(ink, 0, 0)
      tex.needsUpdate = true
    }
    compose()
    const saved = loadInk()
    if (saved) {
      const im = new Image()
      im.onload = () => {
        ink.getContext('2d')!.drawImage(im, 0, 0, ink.width, ink.height)
        compose()
      }
      im.src = saved
    }
    return { tex, ink, compose }
  }, [])

  useEffect(() => {
    if (!clearAt) return
    page.ink.getContext('2d')!.clearRect(0, 0, page.ink.width, page.ink.height)
    page.compose()
    saveInk(null)
  }, [clearAt, page])

  // halaman baru: halaman lama dibalik ke kiri (lewat spiral), halaman bawahnya bersih
  const flip = useRef<THREE.Group>(null)
  const flipTex = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = CW * PX
    c.height = CH * PX
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    t.anisotropy = 16
    return { c, t }
  }, [])
  const flipAt = useRef(0)
  const newPage = () => {
    if (performance.now() - flipAt.current < 900) return
    flipTex.c.getContext('2d')!.drawImage(page.tex.image as HTMLCanvasElement, 0, 0)
    flipTex.t.needsUpdate = true
    page.ink.getContext('2d')!.clearRect(0, 0, page.ink.width, page.ink.height)
    page.compose()
    saveInk(null)
    flipAt.current = performance.now()
    sfx.flip()
  }
  useFrame(() => {
    const g = flip.current
    if (!g) return
    const k = (performance.now() - flipAt.current) / 900
    g.visible = flipAt.current > 0 && k < 1
    if (!g.visible) return
    const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2
    g.rotation.z = e * Math.PI
    g.position.y = TOP + 0.01 + Math.sin(Math.PI * e) * 0.6
  })

  const stroke = useRef<{ x: number; y: number } | null>(null)
  const pressing = useRef(false)
  const toCanvas = (uv: THREE.Vector2) => ({ x: uv.x * CW, y: (1 - uv.y) * CH })
  const drawTo = (p: { x: number; y: number }) => {
    if (!tool || !stroke.current) return
    const st = STYLE[tool]
    const g = page.ink.getContext('2d')!
    g.save()
    g.setTransform(PX, 0, 0, PX, 0, 0)
    g.globalCompositeOperation = st.erase ? 'destination-out' : 'source-over'
    g.strokeStyle = st.color
    g.lineWidth = st.width
    g.lineCap = tool === 'marker' ? 'square' : 'round'
    g.lineJoin = 'round'
    g.beginPath()
    g.moveTo(stroke.current.x, stroke.current.y)
    g.lineTo(p.x, p.y)
    g.stroke()
    g.restore()
    stroke.current = p
    page.compose()
  }
  const save = useRef<number | null>(null)
  const persist = () => {
    if (save.current) clearTimeout(save.current)
    save.current = window.setTimeout(() => saveInk(page.ink.toDataURL('image/png')), 400)
  }

  // alat yang sedang dipegang mengikuti kursor / jari
  const held = useRef<THREE.Group>(null)
  const plane = useMemo(() => new THREE.Plane(new THREE.Vector3(0, 1, 0), -TOP), [])
  const hit = useMemo(() => new THREE.Vector3(), [])
  useFrame((_, dt) => {
    const g = held.current
    if (!g || !tool) return
    raycaster.setFromCamera(pointer, camera)
    if (!raycaster.ray.intersectPlane(plane, hit)) return
    const lift = pressing.current ? 0 : tool === 'eraser' ? 0.6 : 0.9
    // titik kursor di dunia → koordinat lokal grup induk (buku bisa sudah digeser/diputar di mode edit),
    // supaya ujung alat tepat di bawah kursor
    const want = new THREE.Vector3(hit.x, TOP + lift, hit.z)
    if (g.parent) {
      g.parent.updateWorldMatrix(true, false)
      g.parent.worldToLocal(want)
    }
    // saat menulis langsung menempel (tanpa jeda), saat melayang sedikit dihaluskan
    g.position.lerp(want, pressing.current ? 1 : 1 - Math.pow(0.000001, dt))
  })

  const pageDown = (e: ThreeEvent<PointerEvent>) => {
    if (!tool || !e.uv) return
    e.stopPropagation()
    ;(e.target as Element).setPointerCapture?.(e.pointerId)
    pressing.current = true
    stroke.current = toCanvas(e.uv)
    drawTo({ x: stroke.current.x + 0.01, y: stroke.current.y })
  }
  const pageMove = (e: ThreeEvent<PointerEvent>) => {
    if (!tool || !pressing.current || !e.uv) return
    e.stopPropagation()
    drawTo(toCanvas(e.uv))
  }
  const pageUp = (e: ThreeEvent<PointerEvent>) => {
    if (!pressing.current) return
    e.stopPropagation()
    pressing.current = false
    stroke.current = null
    persist()
  }

  const over = (k: ObjKey) => (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation()
    setHover(k)
    document.body.style.cursor = 'pointer'
  }
  const out = () => {
    setHover(null)
    document.body.style.cursor = ''
  }
  const click = (k: ObjKey) => (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation()
    if (k === 'notebook' && tool) return
    onSelect(k)
  }

  // alat di tangan tidak boleh menghalangi klik ke halaman
  useEffect(() => {
    held.current?.traverse((o) => {
      ;(o as THREE.Mesh).raycast = () => {}
    })
  }, [tool])

  const Held = tool ? MODEL[tool] : null
  return (
    <group>
      {/* buku catatan spiral */}
      <group position={[N.cx, 0, N.cz]} rotation={[0, N.rot, 0]}>
        <group onPointerOver={tool ? undefined : over('notebook')} onPointerOut={out} onClick={click('notebook')}>
          <mesh geometry={slab(N.w + 0.6, N.d + 0.5, 0.16, 0.2, 0.04)} position={[0.2, 0, 0]} castShadow receiveShadow>
            <meshStandardMaterial map={kraftTex} roughness={0.95} />
          </mesh>
          <mesh position={[0, 0.16 + PAGE_T / 2, 0]} castShadow receiveShadow>
            <boxGeometry args={[N.w, PAGE_T, N.d]} />
            <meshStandardMaterial attach="material-0" map={edgeTex.x} roughness={0.95} />
            <meshStandardMaterial attach="material-1" map={edgeTex.x} roughness={0.95} />
            <meshStandardMaterial attach="material-2" color="#F6F4EE" roughness={0.95} />
            <meshStandardMaterial attach="material-3" color="#EDEBE4" roughness={0.95} />
            <meshStandardMaterial attach="material-4" map={edgeTex.z} roughness={0.95} />
            <meshStandardMaterial attach="material-5" map={edgeTex.z} roughness={0.95} />
          </mesh>
          <mesh
            position={[0, TOP + 0.003, 0]}
            rotation={[-Math.PI / 2, 0, 0]}
            onPointerDown={pageDown}
            onPointerMove={pageMove}
            onPointerUp={pageUp}
            receiveShadow
          >
            <planeGeometry args={[N.w - 0.1, N.d - 0.1]} />
            <meshStandardMaterial map={page.tex} roughness={0.92} />
          </mesh>
        </group>
        {/* halaman yang sedang dibalik */}
        <group ref={flip} position={[-N.w / 2 + 0.05, TOP + 0.01, 0]} visible={false}>
          <mesh position={[(N.w - 0.1) / 2, 0, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[N.w - 0.1, N.d - 0.1]} />
            <meshStandardMaterial map={flipTex.t} roughness={0.92} side={THREE.FrontSide} />
          </mesh>
          <mesh position={[(N.w - 0.1) / 2, -0.002, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <planeGeometry args={[N.w - 0.1, N.d - 0.1]} />
            <meshStandardMaterial color="#F4F2EC" roughness={0.95} />
          </mesh>
        </group>
        {/* sudut terlipat: klik = halaman baru */}
        <group
          position={[N.w / 2 - 1.05, TOP + 0.02, N.d / 2 - 1.05]}
          onClick={(e) => {
            e.stopPropagation()
            if (!active) return onSelect('notebook')
            newPage()
          }}
          onPointerOver={(e) => {
            e.stopPropagation()
            setHover('pageturn' as ObjKey)
            document.body.style.cursor = 'pointer'
          }}
          onPointerOut={() => {
            setHover(null)
            document.body.style.cursor = ''
          }}
        >
          <mesh rotation={[-Math.PI / 2, 0, 0]}>
            <shapeGeometry args={[dogEar]} />
            <meshStandardMaterial color="#E4E1D8" roughness={0.9} side={THREE.DoubleSide} />
          </mesh>
          <mesh position={[0.2, 0.02, 0.2]}>
            <boxGeometry args={[2.2, 0.1, 2.2]} />
            <meshBasicMaterial transparent opacity={0} depthWrite={false} />
          </mesh>
        </group>
        {/* spiral emas */}
        {Array.from({ length: 17 }, (_, i) => (
          <mesh key={i} position={[-N.w / 2 + 0.2, TOP / 2 + 0.05, -N.d / 2 + 0.7 + i * ((N.d - 1.4) / 16)]} rotation={[0, 0, 0.25]} castShadow>
            <torusGeometry args={[TOP / 2 + 0.28, 0.06, 12, 48, Math.PI * 1.7]} />
            <meshStandardMaterial color="#B48A4B" metalness={0.95} roughness={0.28} />
          </mesh>
        ))}
      </group>


      {/* pensil, pulpen, stabilo rebahan di samping buku: klik buat ambil */}
      {(Object.keys(OBJ.tools) as (keyof typeof OBJ.tools)[]).map((k) => {
        if (tool === k) return null
        const [x, z, rot] = OBJ.tools[k]
        const M = MODEL[k]
        const r = k === 'marker' ? 0.38 : k === 'pen' ? 0.43 : 0.37
        return (
          <group key={k} position={[x, r, z]} rotation={[0, rot, 0]} scale={hover === k ? 1.05 : 1} onPointerOver={over(k)} onPointerOut={out} onClick={click(k)}>
            <group rotation={[-Math.PI / 2, 0, 0]}>
              <M />
            </group>
          </group>
        )
      })}
      {/* area klik tak terlihat per alat: menutup celah antar alat & tetap ada walau alatnya sedang dipegang,
          jadi ganti alat / taruh balik tidak pernah meleset keluar fokus */}
      {(Object.keys(OBJ.tools) as (keyof typeof OBJ.tools)[]).map((k) => {
        const [x, z, rot] = OBJ.tools[k]
        const { w, l } = HIT[k]
        return (
          <group key={'hit-' + k} position={[x, 0, z]} rotation={[0, rot, 0]}>
            <mesh position={[0, 0.9, 0.4 - l / 2]} onPointerOver={over(k)} onPointerOut={out} onClick={click(k)}>
              <boxGeometry args={[w, 1.8, l]} />
              <meshBasicMaterial transparent opacity={0} depthWrite={false} />
            </mesh>
          </group>
        )
      })}
      <group position={[OBJ.eraser.cx, 0, OBJ.eraser.cz]} rotation={[0, OBJ.eraser.rot, 0]}>
        <mesh position={[0, 0.9, 0]} onPointerOver={over('eraser')} onPointerOut={out} onClick={click('eraser')}>
          <boxGeometry args={[HIT.eraser.w, 1.8, HIT.eraser.l]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
      </group>
      {hover && hover !== 'notebook' && hover !== 'eraser' && (hover as string) !== 'pageturn' && <Tip text={`${LABEL[hover]} · pick up`} at={[OBJ.tools[hover as 'pen'][0], 1.2, OBJ.tools[hover as 'pen'][1]]} />}

      {/* penghapus */}
      {tool !== 'eraser' && (
        <group position={[OBJ.eraser.cx, 0, OBJ.eraser.cz]} rotation={[0, OBJ.eraser.rot, 0]} scale={hover === 'eraser' ? 1.06 : 1} onPointerOver={over('eraser')} onPointerOut={out} onClick={click('eraser')}>
          <EraserModel />
        </group>
      )}
      {hover === 'eraser' && <Tip text="Eraser · pick up" at={[OBJ.eraser.cx, 1.2, OBJ.eraser.cz]} />}
      {hover === 'notebook' && !active && <Tip text={LABEL.notebook} at={[N.cx, 2, N.cz]} />}
      {(hover as string) === 'pageturn' && <Tip text="New page" at={[N.cx + N.w / 2 - 1.5, 2, N.cz + N.d / 2 - 1.5]} />}

      {/* alat di tangan */}
      {Held && (
        <group ref={held} position={[N.cx, TOP + 1, N.cz]}>
          <group rotation={tool === 'eraser' ? [0, 0.3, 0] : [0.42, 0, -0.5]}>
            <Held />
          </group>
        </group>
      )}
    </group>
  )
}

