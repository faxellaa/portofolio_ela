import { useMemo, type ReactNode } from 'react'
import { Html } from '@react-three/drei'
import { LiveGuard } from './LiveGuard'
import * as THREE from 'three'
import { LID_DEG, OBJ, STAND_TILT, SCREEN_HD } from './scene'
import { MAT, roundedPlane, slab } from './geo'
import { canvasTexture } from './textures'

const deg = THREE.MathUtils.degToRad
const ALU = { color: '#B9BEC5', metalness: 0.9, roughness: 0.34 }

/* Tata letak keyboard MacBook Air M2 (lebar dalam satuan tombol, 14,5 per baris). */
const ROWS: [string, number][][] = [
  [['esc', 1.5], ['F1', 1], ['F2', 1], ['F3', 1], ['F4', 1], ['F5', 1], ['F6', 1], ['F7', 1], ['F8', 1], ['F9', 1], ['F10', 1], ['F11', 1], ['F12', 1], ['', 1]],
  [['`', 1], ['1', 1], ['2', 1], ['3', 1], ['4', 1], ['5', 1], ['6', 1], ['7', 1], ['8', 1], ['9', 1], ['0', 1], ['-', 1], ['=', 1], ['delete', 1.5]],
  [['tab', 1.5], ['Q', 1], ['W', 1], ['E', 1], ['R', 1], ['T', 1], ['Y', 1], ['U', 1], ['I', 1], ['O', 1], ['P', 1], ['[', 1], [']', 1], ['\\', 1]],
  [['caps lock', 1.75], ['A', 1], ['S', 1], ['D', 1], ['F', 1], ['G', 1], ['H', 1], ['J', 1], ['K', 1], ['L', 1], [';', 1], ["'", 1], ['return', 1.75]],
  [['shift', 2.25], ['Z', 1], ['X', 1], ['C', 1], ['V', 1], ['B', 1], ['N', 1], ['M', 1], [',', 1], ['.', 1], ['/', 1], ['shift', 2.25]],
  [['fn', 1], ['control', 1], ['option', 1], ['command', 1.25], ['', 5], ['command', 1.25], ['option', 1], ['◀', 1], ['▲▼', 1], ['▶', 1]],
]
const U = 1.86 // jarak antar tombol (cm)
const GAP = 0.3
const KB_W = 14.5 * U
const KB_D = ROWS.length * U

function useKeyboard() {
  return useMemo(() => {
    const keys: { x: number; z: number; w: number; d: number; label: string }[] = []
    ROWS.forEach((row, r) => {
      let x = -KB_W / 2
      row.forEach(([label, w]) => {
        const kw = w * U
        if (r === 5 && label === '▲▼') {
          keys.push({ x: x + kw / 2, z: r * U + U * 0.25, w: kw - GAP, d: U / 2 - GAP / 2, label: '▲' })
          keys.push({ x: x + kw / 2, z: r * U + U * 0.75, w: kw - GAP, d: U / 2 - GAP / 2, label: '▼' })
        } else if (r === 5 && (label === '◀' || label === '▶')) {
          keys.push({ x: x + kw / 2, z: r * U + U * 0.75, w: kw - GAP, d: U / 2 - GAP / 2, label })
        } else keys.push({ x: x + kw / 2, z: r * U + U / 2, w: kw - GAP, d: (r === 0 ? U * 0.78 : U) - GAP, label })
        x += kw
      })
    })
    // tombol hitam: instanced
    const geo = new THREE.BoxGeometry(1, 1, 1)
    const mat = new THREE.MeshStandardMaterial({ color: '#0E0F12', roughness: 0.55, metalness: 0.1 })
    const mesh = new THREE.InstancedMesh(geo, mat, keys.length)
    const m = new THREE.Matrix4()
    keys.forEach((k, i) => {
      m.compose(new THREE.Vector3(k.x, 0.04, k.z - KB_D / 2), new THREE.Quaternion(), new THREE.Vector3(k.w, 0.08, k.d))
      mesh.setMatrixAt(i, m)
    })
    mesh.castShadow = false
    mesh.receiveShadow = true
    // huruf di atas tombol
    const PX = 60
    const legend = canvasTexture(Math.round(KB_W * PX), Math.round(KB_D * PX), (g) => {
      g.clearRect(0, 0, KB_W * PX, KB_D * PX)
      g.fillStyle = 'rgba(214,219,226,.92)'
      keys.forEach((k) => {
        if (!k.label) return
        const small = k.label.length > 2
        g.font = `${small ? 500 : 600} ${small ? 15 : 24}px Manrope, -apple-system, sans-serif`
        g.textAlign = small ? 'left' : 'center'
        const cx = (k.x + KB_W / 2) * PX
        const cy = k.z * PX
        if (small) g.fillText(k.label, cx - (k.w * PX) / 2 + 8, cy + (k.d * PX) / 2 - 8)
        else g.fillText(k.label, cx, cy + 9)
      })
      // Touch ID
      const t = keys[13]
      g.strokeStyle = 'rgba(160,166,175,.5)'
      g.lineWidth = 2
      g.beginPath()
      g.arc((t.x + KB_W / 2) * PX, t.z * PX, 16, 0, Math.PI * 2)
      g.stroke()
    }).tex
    return { mesh, legend }
  }, [])
}

/**
 * MacBook Air M2 (Midnight) di atas stand aluminium yang bisa dilipat:
 * pelat dasar, dua lengan engsel, dan papan miring berlubang di tengah.
 */
export function LaptopOnStand({ screen, live }: { screen: THREE.Texture; live?: ReactNode }) {
  const { cx, base, plate } = OBJ.stand
  const m = OBJ.mac
  const tilt = deg(STAND_TILT)
  const lidBack = deg(LID_DEG - 90)
  const kb = useKeyboard()
  const glass = useMemo(() => roundedPlane(m.w - 0.2, m.lidH - 0.2, 0.98), [m.w, m.lidH])
  const display = useMemo(() => roundedPlane(m.scrW, m.scrH, 0.42), [m.scrW, m.scrH])
  const notch = useMemo(() => {
    // persegi panjang menggantung dari tepi atas layar, sudut bawah membulat
    const w = 3.9
    const h = 0.72
    const r = 0.3
    const sh = new THREE.Shape()
    sh.moveTo(-w / 2, 0)
    sh.lineTo(w / 2, 0)
    sh.lineTo(w / 2, -h + r)
    sh.quadraticCurveTo(w / 2, -h, w / 2 - r, -h)
    sh.lineTo(-w / 2 + r, -h)
    sh.quadraticCurveTo(-w / 2, -h, -w / 2, -h + r)
    sh.closePath()
    return new THREE.ShapeGeometry(sh, 16)
  }, [])

  // titik di bawah papan tempat lengan menempel
  const armTopZ = plate.frontZ - 15 * Math.cos(tilt)
  const armTopY = plate.frontY + 15 * Math.sin(tilt) - 0.4
  const armBottom = new THREE.Vector3(0, 0.6, base.cz - base.d / 2 + 3)
  const armTop = new THREE.Vector3(0, armTopY, armTopZ)
  const armDir = armTop.clone().sub(armBottom)
  const armLen = armDir.length()
  const armQuat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), armDir.clone().normalize())
  const armMid = armBottom.clone().add(armTop).multiplyScalar(0.5)

  const hole = { w: 13, d: 9, back: 4 }
  const pw = plate.w
  const pl = plate.len
  const strips: [number, number, number, number][] = [
    [0, -(hole.back + hole.d) - (pl - hole.back - hole.d) / 2, pw, pl - hole.back - hole.d],
    [0, -hole.back / 2, pw, hole.back],
    [-(hole.w / 2 + (pw - hole.w) / 4), -(hole.back + hole.d / 2), (pw - hole.w) / 2, hole.d],
    [hole.w / 2 + (pw - hole.w) / 4, -(hole.back + hole.d / 2), (pw - hole.w) / 2, hole.d],
  ]

  return (
    <group>
      {/* pelat dasar stand */}
      <mesh geometry={slab(base.w, base.d, 0.55, 1.2, 0.12)} position={[cx, 0, base.cz]} castShadow receiveShadow>
        <meshStandardMaterial {...ALU} />
      </mesh>
      {[-1, 1].map((s) => (
        <group key={s} position={[cx + s * 9, 0, 0]}>
          <mesh position={armMid} quaternion={armQuat} castShadow>
            <boxGeometry args={[1.3, armLen, 0.6]} />
            <meshStandardMaterial {...ALU} />
          </mesh>
          {[armBottom, armTop].map((p, i) => (
            <mesh key={i} position={p} rotation={[0, 0, Math.PI / 2]} castShadow>
              <cylinderGeometry args={[0.65, 0.65, 1.7, 24]} />
              <meshStandardMaterial color="#9EA4AC" metalness={0.95} roughness={0.25} />
            </mesh>
          ))}
        </group>
      ))}

      {/* papan miring; titik asal = ujung depan papan */}
      <group position={[cx, plate.frontY, plate.frontZ]} rotation={[tilt, 0, 0]}>
        {strips.map(([x, z, w, d], i) => (
          <mesh key={i} position={[x, -0.45, z]} castShadow receiveShadow geometry={slab(w, d, 0.45, 0.5, 0.08)}>
            <meshStandardMaterial {...ALU} />
          </mesh>
        ))}
        {[-1, 1].map((s) => (
          <mesh key={s} position={[s * 8, 0, 0.2]} castShadow geometry={slab(3.6, 0.7, 1.3, 0.3, 0.1)}>
            <meshStandardMaterial {...ALU} />
          </mesh>
        ))}

        {/* MacBook Air: bodi, duduk di atas 4 kaki karet tepat di papan stand */}
        <group position={[0, 0.09, -m.inset]}>
          {[
            [-m.w / 2 + 2.2, -1.6],
            [m.w / 2 - 2.2, -1.6],
            [-m.w / 2 + 2.2, -m.d + 1.6],
            [m.w / 2 - 2.2, -m.d + 1.6],
          ].map(([x, z], i) => (
            <mesh key={i} position={[x, -0.045, z]}>
              <cylinderGeometry args={[0.45, 0.5, 0.09, 24]} />
              <meshStandardMaterial color="#141518" roughness={0.9} />
            </mesh>
          ))}
          <mesh geometry={slab(m.w, m.d, m.h, 1.05, 0.22)} position={[0, 0, -m.d / 2]} castShadow receiveShadow>
            <meshStandardMaterial {...MAT.midnight} />
          </mesh>
          {/* lekukan keyboard */}
          <mesh position={[0, m.h + 0.002, -m.d + 1.55 + KB_D / 2]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <planeGeometry args={[KB_W + 0.5, KB_D + 0.4]} />
            <meshStandardMaterial color="#14161A" roughness={0.7} />
          </mesh>
          <group position={[0, m.h, -m.d + 1.55 + KB_D / 2]}>
            <primitive object={kb.mesh} />
            <mesh position={[0, 0.085, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <planeGeometry args={[KB_W, KB_D]} />
              <meshBasicMaterial map={kb.legend} transparent toneMapped={false} opacity={0.85} />
            </mesh>
          </group>
          {/* trackpad */}
          <mesh position={[0, m.h + 0.003, -4.6]} rotation={[-Math.PI / 2, 0, 0]} geometry={roundedPlane(13.2, 7.6, 0.5)}>
            <meshStandardMaterial color="#323740" metalness={0.6} roughness={0.28} />
          </mesh>

          {/* layar, engselnya di sisi belakang bodi */}
          <group position={[0, m.h, -m.d + m.lidT]} rotation={[-lidBack, 0, 0]}>
            <mesh position={[0, -0.05, -m.lidT / 2]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.32, 0.32, m.w - 4, 20]} />
              <meshStandardMaterial color="#1A1D22" metalness={0.7} roughness={0.4} />
            </mesh>
            <group position={[0, m.lidH / 2, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <mesh geometry={slab(m.w, m.lidH, m.lidT, 1.05, 0.14)} castShadow>
                <meshStandardMaterial {...MAT.midnight} />
              </mesh>
            </group>
            {/* kaca hitam + layar */}
            <mesh position={[0, m.lidH / 2, 0.004]} geometry={glass}>
              <meshBasicMaterial color="#020203" />
            </mesh>
            <mesh position={[0, m.scrY, 0.008]} geometry={display}>
              <meshBasicMaterial map={screen} toneMapped={false} />
            </mesh>
            {/* pantulan kaca di atas layar */}
            <mesh position={[0, m.scrY, 0.014]} geometry={display}>
              <meshPhysicalMaterial color="#000" transparent opacity={0.1} roughness={0.04} metalness={0.2} clearcoat={1} depthWrite={false} />
            </mesh>
            {/* notch MacBook Air M2: menyatu dengan bingkai atas, hanya sudut bawah yang membulat */}
            <mesh position={[0, m.scrY + m.scrH / 2 + 0.02, 0.016]} geometry={notch}>
              <meshBasicMaterial color="#020203" />
            </mesh>
            <mesh position={[0, m.scrY + m.scrH / 2 + 0.26, 0.02]}>
              <circleGeometry args={[0.08, 16]} />
              <meshStandardMaterial color="#1A2230" roughness={0.1} metalness={0.5} />
            </mesh>
            {live && (
              // HD: isi web dirender 2× lebih besar lalu diperkecil, supaya teks tetap tajam saat di-zoom
              <Html transform distanceFactor={10 / SCREEN_HD} position={[0, m.scrY, 0.03]} zIndexRange={[15, 0]}>
                <div style={{ zoom: SCREEN_HD }}>
                  <LiveGuard>{live}</LiveGuard>
                </div>
              </Html>
            )}
          </group>
        </group>
      </group>
    </group>
  )
}
