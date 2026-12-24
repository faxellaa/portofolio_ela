import { useMemo, type ReactNode } from 'react'
import { Html } from '@react-three/drei'
import { LiveGuard } from './LiveGuard'
import * as THREE from 'three'
import { OBJ, SCREEN_HD } from './scene'
import { roundedPlane, slab } from './geo'
import { canvasTexture } from './textures'

export const IPAD_PX = { w: 600, h: 898 }
/** distanceFactor supaya 600px DOM = lebar layar iPad (12,1 cm). */
export const IPAD_DF = (OBJ.ipad.scrW / IPAD_PX.w) * 400

function folioTexture() {
  return canvasTexture(512, 720, (g, w, h) => {
    g.fillStyle = '#5E8DC4'
    g.fillRect(0, 0, w, h)
    // serat mikrofiber
    for (let i = 0; i < 14000; i++) {
      g.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,.06)' : 'rgba(20,40,80,.08)'
      g.fillRect(Math.random() * w, Math.random() * h, 1.5, 1.5)
    }
  }).tex
}

/**
 * iPad mini (biru) rebahan di atas Smart Folio, Apple Pencil menempel di sisi kanannya.
 * Saat di-zoom, layarnya jadi halaman proyek yang bisa di-scroll dan diklik.
 */
export function Ipad({ screen, live }: { screen: THREE.Texture; live?: ReactNode }) {
  const p = OBJ.ipad
  const folio = useMemo(folioTexture, [])
  const glass = useMemo(() => roundedPlane(p.w - 0.16, p.d - 0.16, 1.1), [p.w, p.d])
  const display = useMemo(() => roundedPlane(p.scrW, p.scrH, 0.9), [p.scrW, p.scrH])
  const top = p.lift + p.t
  return (
    <group>
      {/* Smart Folio, miring di belakang */}
      <group position={[p.cx - 2.0, 0, p.cz - 1.6]} rotation={[0, 0.26, 0]}>
        <mesh geometry={slab(14.2, 20.2, 0.34, 1.5, 0.12)} castShadow receiveShadow>
          <meshStandardMaterial map={folio} roughness={0.97} />
        </mesh>
        <mesh position={[-4.2, 0.345, -7.4]} rotation={[-Math.PI / 2, 0, 0]} geometry={roundedPlane(3.4, 2.2, 1.1)}>
          <meshStandardMaterial color="#4F7DB4" roughness={0.9} />
        </mesh>
      </group>

      {/* iPad mini */}
      <group position={[p.cx, p.lift, p.cz]}>
        <mesh geometry={slab(p.w, p.d, p.t, 1.25, 0.07)} castShadow receiveShadow>
          <meshStandardMaterial color="#A6BFD9" metalness={0.8} roughness={0.33} />
        </mesh>
        <mesh position={[0, p.t + 0.002, 0]} rotation={[-Math.PI / 2, 0, 0]} geometry={glass}>
          <meshPhysicalMaterial color="#060608" roughness={0.08} clearcoat={1} clearcoatRoughness={0.04} />
        </mesh>
        <mesh position={[0, p.t + 0.005, 0]} rotation={[-Math.PI / 2, 0, 0]} geometry={display}>
          <meshBasicMaterial map={screen} toneMapped={false} />
        </mesh>
        <mesh position={[0, p.t + 0.009, 0]} rotation={[-Math.PI / 2, 0, 0]} geometry={display}>
          <meshPhysicalMaterial color="#000" transparent opacity={0.08} roughness={0.04} clearcoat={1} depthWrite={false} />
        </mesh>
        <mesh position={[0, p.t + 0.006, -p.d / 2 + 0.38]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.1, 16]} />
          <meshStandardMaterial color="#1B2333" roughness={0.1} />
        </mesh>
        {/* Apple Pencil: lurus, menempel magnetis di sisi kanan iPad */}
        <group position={[p.w / 2 + 0.43, p.t / 2, 0.3]}>
          <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
            <cylinderGeometry args={[0.43, 0.43, 15.2, 32]} />
            <meshPhysicalMaterial color="#F4F4F2" roughness={0.42} clearcoat={0.3} />
          </mesh>
          {/* sisi datar yang menempel ke iPad */}
          <mesh position={[-0.36, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
            <planeGeometry args={[15.2, 0.46]} />
            <meshStandardMaterial color="#E9E9E6" roughness={0.5} side={THREE.DoubleSide} />
          </mesh>
          <mesh position={[0, 0, 8.15]} rotation={[Math.PI / 2, 0, 0]} castShadow>
            <cylinderGeometry args={[0.07, 0.43, 1.1, 32]} />
            <meshPhysicalMaterial color="#F4F4F2" roughness={0.42} />
          </mesh>
          <mesh position={[0, 0, 8.72]}>
            <sphereGeometry args={[0.08, 12, 8]} />
            <meshStandardMaterial color="#D9D9D6" roughness={0.6} />
          </mesh>
          <mesh position={[0, 0, -7.6]} rotation={[-Math.PI / 2, 0, 0]}>
            <sphereGeometry args={[0.43, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <meshPhysicalMaterial color="#F4F4F2" roughness={0.42} />
          </mesh>
        </group>
        {live && (
          <group position={[0, p.t + 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <Html transform distanceFactor={IPAD_DF / SCREEN_HD} zIndexRange={[15, 0]}>
              <div style={{ zoom: SCREEN_HD }}>
                <LiveGuard>{live}</LiveGuard>
              </div>
            </Html>
          </group>
        )}
      </group>
      <mesh visible={false} position={[p.cx, top / 2, p.cz]}>
        <boxGeometry args={[p.w, top, p.d]} />
      </mesh>
    </group>
  )
}
