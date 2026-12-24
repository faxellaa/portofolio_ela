import { useMemo, type ReactNode } from 'react'
import { Html } from '@react-three/drei'
import { LiveGuard } from './LiveGuard'
import * as THREE from 'three'
import { OBJ, SCREEN_HD } from './scene'
import { carbonTexture, roundedPlane, slab } from './geo'

export const PHONE_PX = { w: 360, h: 782 }
/** distanceFactor supaya 360px DOM = lebar layar iPhone 18 Pro (6,69 cm). */
export const PHONE_DF = (OBJ.phone.scrW / PHONE_PX.w) * 400

const deg = THREE.MathUtils.degToRad
const BLACK = { color: '#1E2023', metalness: 0.65, roughness: 0.42 }
/** warna Glacier: aluminium biru es pucat */
const GLACIER = '#C3D2E2'

function Beam({ a, b, w, t }: { a: THREE.Vector3; b: THREE.Vector3; w: number; t: number }) {
  const dir = b.clone().sub(a)
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize())
  return (
    <mesh position={a.clone().add(b).multiplyScalar(0.5)} quaternion={q} castShadow>
      <boxGeometry args={[w, dir.length(), t]} />
      <meshStandardMaterial {...BLACK} />
    </mesh>
  )
}

/**
 * iPhone 18 Pro (Glacier) di stand HP putar: alas bulat, lengan lipat dua engsel,
 * papan serat karbon dengan bantalan silikon putih.
 */
export function PhoneOnStand({ screen, live }: { screen: THREE.Texture; live?: ReactNode }) {
  const p = OBJ.phone
  const s = OBJ.phoneStand
  const carbon = useMemo(() => {
    const t = carbonTexture()
    t.wrapS = t.wrapT = THREE.RepeatWrapping
    t.repeat.set(2, 2.4)
    return t
  }, [])
  const front = useMemo(() => roundedPlane(p.w - 0.12, p.h - 0.12, 1.1), [p.w, p.h])
  const display = useMemo(() => roundedPlane(p.scrW, p.scrH, 0.98), [p.scrW, p.scrH])
  const tilt = -deg(p.tiltDeg)

  // titik-titik lengan stand (dunia)
  const toWorld = (y: number, z: number) =>
    new THREE.Vector3(p.cx, p.bottomY + y * Math.cos(tilt) - z * Math.sin(tilt), p.bottomZ + y * Math.sin(tilt) + z * Math.cos(tilt))
  const hinge1 = new THREE.Vector3(p.cx, 1.7, s.cz + 0.4)
  const plateBack = toWorld(4.2, -p.t - 0.75)
  const hinge2 = new THREE.Vector3(p.cx, (hinge1.y + plateBack.y) / 2 + 0.6, (hinge1.z + plateBack.z) / 2 - 2.4)

  return (
    <group>
      {/* alas bulat yang bisa diputar */}
      <mesh position={[s.cx, 0.45, s.cz]} castShadow receiveShadow>
        <cylinderGeometry args={[s.r - 0.15, s.r, 0.9, 64]} />
        <meshStandardMaterial {...BLACK} />
      </mesh>
      <mesh position={[s.cx, 0.93, s.cz]} castShadow>
        <cylinderGeometry args={[1.9, 2, 0.12, 48]} />
        <meshStandardMaterial color="#2A2D31" metalness={0.8} roughness={0.3} />
      </mesh>
      <mesh position={hinge1} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.55, 0.55, 2.4, 24]} />
        <meshStandardMaterial color="#2C2F33" metalness={0.8} roughness={0.3} />
      </mesh>
      <Beam a={new THREE.Vector3(p.cx, 0.9, s.cz + 0.4)} b={hinge1} w={2} t={0.9} />
      <Beam a={hinge1} b={hinge2} w={2} t={0.7} />
      <mesh position={hinge2} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.5, 0.5, 2.4, 24]} />
        <meshStandardMaterial color="#2C2F33" metalness={0.8} roughness={0.3} />
      </mesh>
      <Beam a={hinge2} b={plateBack} w={2} t={0.7} />

      <group position={[p.cx, p.bottomY, p.bottomZ]} rotation={[tilt, 0, 0]}>
        {/* papan stand di belakang HP */}
        <mesh position={[0, 4.3, -p.t - 0.2]} rotation={[-Math.PI / 2, 0, 0]} castShadow geometry={slab(7.4, 8.8, 0.4, 0.7, 0.1)}>
          <meshStandardMaterial map={carbon} metalness={0.4} roughness={0.5} />
        </mesh>
        {/* bibir bawah penahan HP */}
        <mesh position={[0, -0.35, -0.3]} castShadow>
          <boxGeometry args={[7.4, 0.5, 1.6]} />
          <meshStandardMaterial {...BLACK} />
        </mesh>
        {[-1, 1].map((k) => (
          <mesh key={k} position={[k * 2.9, -0.02, 0.38]} castShadow>
            <boxGeometry args={[1, 0.6, 0.25]} />
            <meshStandardMaterial {...BLACK} />
          </mesh>
        ))}

        {/* iPhone 18 Pro Glacier: bodi aluminium biru es */}
        <group position={[0, p.h / 2, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <mesh geometry={slab(p.w, p.h, p.t, 1.2, 0.12)} castShadow>
            <meshStandardMaterial color={GLACIER} metalness={0.85} roughness={0.32} envMapIntensity={1.3} />
          </mesh>
        </group>
        {/* tombol samping: Action + volume (kiri), power + Camera Control (kanan) */}
        {[
          [-1, 11.6, 0.75],
          [-1, 10.1, 1.1],
          [-1, 8.7, 1.1],
          [1, 10.0, 1.6],
          [1, 5.2, 1.4],
        ].map(([side, y, len], i) => (
          <mesh key={i} position={[side * (p.w / 2 + 0.03), y, -p.t / 2]} castShadow>
            <boxGeometry args={[0.08, len, 0.32]} />
            <meshStandardMaterial color={i === 4 ? '#AEBBC9' : GLACIER} metalness={0.85} roughness={i === 4 ? 0.15 : 0.32} />
          </mesh>
        ))}
        <mesh position={[0, p.h / 2, 0.003]} geometry={front}>
          <meshPhysicalMaterial color="#060608" roughness={0.08} clearcoat={1} />
        </mesh>
        <mesh position={[0, p.h / 2, 0.006]} geometry={display}>
          <meshBasicMaterial map={screen} toneMapped={false} />
        </mesh>
        <mesh position={[0, p.h / 2, 0.01]} geometry={display}>
          <meshPhysicalMaterial color="#000" transparent opacity={0.1} roughness={0.04} clearcoat={1} depthWrite={false} />
        </mesh>
        {live && (
          // HD: chat dirender 2× lebih besar lalu diperkecil, supaya tetap tajam
          <Html transform distanceFactor={PHONE_DF / SCREEN_HD} position={[0, p.h / 2, 0.02]} zIndexRange={[15, 0]}>
            <div style={{ zoom: SCREEN_HD }}>
              <LiveGuard>{live}</LiveGuard>
            </div>
          </Html>
        )}
      </group>
    </group>
  )
}
