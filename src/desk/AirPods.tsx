import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { OBJ } from './scene'

const deg = THREE.MathUtils.degToRad
// ukuran case AirPods asli: 4,43 × 5,35 × 2,13 cm (lebar × tinggi × tebal)
const W = 5.05
const H = 4.75
const D = 2.13
const BODY = 2.95
const WHITE = { color: '#F7F7F5', roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.08, metalness: 0 }

/** kebulatan case: E1 = sudut atas-bawah (makin besar makin bulat), E2 = sisi tebal */
const E1 = 0.5
const E2 = 0.78
const sgnPow = (v: number, e: number) => Math.sign(v) * Math.pow(Math.abs(v), e)

/**
 * Case AirPods dari superellipsoid: semua sisi membulat lembut seperti aslinya
 * (bukan kotak bersudut). Dipotong di garis engsel menjadi badan & tutup.
 * y dari y0 sampai y1 (0 = alas case), z = tebal.
 */
function caseShell(y0: number, y1: number) {
  const a = W / 2
  const b = H / 2
  const d = D / 2
  const e1 = E1 // kebulatan atas-bawah
  const e2 = E2 // kebulatan sisi tebal
  const vOf = (y: number) => Math.asin(Math.max(-1, Math.min(1, sgnPow((y - b) / b, 1 / e1))))
  const v0 = vOf(y0)
  const v1 = vOf(y1)
  const NU = 72
  const NV = 40
  const pos: number[] = []
  const idx: number[] = []
  for (let j = 0; j <= NV; j++) {
    const v = v0 + ((v1 - v0) * j) / NV
    const cv = sgnPow(Math.cos(v), e1)
    const y = b + b * sgnPow(Math.sin(v), e1)
    for (let i = 0; i <= NU; i++) {
      const u = -Math.PI + (2 * Math.PI * i) / NU
      pos.push(a * cv * sgnPow(Math.cos(u), e2), y, d * cv * sgnPow(Math.sin(u), e2))
    }
  }
  for (let j = 0; j < NV; j++)
    for (let i = 0; i < NU; i++) {
      const p = j * (NU + 1) + i
      idx.push(p, p + NU + 1, p + 1, p + 1, p + NU + 1, p + NU + 2)
    }
  let g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setIndex(idx)
  g = mergeVertices(g, 1e-4)
  g.computeVertexNormals()
  return g
}

/** Penampang case di ketinggian y (untuk tutup bagian dalam di garis engsel). */
/** posisi & ukuran cekungan earbud di tutup (x, jari-jari x, jari-jari z) */
const CUP = { x: 1.14, rx: 0.74, rz: 0.5, depth: 0.62 }

function seamCap(y: number, cups = false) {
  const a = W / 2
  const b = H / 2
  const d = D / 2
  const v = Math.asin(sgnPow((y - b) / b, 1 / E1))
  const cv = Math.pow(Math.cos(v), E1)
  const sh = new THREE.Shape()
  for (let i = 0; i <= 72; i++) {
    const u = -Math.PI + (2 * Math.PI * i) / 72
    const x = a * cv * sgnPow(Math.cos(u), E2) * 0.985
    const z = d * cv * sgnPow(Math.sin(u), E2) * 0.985
    if (i === 0) sh.moveTo(x, -z)
    else sh.lineTo(x, -z)
  }
  // tutup: dua lubang cekung tempat kepala earbud masuk saat ditutup
  if (cups)
    for (const k of [-1, 1]) {
      const h = new THREE.Path()
      h.absellipse(k * CUP.x, 0.05, CUP.rx, CUP.rz, 0, Math.PI * 2, true, 0)
      sh.holes.push(h)
    }
  return new THREE.ShapeGeometry(sh, 32)
}

/** Bayangan kontak lembut (radial) supaya benda menempel di meja, tidak melayang. */
function useBlob() {
  return useMemo(() => {
    const c = document.createElement('canvas')
    c.width = c.height = 128
    const g = c.getContext('2d')!
    const r = g.createRadialGradient(64, 64, 4, 64, 64, 62)
    r.addColorStop(0, 'rgba(0,0,0,0.55)')
    r.addColorStop(0.5, 'rgba(0,0,0,0.22)')
    r.addColorStop(1, 'rgba(0,0,0,0)')
    g.fillStyle = r
    g.fillRect(0, 0, 128, 128)
    const t = new THREE.CanvasTexture(c)
    return t
  }, [])
}
function Blob({ tex, at, sx, sz, rot = 0, o = 1 }: { tex: THREE.Texture; at: [number, number]; sx: number; sz: number; rot?: number; o?: number }) {
  return (
    <mesh position={[at[0], 0.015, at[1]]} rotation={[-Math.PI / 2, 0, rot]} renderOrder={1}>
      <planeGeometry args={[sx, sz]} />
      <meshBasicMaterial map={tex} transparent opacity={o} depthWrite={false} toneMapped={false} />
    </mesh>
  )
}


const YAW = 0.35
const PAD_R = 4.3
const PAD_H = 0.62

/** Profil pad charger bulat: alas datar, tepi membulat lembut, atas sedikit cekung. */
function padGeo() {
  const pts: THREE.Vector2[] = [new THREE.Vector2(0, 0)]
  const r = PAD_R
  const e = 0.28
  pts.push(new THREE.Vector2(r - e, 0))
  for (let i = 0; i <= 10; i++) {
    const a = -Math.PI / 2 + (i / 10) * Math.PI
    pts.push(new THREE.Vector2(r - e + Math.cos(a) * e, PAD_H / 2 + Math.sin(a) * (PAD_H / 2)))
  }
  pts.push(new THREE.Vector2(r - 0.5, PAD_H - 0.02), new THREE.Vector2(r - 0.9, PAD_H - 0.05), new THREE.Vector2(0, PAD_H - 0.05))
  return new THREE.LatheGeometry(pts, 96)
}

/** Earbud AirPods yang duduk di dalam case: kepala bulat menyembul dengan grill gelap & sensor. */
function BudInCase({ x, side }: { x: number; side: 1 | -1 }) {
  return (
    <group position={[x, BODY - 0.25, 0.08]} rotation={[0.25, side * 0.35, side * -0.18]}>
      <mesh position={[0, 0.45, 0]} scale={[1, 0.95, 0.92]} castShadow>
        <sphereGeometry args={[0.78, 40, 28]} />
        <meshPhysicalMaterial {...WHITE} />
      </mesh>
      {/* ujung silikon ke arah dalam */}
      <mesh position={[-side * 0.55, 0.3, 0.05]} scale={[0.7, 0.75, 0.75]}>
        <sphereGeometry args={[0.55, 28, 20]} />
        <meshPhysicalMaterial {...WHITE} roughness={0.35} />
      </mesh>
      {/* grill speaker */}
      <mesh position={[side * 0.18, 0.92, 0.42]} rotation={[-0.75, 0, side * 0.5]}>
        <circleGeometry args={[0.24, 24]} />
        <meshStandardMaterial color="#1C1C1E" roughness={0.9} />
      </mesh>
      <mesh position={[side * 0.18, 0.92, 0.42]} rotation={[-0.75, 0, side * 0.5]} scale={[1.9, 0.6, 1]}>
        <circleGeometry args={[0.15, 20]} />
        <meshStandardMaterial color="#111113" roughness={0.8} />
      </mesh>
      {/* sensor kecil */}
      <mesh position={[side * -0.1, 0.62, 0.72]} rotation={[-0.2, 0, 0]}>
        <circleGeometry args={[0.07, 14]} />
        <meshStandardMaterial color="#2A2A2C" roughness={0.6} />
      </mesh>
    </group>
  )
}

/**
 * AirPods Pro: case putih mengkilap berdiri di atas pad charger bulat,
 * kedua earbud tersimpan di dalam. Awalnya tertutup; diklik → tutup terbuka
 * ke belakang dengan pegas, lampu status hijau, musik main.
 */
export function AirPods({ open, reduced }: { open: boolean; reduced: boolean }) {
  const lid = useRef<THREE.Group>(null)
  const led = useRef<THREE.MeshBasicMaterial>(null)
  const body = useMemo(() => caseShell(0, BODY), [])
  const top = useMemo(() => caseShell(BODY, H), [])
  const capBody = useMemo(() => seamCap(BODY - 0.001), [])
  const capLid = useMemo(() => seamCap(BODY + 0.001, true), [])
  // cekungan berbentuk setengah bola pipih di dalam tutup
  const cupGeo = useMemo(() => new THREE.SphereGeometry(1, 40, 16, 0, Math.PI * 2, 0, Math.PI / 2), [])
  const blob = useBlob()
  const pad = useMemo(() => padGeo(), [])
  const cable = useMemo(() => {
    const [cx, cz] = OBJ.airpods.case
    const c = new THREE.CatmullRomCurve3([
      new THREE.Vector3(cx + Math.cos(-2.3) * PAD_R, 0.3, cz + Math.sin(-2.3) * PAD_R),
      new THREE.Vector3(cx + Math.cos(-2.3) * (PAD_R + 1.4), 0.22, cz + Math.sin(-2.3) * (PAD_R + 1.4)),
      new THREE.Vector3(cx - 6, 0.22, cz - 6.5),
      new THREE.Vector3(cx - 4, 0.22, cz - 11),
      new THREE.Vector3(cx - 7, 0.22, cz - 15.5),
    ])
    return new THREE.TubeGeometry(c, 80, 0.22, 12, false)
  }, [])
  // tutup pakai pegas teredam: membuka cepat lalu sedikit memantul, menutup "klik"
  const spring = useRef({ x: 0, v: 0 })
  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 1 / 30)
    const want = open ? -deg(105) : 0
    const sp = spring.current
    if (reduced) {
      sp.x = want
      sp.v = 0
    } else {
      const k = open ? 90 : 160
      const c = open ? 11 : 20
      sp.v += (k * (want - sp.x) - c * sp.v) * dt
      sp.x += sp.v * dt
      if (!open && sp.x > 0) {
        sp.x = 0
        sp.v = 0
      }
    }
    if (lid.current) lid.current.rotation.x = sp.x
    if (led.current) led.current.color.set(open ? '#4CF07D' : '#E9B44C')
  })
  const [cx, cz] = OBJ.airpods.case
  return (
    <group>
      {/* bayangan kontak pad */}
      <Blob tex={blob} at={[cx, cz]} sx={PAD_R * 2.5} sz={PAD_R * 2.5} o={0.7} />
      {/* pad charger nirkabel + kabel */}
      <mesh geometry={pad} position={[cx, 0, cz]} castShadow receiveShadow>
        <meshPhysicalMaterial color="#F4F4F2" roughness={0.3} clearcoat={0.4} clearcoatRoughness={0.3} />
      </mesh>
      <mesh position={[cx, PAD_H - 0.045, cz]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[PAD_R - 0.9, 64]} />
        <meshStandardMaterial color="#ECECE9" roughness={0.6} />
      </mesh>
      <mesh geometry={cable} castShadow>
        <meshStandardMaterial color="#F2F2F0" roughness={0.45} />
      </mesh>
      {/* case berdiri: tutup membuka ke belakang */}
      <group position={[cx, PAD_H - 0.05, cz]} rotation={[0, YAW, 0]}>
      <group>
        <mesh geometry={body} castShadow receiveShadow>
          <meshPhysicalMaterial {...WHITE} />
        </mesh>
        <mesh geometry={capBody} position={[0, BODY - 0.01, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <meshStandardMaterial color="#E9E9E6" roughness={0.45} />
        </mesh>
        {/* dua lubang earbud */}
        {[-1, 1].map((k) => (
          <group key={k} position={[k * 1.14, BODY + 0.002, 0.05]} rotation={[-Math.PI / 2, 0, 0]}>
            <mesh scale={[1, 0.62, 1]}>
              <circleGeometry args={[0.62, 28]} />
              <meshStandardMaterial color="#BDBEBB" roughness={0.5} />
            </mesh>
          </group>
        ))}
        {/* earbud di dalam case */}
        <BudInCase x={-1.14} side={-1} />
        <BudInCase x={1.14} side={1} />
        {/* lampu status di depan */}
        <mesh position={[0, BODY * 0.52, D / 2 - 0.02]}>
          <circleGeometry args={[0.07, 12]} />
          <meshBasicMaterial ref={led} color="#E9B44C" toneMapped={false} />
        </mesh>
        <group ref={lid} position={[0, BODY, -D / 2 + 0.12]}>
          <group position={[0, -BODY, D / 2 - 0.12]}>
            <mesh geometry={top} castShadow>
              <meshPhysicalMaterial {...WHITE} />
            </mesh>
            <mesh geometry={capLid} position={[0, BODY + 0.01, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <meshStandardMaterial color="#E9E9E6" roughness={0.45} side={THREE.DoubleSide} />
            </mesh>
            {/* dua cekungan earbud di dalam tutup (terlihat saat tutup terbuka) */}
            {[-1, 1].map((k) => (
              <mesh key={k} geometry={cupGeo} position={[k * CUP.x, BODY + 0.01, 0.05]} scale={[CUP.rx, CUP.depth, CUP.rz]}>
                <meshStandardMaterial color="#DCDCD8" roughness={0.5} side={THREE.BackSide} />
              </mesh>
            ))}
          </group>
          {/* engsel perak */}
          <mesh rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.09, 0.09, 0.7, 12]} />
            <meshStandardMaterial color="#B9BDC2" metalness={1} roughness={0.2} />
          </mesh>
        </group>
      </group>
      </group>
    </group>
  )
}
