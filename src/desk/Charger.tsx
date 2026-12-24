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

/** Colokan MagSafe 3 yang menempel di sisi kiri MacBook. Taruh di dalam grup laptop. */
export function MagSafePlug({ anchor }: { anchor: RefObject<THREE.Object3D | null> }) {
  return (
    <group position={PORT.toArray()} rotation={[T, 0, 0]}>
      <RoundedBox args={[1.5, 0.42, 1.05]} radius={0.18} smoothness={3} position={[-0.75, 0, 0]} castShadow>
        <meshStandardMaterial color="#2E3445" metalness={0.55} roughness={0.38} />
      </RoundedBox>
      {/* lampu indikator: hijau = sudah penuh */}
      <mesh position={[-0.42, 0.212, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.07, 14]} />
        <meshBasicMaterial color="#5BE37A" toneMapped={false} />
      </mesh>
      {/* pelindung kabel */}
      <mesh position={[-1.75, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.2, 0.26, 0.6, 14]} />
        <meshStandardMaterial color={CABLE} roughness={0.7} />
      </mesh>
      <object3D ref={anchor} position={[-2, 0, 0]} />
    </group>
  )
}

/** Adaptor daya USB-C putih yang dicolok ke stop kontak. Taruh di grup stop kontak (titik tengahnya). */
export function WallAdapter({ anchor }: { anchor: RefObject<THREE.Object3D | null> }) {
  return (
    <group>
      <RoundedBox args={[5.6, 5.6, 2.7]} radius={0.9} smoothness={4} position={[0, 0, 1.85]} castShadow receiveShadow>
        <meshPhysicalMaterial {...WHITE} />
      </RoundedBox>
      {/* colokan USB-C di sisi bawah + pelindung kabel */}
      <RoundedBox args={[1.15, 1.2, 0.62]} radius={0.2} smoothness={3} position={[0, -3.2, 1.85]} castShadow>
        <meshPhysicalMaterial {...WHITE} color="#EFEEEA" />
      </RoundedBox>
      <mesh position={[0, -4.05, 1.85]} castShadow>
        <cylinderGeometry args={[0.2, 0.26, 0.6, 14]} />
        <meshStandardMaterial color={CABLE} roughness={0.7} />
      </mesh>
      <object3D ref={anchor} position={[0, -4.3, 1.85]} />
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
      new THREE.Vector3(a.x - 2.6, a.y * 0.55, a.z + 0.6),
      new THREE.Vector3(a.x - 3.2, y0 + 0.4, a.z + 0.4),
      new THREE.Vector3(a.x - 3.0, y0, a.z - 1.6),
      new THREE.Vector3(a.x - 2.0, y0, (a.z + zBack) / 2),
      new THREE.Vector3(a.x - 0.4 * dir, y0, zBack + 0.5),
      new THREE.Vector3(a.x + 2.5 * dir, y0, zBack),
      new THREE.Vector3(b.x - 2.6 * dir, y0, zBack),
      // naik ke dinding
      new THREE.Vector3(b.x - 0.5 * dir, y0 + 0.15, zBack - 0.35),
      new THREE.Vector3(b.x, 2.5, R + 0.25),
      new THREE.Vector3(b.x, Math.max(3, b.y - 3.5), R + 0.3),
      new THREE.Vector3(b.x, b.y - 1.2, (b.z + R) / 2),
      b.clone(),
    ]
    const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal')
    m.geometry.dispose()
    m.geometry = new THREE.TubeGeometry(curve, 260, R, 8, false)
  })
  return <mesh ref={mesh} material={mat} castShadow receiveShadow raycast={() => null} />
}
