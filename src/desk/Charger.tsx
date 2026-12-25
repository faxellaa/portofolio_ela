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
      {/* ujung logam magnet masuk ke port (tersembunyi), badan konektor menempel rapat ke sisi MacBook */}
      <RoundedBox args={[0.3, 0.4, 1.5]} radius={0.06} smoothness={2} position={[0.1, 0, 0]}>
        <meshStandardMaterial color="#C9CCD2" metalness={0.9} roughness={0.25} />
      </RoundedBox>
      <RoundedBox args={[1.4, 0.52, 1.72]} radius={0.16} smoothness={3} position={[-0.68, 0, 0]} castShadow>
        <meshStandardMaterial color="#2B303C" metalness={0.65} roughness={0.32} />
      </RoundedBox>
      {/* lampu indikator di atas: oranye = sedang mengisi */}
      <mesh position={[-0.68, 0.262, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.065, 16]} />
        <meshBasicMaterial color="#FF9A1F" toneMapped={false} />
      </mesh>
      <mesh position={[-1.52, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.2, 0.24, 0.35, 14]} />
        <meshStandardMaterial color={CABLE} roughness={0.75} />
      </mesh>
      <object3D ref={anchor} position={[-1.67, 0, 0]} />
    </group>
  )
}

/**
 * Adaptor daya USB-C 30W putih (colokan EU bulat), seperti punya Ela.
 * Pin colokan sejajar muka adaptor, jadi saat dicolok badannya menonjol tegak lurus dari dinding.
 * Kepala colokan = kuadran atas di sisi dinding (ada garis sambungan L); lehernya masuk ke lubang stop kontak.
 * Kabel USB-C dicolok ke kepala adaptor di sisi depan (menghadap kita), sepertiga dari atas.
 * Taruh di grup stop kontak (titik tengahnya).
 */
const AD = { t: 2.85, s: 6.2, gap: 1.5 } // tebal, sisi, panjang leher kepala colokan
export function WallAdapter({ anchor }: { anchor: RefObject<THREE.Object3D | null> }) {
  const z0 = 0.55 + AD.gap // muka belakang badan (sisi dinding)
  const top = AD.s / 4 // pin di tengah kuadran atas → badan turun ke bawah
  const cy = top - AD.s / 2
  const usbY = top - AD.s * 0.35
  const seam = '#CFCBC3'
  return (
    <group>
      {/* leher kepala colokan: ramping lonjong, masuk ke cekungan stop kontak dengan celah gelap di sekelilingnya */}
      <mesh position={[0, 0, (0.08 + z0 + 0.2) / 2]} rotation={[Math.PI / 2, 0, 0]} scale={[1, 1, 0.82]} castShadow receiveShadow>
        <cylinderGeometry args={[1.02, 0.82, z0 + 0.2 - 0.08, 40]} />
        <meshPhysicalMaterial {...WHITE} />
      </mesh>
      {/* bayangan kontak di dasar lubang, tempat leher colokan masuk */}
      <mesh position={[0, 0, 0.066]} scale={[1, 0.82, 1]}>
        <ringGeometry args={[0.8, 1.5, 40]} />
        <meshBasicMaterial color="#000" transparent opacity={0.22} depthWrite={false} />
      </mesh>
      {/* badan adaptor */}
      <RoundedBox args={[AD.t, AD.s, AD.s]} radius={0.85} smoothness={4} position={[0, cy, z0 + AD.s / 2]} castShadow receiveShadow>
        <meshPhysicalMaterial {...WHITE} />
      </RoundedBox>
      {/* garis sambungan kepala colokan (huruf L) di kedua sisi lebar */}
      {[1, -1].map((side) => (
        <group key={side} position={[side * (AD.t / 2 + 0.004), 0, 0]}>
          <mesh position={[0, top - AD.s / 2, z0 + AD.s / 4 + 0.2]}>
            <boxGeometry args={[0.008, 0.022, AD.s / 2 - 0.4]} />
            <meshBasicMaterial color={seam} />
          </mesh>
          <mesh position={[0, top - AD.s / 4 + 0.2, z0 + AD.s / 2]}>
            <boxGeometry args={[0.008, AD.s / 2 - 0.4, 0.022]} />
            <meshBasicMaterial color={seam} />
          </mesh>
        </group>
      ))}
      {/* colokan USB-C putih yang dicolok ke kepala adaptor (sisi depan) */}
      <mesh position={[0, usbY, z0 + AD.s + 0.04]}>
        <boxGeometry args={[0.9, 0.42, 0.06]} />
        <meshStandardMaterial color="#B9B6AE" roughness={0.6} />
      </mesh>
      <mesh position={[0, usbY, z0 + AD.s + 0.95]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <capsuleGeometry args={[0.32, 1.25, 6, 14]} />
        <meshPhysicalMaterial {...WHITE} color="#F1F0EC" />
      </mesh>
      <object3D ref={anchor} position={[0, usbY, z0 + AD.s + 2.0]} />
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
      new THREE.Vector3(a.x - 1.1, a.y - 0.35, a.z),
      // menjuntai dari sisi laptop, terus mengarah ke belakang (tidak menyilang dirinya sendiri)
      new THREE.Vector3(a.x - 2.3, a.y * 0.55, a.z - 1.2),
      new THREE.Vector3(a.x - 2.9, y0 + 0.5, a.z - 3.4),
      new THREE.Vector3(a.x - 2.6, y0, a.z - 6),
      new THREE.Vector3(a.x - 1.2, y0, Math.min(a.z - 8, zBack + 2.6)),
      new THREE.Vector3(a.x + 0.4 * dir, y0, zBack + 0.6),
      new THREE.Vector3(a.x + 2.5 * dir, y0, zBack),
      new THREE.Vector3(b.x - 2.6 * dir, y0, zBack),
      // naik dari meja, menjuntai ke depan adaptor (USB-C dicolok di sisi depan)
      new THREE.Vector3(b.x - 0.5 * dir, y0 + 0.1, zBack + 0.3),
      new THREE.Vector3(b.x, 2.6, zBack + 1.2),
      new THREE.Vector3(b.x, b.y * 0.5, b.z * 0.6),
      new THREE.Vector3(b.x, b.y - 5.5, b.z + 0.6),
      new THREE.Vector3(b.x, b.y - 1.8, b.z + 1.2),
      new THREE.Vector3(b.x, b.y - 0.2, b.z + 0.6),
      b.clone(),
    ]
    const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal')
    m.geometry.dispose()
    m.geometry = new THREE.TubeGeometry(curve, 260, R, 8, false)
  })
  return <mesh ref={mesh} material={mat} castShadow receiveShadow raycast={() => null} />
}
