// Charger MacBook: adaptor USB-C putih di stop kontak, kabel MagSafe yang turun
// di dinding, menyusur tepi belakang meja, lalu masuk ke sisi kiri MacBook.
// Ujung-ujung kabel dibaca dari posisi dunia dua titik jangkar, jadi kabel tetap
// nyambung walau laptop atau stop kontak digeser di mode edit (atau laptop terangkat saat hover).
import { useMemo, useRef, type RefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { OBJ, STAND_TILT } from './scene'

const T = (STAND_TILT * Math.PI) / 180
const WHITE = { color: '#F7F6F2', roughness: 0.32, clearcoat: 0.4, clearcoatRoughness: 0.25 }
const CABLE = '#2C3242' // kabel MagSafe warna Midnight

/** Posisi port MagSafe di sisi kiri MacBook (dekat engsel), koordinat dasar meja. */
const PORT = (() => {
  const { plate } = OBJ.stand
  const ly = 0.09 + OBJ.mac.h * 0.5
  const lz = -OBJ.mac.inset - OBJ.mac.d + 2.6
  return new THREE.Vector3(
    OBJ.stand.cx - OBJ.mac.w / 2,
    plate.frontY + ly * Math.cos(T) - lz * Math.sin(T),
    plate.frontZ + ly * Math.sin(T) + lz * Math.cos(T),
  )
})()

/** Konektor MagSafe 3 (pipih lebar, warna Midnight, lampu di permukaan atas) di sisi kiri MacBook. Taruh di dalam grup laptop. */
export function MagSafePlug({ anchor }: { anchor: RefObject<THREE.Object3D | null> }) {
  return (
    <group position={PORT.toArray()} rotation={[T, 0, 0]}>
      {/* ujung logam magnet yang menempel ke port */}
      <RoundedBox args={[0.16, 0.42, 1.55]} radius={0.06} smoothness={2} position={[-0.08, 0, 0]}>
        <meshStandardMaterial color="#C9CCD2" metalness={0.9} roughness={0.25} />
      </RoundedBox>
      <RoundedBox args={[1.4, 0.52, 1.72]} radius={0.16} smoothness={3} position={[-0.86, 0, 0]} castShadow>
        <meshStandardMaterial color="#2B303C" metalness={0.65} roughness={0.32} />
      </RoundedBox>
      {/* lampu indikator di atas: oranye = sedang mengisi */}
      <mesh position={[-0.86, 0.262, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.065, 16]} />
        <meshBasicMaterial color="#FF9A1F" toneMapped={false} />
      </mesh>
      <mesh position={[-1.7, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.2, 0.24, 0.35, 14]} />
        <meshStandardMaterial color={CABLE} roughness={0.75} />
      </mesh>
      <object3D ref={anchor} position={[-1.85, 0, 0]} />
    </group>
  )
}

/**
 * Adaptor daya USB-C 30W putih (colokan EU bulat), seperti punya Ela:
 * badan kotak pipih, kepala colokan di pojok atas-belakang, pin sejajar badan → badan menonjol keluar
 * dari dinding dan sedikit menggantung di bawah stop kontak; port USB-C di sisi depan.
 * Taruh di grup stop kontak (titik tengahnya).
 */
const AD = { t: 2.85, s: 6.2, gap: 1.6 } // tebal, sisi, jarak badan dari dinding (leher kepala colokan)
export function WallAdapter({ anchor }: { anchor: RefObject<THREE.Object3D | null> }) {
  const z0 = 0.55 + AD.gap // muka belakang badan
  const cy = -AD.s / 2 + 1.55 // pin di pojok atas → badan turun ke bawah
  const seam = '#DAD8D2'
  return (
    <group>
      {/* colokan bulat EU: masuk penuh ke cekungan stop kontak (dasar cekungan z≈0.06, mulut z≈0.55) */}
      <mesh position={[0, 0, (0.08 + z0) / 2]} rotation={[Math.PI / 2, 0, 0]} scale={[1, 1, 0.84]} castShadow receiveShadow>
        <cylinderGeometry args={[1.42, 1.22, z0 - 0.08, 40]} />
        <meshPhysicalMaterial {...WHITE} />
      </mesh>
      {/* tepi membulat di pangkal colokan, menyatu ke badan */}
      <mesh position={[0, 0, z0 - 0.05]} rotation={[Math.PI / 2, 0, 0]} scale={[1, 1, 0.84]}>
        <cylinderGeometry args={[1.62, 1.42, 0.22, 40]} />
        <meshPhysicalMaterial {...WHITE} />
      </mesh>
      {/* badan adaptor */}
      <RoundedBox args={[AD.t, AD.s, AD.s]} radius={0.85} smoothness={4} position={[0, cy, z0 + AD.s / 2]} castShadow receiveShadow>
        <meshPhysicalMaterial {...WHITE} />
      </RoundedBox>
      {/* garis sambungan kepala colokan (kuadran atas-belakang) di kedua sisi */}
      {[1, -1].map((side) => (
        <group key={side} position={[side * (AD.t / 2 + 0.005), 0, 0]}>
          <mesh position={[0, -1.5, z0 + 1.6]}>
            <boxGeometry args={[0.012, 0.035, 3.2]} />
            <meshBasicMaterial color={seam} />
          </mesh>
          <mesh position={[0, 0, z0 + 3.2]}>
            <boxGeometry args={[0.012, 3.0, 0.035]} />
            <meshBasicMaterial color={seam} />
          </mesh>
        </group>
      ))}
      {/* colokan USB-C putih di sisi depan + pelindung kabel */}
      <mesh position={[0, -0.6, z0 + AD.s + 0.85]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <capsuleGeometry args={[0.34, 1.2, 6, 14]} />
        <meshPhysicalMaterial {...WHITE} color="#F1F0EC" />
      </mesh>
      <object3D ref={anchor} position={[0, -0.6, z0 + AD.s + 1.9]} />
    </group>
  )
}

const _a = new THREE.Vector3()
const _b = new THREE.Vector3()

/** Kabel di antara dua jangkar; dibangun ulang hanya saat salah satu ujungnya berpindah. */
export function ChargerCable({ from, to }: { from: RefObject<THREE.Object3D | null>; to: RefObject<THREE.Object3D | null> }) {
  const mesh = useRef<THREE.Mesh>(null)
  const last = useRef({ a: new THREE.Vector3(1e9, 0, 0), b: new THREE.Vector3(1e9, 0, 0) })
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ color: CABLE, roughness: 0.72 }), [])
  useFrame(() => {
    const m = mesh.current
    if (!m || !from.current || !to.current) return
    from.current.getWorldPosition(_a)
    to.current.getWorldPosition(_b)
    if (_a.distanceToSquared(last.current.a) < 1e-4 && _b.distanceToSquared(last.current.b) < 1e-4) return
    last.current.a.copy(_a)
    last.current.b.copy(_b)
    const a = _a
    const b = _b
    const R = 0.2
    const y0 = R + 0.02 // tergeletak di meja
    const zBack = 1.3 // menyusur tepi belakang, dekat dinding
    const dir = Math.sign(b.x - a.x) || 1
    const pts = [
      a.clone(),
      new THREE.Vector3(a.x - 1.3, a.y - 0.5, a.z + 0.2),
      // menjuntai lembut dari sisi laptop ke meja
      new THREE.Vector3(a.x - 2.8, a.y * 0.6, a.z + 0.9),
      new THREE.Vector3(a.x - 4.2, a.y * 0.22, a.z + 1.2),
      // menyentuh meja lalu melengkung bulat ke belakang (huruf U, bukan V)
      new THREE.Vector3(a.x - 5.4, y0 + 0.05, a.z + 0.2),
      new THREE.Vector3(a.x - 6.2, y0, a.z - 2.6),
      new THREE.Vector3(a.x - 5.6, y0, a.z - 6.5),
      new THREE.Vector3(a.x - 3.6, y0, (a.z + zBack) / 2 - 2),
      new THREE.Vector3(a.x - 0.4 * dir, y0, zBack + 0.5),
      new THREE.Vector3(a.x + 2.5 * dir, y0, zBack),
      new THREE.Vector3(b.x - 2.6 * dir, y0, zBack),
      // naik dari meja, menjuntai ke depan adaptor (port USB-C di sisi depan)
      new THREE.Vector3(b.x - 0.5 * dir, y0 + 0.1, zBack + 0.3),
      new THREE.Vector3(b.x, 2.6, zBack + 1.2),
      new THREE.Vector3(b.x, b.y * 0.5, b.z * 0.55),
      new THREE.Vector3(b.x, b.y - 5.5, b.z + 0.6),
      new THREE.Vector3(b.x, b.y - 1.8, b.z + 1.3),
      new THREE.Vector3(b.x, b.y - 0.25, b.z + 0.6),
      b.clone(),
    ]
    const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal')
    m.geometry.dispose()
    m.geometry = new THREE.TubeGeometry(curve, 260, R, 8, false)
  })
  return <mesh ref={mesh} material={mat} castShadow receiveShadow raycast={() => null} />
}
