import { useMemo } from 'react'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { DESK } from './scene'

/** lantai ruangan (y) — meja setinggi 75 cm */
const FLOOR = -75
/** jarak pot dari dinding (z) */
const PZ = 13

/**
 * Sebaran arah daun (0 = +x, π/2 = depan): kiri dari depan memutar lewat kiri & belakang sampai
 * menyusuri dinding ke arah meja; kanan cerminannya. Tidak ada yang menjulur ke depan meja.
 */
function span(away: number, t: number) {
  return away > 1 ? 1.57 + t * (5.9 - 1.57) : 1.57 - t * (1.57 + 2.76)
}

/** Tekan semua titik yang lewat dinding ke depan dinding, supaya daun tidak menembus tembok. */
function keepOffWall(g: THREE.BufferGeometry, localWallZ: number) {
  const p = g.attributes.position as THREE.BufferAttribute
  for (let i = 0; i < p.count; i++) if (p.getZ(i) < localWallZ) p.setZ(i, localWallZ)
  g.computeVertexNormals()
  return g
}

let seed = 31
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)

/**
 * Satu helai daun: bidang yang lebarnya mengikuti bentuk daun, lalu dilengkungkan
 * (melengkung ke bawah di ujung + sedikit terlipat di tulang daun).
 */
function leafGeo(len: number, width: number, opts: { curl?: number; fold?: number; tipSharp?: number } = {}) {
  const { curl = 0.35, fold = 0.25, tipSharp = 1.2 } = opts
  const g = new THREE.PlaneGeometry(1, 1, 4, 14)
  const p = g.attributes.position as THREE.BufferAttribute
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) * 2 // -1..1
    const t = p.getY(i) + 0.5 // 0 pangkal .. 1 ujung
    const prof = Math.pow(Math.sin(Math.PI * Math.min(1, t * 0.92 + 0.04)), 0.8) * Math.pow(1 - t * 0.35, tipSharp)
    const x = u * (width / 2) * prof
    const y = t * len
    const z = -curl * len * t * t - Math.abs(u) * width * fold * prof
    p.setXYZ(i, x, y, z)
  }
  g.computeVertexNormals()
  return g
}

/** Pot bundar meruncing ke bawah. */
function Pot({ r, h, color }: { r: number; h: number; color: string }) {
  return (
    <group>
      <mesh position={[0, h / 2, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[r, r * 0.78, h, 48, 1, true]} />
        <meshStandardMaterial color={color} roughness={0.7} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, h, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <torusGeometry args={[r, 0.9, 12, 48]} />
        <meshStandardMaterial color={color} roughness={0.7} />
      </mesh>
      {/* tanah */}
      <mesh position={[0, h - 1.6, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[r - 0.5, 40]} />
        <meshStandardMaterial color="#3B2A1E" roughness={1} />
      </mesh>
    </group>
  )
}

/** Tanaman daun lebar (seperti foto kiri): banyak tangkai dengan daun oval mengilap. */
function BroadLeafPlant({ away }: { away: number }) {
  const { leaves, stems } = useMemo(() => {
    seed = 31
    const leafParts: THREE.BufferGeometry[] = []
    const stemParts: THREE.BufferGeometry[] = []
    const N = 20
    for (let i = 0; i < N; i++) {
      // daun hanya menyebar ke sisi luar (menjauhi meja), tidak masuk ke atas meja
      // sudut: depan → sisi luar → belakang → menyusuri dinding ke arah meja (tidak ke depan meja)
      const ang = span(away, i / (N - 1)) + (rnd() - 0.5) * 0.12
      // yang mengarah ke meja dibuat lebih tegak supaya tidak menutupi meja
      const toDesk = Math.cos(ang) * (away > 1 ? 1 : -1)
      const lean = (0.12 + rnd() * 0.3) * (toDesk > 0 ? 0.45 : 1)
      const h = 50 + rnd() * 38
      const dir = new THREE.Vector3(Math.cos(ang), 0, Math.sin(ang))
      const base = dir.clone().multiplyScalar(1.2)
      const top = dir.clone().multiplyScalar(h * lean).add(new THREE.Vector3(0, h, 0))
      const mid = base.clone().lerp(top, 0.5).add(new THREE.Vector3(0, 3, 0))
      const curve = new THREE.QuadraticBezierCurve3(base, mid, top)
      stemParts.push(new THREE.TubeGeometry(curve, 12, 0.26, 6, false))
      // 2–3 daun di bagian atas tangkai, masing-masing dengan arah sedikit berbeda
      const count = 2 + (rnd() < 0.5 ? 1 : 0)
      for (let k = 0; k < count; k++) {
        const t = 1 - k * 0.14
        const at = curve.getPoint(t)
        const L = 13 + rnd() * 7
        const leaf = leafGeo(L, L * (0.42 + rnd() * 0.12), { curl: 0.25 + rnd() * 0.2, fold: 0.22 })
        const yaw = ang + Math.PI / 2 + (k - 1) * 0.9 + (rnd() - 0.5) * 0.6
        const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.55 - rnd() * 0.5, yaw, (rnd() - 0.5) * 0.5, 'YXZ'))
        leaf.applyMatrix4(new THREE.Matrix4().compose(at, q, new THREE.Vector3(1, 1, 1)))
        leafParts.push(leaf)
      }
    }
    // posisi lokal dinding: pot di z = PZ, daun di grup yang naik ±27 cm (tidak menggeser z)
    const wz = -PZ + 0.8
    return { leaves: keepOffWall(mergeGeometries(leafParts), wz), stems: keepOffWall(mergeGeometries(stemParts), wz) }
  }, [away])
  return (
    <group>
      <Pot r={11} h={30} color="#EDEBE6" />
      <group position={[0, 28, 0]}>
        <mesh geometry={stems} castShadow>
          <meshStandardMaterial color="#5B6B3A" roughness={0.7} />
        </mesh>
        <mesh geometry={leaves} castShadow receiveShadow>
          <meshPhysicalMaterial color="#3E7B3A" roughness={0.45} clearcoat={0.35} clearcoatRoughness={0.4} side={THREE.DoubleSide} />
        </mesh>
      </group>
    </group>
  )
}

/** Palem (seperti foto kanan): pelepah melengkung dengan banyak anak daun ramping. */
function PalmPlant({ away }: { away: number }) {
  const { leaves, stems } = useMemo(() => {
    seed = 77
    const leafParts: THREE.BufferGeometry[] = []
    const stemParts: THREE.BufferGeometry[] = []
    const F = 8
    for (let f = 0; f < F; f++) {
      const ang = span(away, f / (F - 1)) + (rnd() - 0.5) * 0.1
      const toDesk = Math.cos(ang) * (away > 1 ? 1 : -1)
      const reach = (26 + rnd() * 12) * (toDesk > 0 ? 0.55 : 1)
      const h = 55 + rnd() * 30
      const dir = new THREE.Vector3(Math.cos(ang), 0, Math.sin(ang))
      const p0 = new THREE.Vector3(0, 0, 0)
      const p1 = dir.clone().multiplyScalar(reach * 0.25).add(new THREE.Vector3(0, h * 0.85, 0))
      const p2 = dir.clone().multiplyScalar(reach).add(new THREE.Vector3(0, h * 0.62, 0))
      const curve = new THREE.QuadraticBezierCurve3(p0, p1, p2)
      stemParts.push(new THREE.TubeGeometry(curve, 20, 0.35, 6, false))
      const n = 20
      for (let i = 2; i < n; i++) {
        const t = 0.35 + (i / n) * 0.62
        const at = curve.getPoint(t)
        const tan = curve.getTangent(t)
        for (const side of [-1, 1]) {
          const L = 13 * Math.sin(Math.PI * (0.15 + t * 0.75)) + 3
          const leaf = leafGeo(L, 1.5, { curl: 0.45, fold: 0.5, tipSharp: 2 })
          // anak daun keluar ke samping pelepah lalu menjuntai
          const out = new THREE.Vector3().crossVectors(tan, new THREE.Vector3(0, 1, 0)).normalize().multiplyScalar(side)
          const fwd = out.clone().multiplyScalar(0.75).add(tan.clone().multiplyScalar(0.55)).add(new THREE.Vector3(0, -0.15, 0)).normalize()
          const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), fwd)
          q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), side * 1.2 + (rnd() - 0.5) * 0.3))
          const m = new THREE.Matrix4().compose(at, q, new THREE.Vector3(1, 1, 1))
          leaf.applyMatrix4(m)
          leafParts.push(leaf)
        }
      }
    }
    // posisi lokal dinding: pot di z = PZ, daun di grup yang naik ±27 cm (tidak menggeser z)
    const wz = -PZ + 0.8
    return { leaves: keepOffWall(mergeGeometries(leafParts), wz), stems: keepOffWall(mergeGeometries(stemParts), wz) }
  }, [away])
  return (
    <group>
      <Pot r={11} h={28} color="#D9D4CB" />
      <group position={[0, 26, 0]}>
        <mesh geometry={stems} castShadow>
          <meshStandardMaterial color="#6E7A3E" roughness={0.6} />
        </mesh>
        <mesh geometry={leaves} castShadow>
          <meshStandardMaterial color="#4C8A3E" roughness={0.55} side={THREE.DoubleSide} />
        </mesh>
      </group>
    </group>
  )
}

/** Tanaman pot di lantai kiri & kanan meja, sebagian terlihat di tepi layar. */
export function PlantLeft() {
  return (
    <group position={[-13, FLOOR, PZ]}>
      {/* arah sudut 0 = +x; tanaman kiri menyebar ke kiri (π) */}
      <BroadLeafPlant away={Math.PI} />
    </group>
  )
}
export function PlantRight() {
  return (
    <group position={[DESK.w + 13, FLOOR, PZ]}>
      <PalmPlant away={0} />
    </group>
  )
}
