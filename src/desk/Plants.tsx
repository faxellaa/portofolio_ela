import { useMemo, useRef } from 'react'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { DESK } from './scene'
import { canvasTexture } from './textures'
import { EDIT } from './layout'
import { sfx } from './sound'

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
  const g = new THREE.PlaneGeometry(1, 1, 8, 24)
  const p = g.attributes.position as THREE.BufferAttribute
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) * 2 // -1..1
    const t = p.getY(i) + 0.5 // 0 pangkal .. 1 ujung
    // bentuk daun: pangkal membulat, melebar di sepertiga bawah, ujung runcing tajam, tepi sedikit bergelombang
    const prof =
      Math.pow(Math.sin(Math.PI * Math.min(1, t * 0.92 + 0.04)), 0.8) *
      Math.pow(1 - t * 0.35, tipSharp) *
      Math.pow(Math.max(0, 1 - t), 0.18) *
      (1 + Math.sin(t * 38) * 0.015)
    const x = u * (width / 2) * prof
    const y = t * len
    const z = -curl * len * t * t - Math.abs(u) * width * fold * prof
    p.setXYZ(i, x, y, z)
  }
  g.computeVertexNormals()
  return g
}

/**
 * Tekstur daun HD: gradasi hijau, tulang daun tengah yang terang, urat menyirip, tepi lebih gelap,
 * dan bintik halus. Peta yang sama dipakai juga sebagai peta timbul (urat sedikit cekung).
 * u = melintang daun (0..1), v = sepanjang daun (0 pangkal .. 1 ujung).
 */
function useLeafTextures(kind: 'broad' | 'palm') {
  return useMemo(() => {
    const W = 256
    const H = 768
    let sd = kind === 'broad' ? 11 : 23
    const r = () => ((sd = (sd * 16807) % 2147483647) / 2147483647)
    const base = kind === 'broad' ? ['#2E6A2C', '#4A8E3E', '#5FA24C'] : ['#3A7A34', '#58993F', '#78B356']
    const color = canvasTexture(W, H, (g) => {
      // gradasi melintang: tepi lebih gelap, tengah lebih terang
      const gx = g.createLinearGradient(0, 0, W, 0)
      gx.addColorStop(0, base[0])
      gx.addColorStop(0.5, base[2])
      gx.addColorStop(1, base[0])
      g.fillStyle = gx
      g.fillRect(0, 0, W, H)
      // pangkal sedikit lebih gelap, ujung lebih muda
      const gy = g.createLinearGradient(0, H, 0, 0)
      gy.addColorStop(0, 'rgba(20,50,20,0.35)')
      gy.addColorStop(0.5, 'rgba(0,0,0,0)')
      gy.addColorStop(1, 'rgba(190,230,140,0.18)')
      g.fillStyle = gy
      g.fillRect(0, 0, W, H)
      // bintik halus
      for (let i = 0; i < 1400; i++) {
        g.fillStyle = r() < 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,40,0,0.06)'
        g.fillRect(r() * W, r() * H, 1 + r() * 2, 1 + r() * 2)
      }
      // urat
      g.lineCap = 'round'
      if (kind === 'broad') {
        // urat samar sedikit lebih gelap (bukan garis terang), seperti daun asli
        g.strokeStyle = 'rgba(25,70,25,0.16)'
        for (let i = 1; i < 11; i++) {
          const y = H - (i / 11) * H * 0.95
          for (const side of [-1, 1]) {
            g.lineWidth = 1.4 - i * 0.05
            g.beginPath()
            g.moveTo(W / 2, y)
            g.quadraticCurveTo(W / 2 + side * W * 0.22, y - H * 0.03, W / 2 + side * W * 0.47, y - H * 0.085)
            g.stroke()
          }
        }
      } else {
        // anak daun palem: urat sejajar halus
        g.strokeStyle = 'rgba(25,70,25,0.12)'
        g.lineWidth = 1
        for (const x of [0.28, 0.38, 0.62, 0.72]) {
          g.beginPath()
          g.moveTo(W * x, H)
          g.lineTo(W * (0.5 + (x - 0.5) * 0.3), 0)
          g.stroke()
        }
      }
      // tulang daun tengah
      const mid = g.createLinearGradient(0, H, 0, 0)
      mid.addColorStop(0, 'rgba(205,230,160,0.5)')
      mid.addColorStop(1, 'rgba(190,225,150,0.12)')
      g.strokeStyle = mid
      g.lineWidth = kind === 'broad' ? 3 : 2.5
      g.beginPath()
      g.moveTo(W / 2, H)
      g.lineTo(W / 2, H * 0.02)
      g.stroke()
    })
    color.tex.colorSpace = THREE.SRGBColorSpace
    color.tex.anisotropy = 8
    const bump = canvasTexture(W, H, (g) => {
      g.fillStyle = '#808080'
      g.fillRect(0, 0, W, H)
      g.strokeStyle = '#5c5c5c'
      g.lineCap = 'round'
      if (kind === 'broad')
        for (let i = 1; i < 11; i++) {
          const y = H - (i / 11) * H * 0.95
          for (const side of [-1, 1]) {
            g.lineWidth = 3
            g.beginPath()
            g.moveTo(W / 2, y)
            g.quadraticCurveTo(W / 2 + side * W * 0.22, y - H * 0.03, W / 2 + side * W * 0.47, y - H * 0.085)
            g.stroke()
          }
        }
      g.lineWidth = 6
      g.beginPath()
      g.moveTo(W / 2, H)
      g.lineTo(W / 2, 0)
      g.stroke()
    })
    bump.tex.colorSpace = THREE.NoColorSpace
    return { map: color.tex, bump: bump.tex }
  }, [kind])
}

/**
 * Daun bergoyang: shader menambahkan gerak kecil yang makin besar ke arah ujung tanaman.
 * Hover = gesekan halus pelan; ketuk = dorongan lebih besar yang meredam perlahan.
 */
function useRustle() {
  const u = useMemo(() => ({ uTime: { value: 0 }, uAmp: { value: 0 } }), [])
  const st = useRef({ hover: false, amp: 0, push: 0, pushV: 0 })
  const group = useRef<THREE.Group>(null)
  const patch = (m: THREE.Material) => {
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = u.uTime
      sh.uniforms.uAmp = u.uAmp
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float uTime;\nuniform float uAmp;')
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          float hgt = clamp(position.y / 70.0, 0.0, 1.4);
          float w = sin(uTime * 2.1 + position.y * 0.09 + position.x * 0.21) + 0.5 * sin(uTime * 3.7 + position.z * 0.33);
          transformed.x += w * uAmp * hgt;
          transformed.z += cos(uTime * 1.7 + position.x * 0.17) * uAmp * 0.6 * hgt;`,
        )
    }
    m.customProgramCacheKey = () => 'rustle'
  }
  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 1 / 30)
    const s = st.current
    u.uTime.value += dt
    // gesekan halus saat kursor di atas daun, mereda pelan saat pergi
    const goal = s.hover ? 0.55 : 0
    s.amp += (goal - s.amp) * Math.min(1, dt * (s.hover ? 1.6 : 0.8))
    // dorongan ketukan: pegas teredam (seluruh tanaman condong lalu kembali)
    s.pushV += (-9 * s.push - 2.2 * s.pushV) * dt
    s.push += s.pushV * dt
    u.uAmp.value = s.amp + Math.abs(s.push) * 6
    if (group.current) group.current.rotation.z = s.push * 0.6
  })
  const handlers = EDIT
    ? {}
    : {
        onPointerOver: (e: ThreeEvent<PointerEvent>) => {
          e.stopPropagation()
          st.current.hover = true
          document.body.style.cursor = 'pointer'
        },
        onPointerOut: () => {
          st.current.hover = false
          document.body.style.cursor = ''
        },
        onClick: (e: ThreeEvent<MouseEvent>) => {
          e.stopPropagation()
          st.current.pushV += (Math.random() < 0.5 ? -1 : 1) * 0.55
          sfx.swish()
        },
      }
  return { patch, group, handlers }
}

/** warna per helai sedikit berbeda (lebih tua / lebih muda) supaya tidak seragam seperti mainan */
function tint(g: THREE.BufferGeometry, k: number) {
  const n = g.attributes.position.count
  const c = new Float32Array(n * 3)
  for (let i = 0; i < n; i++) {
    c[i * 3] = k * 0.97
    c[i * 3 + 1] = k
    c[i * 3 + 2] = k * 0.95
  }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3))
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
      stemParts.push(new THREE.TubeGeometry(curve, 16, 0.17, 8, false))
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
        leafParts.push(tint(leaf, 0.78 + rnd() * 0.32))
      }
    }
    // posisi lokal dinding: pot di z = PZ, daun di grup yang naik ±27 cm (tidak menggeser z)
    const wz = -PZ + 0.8
    return { leaves: keepOffWall(mergeGeometries(leafParts), wz), stems: keepOffWall(mergeGeometries(stemParts), wz) }
  }, [away])
  const tex = useLeafTextures('broad')
  const r = useRustle()
  return (
    <group>
      <Pot r={11} h={30} color="#EDEBE6" />
      <group position={[0, 28, 0]} ref={r.group} {...r.handlers}>
        <mesh geometry={stems} castShadow>
          <meshStandardMaterial color="#4E5E32" roughness={0.75} onUpdate={(m) => r.patch(m)} />
        </mesh>
        {/* tanpa receiveShadow & tanpa kilap tajam: menghindari bintik putih berkedip di daun */}
        <mesh geometry={leaves} castShadow>
          <meshStandardMaterial map={tex.map} vertexColors bumpMap={tex.bump} bumpScale={0.3} roughness={0.62} side={THREE.DoubleSide} onUpdate={(m) => r.patch(m)} />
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
          leafParts.push(tint(leaf, 0.82 + rnd() * 0.28))
        }
      }
    }
    // posisi lokal dinding: pot di z = PZ, daun di grup yang naik ±27 cm (tidak menggeser z)
    const wz = -PZ + 0.8
    return { leaves: keepOffWall(mergeGeometries(leafParts), wz), stems: keepOffWall(mergeGeometries(stemParts), wz) }
  }, [away])
  const tex = useLeafTextures('palm')
  const r = useRustle()
  return (
    <group>
      <Pot r={11} h={28} color="#D9D4CB" />
      <group position={[0, 26, 0]} ref={r.group} {...r.handlers}>
        <mesh geometry={stems} castShadow>
          <meshStandardMaterial color="#6E7A3E" roughness={0.6} onUpdate={(m) => r.patch(m)} />
        </mesh>
        <mesh geometry={leaves} castShadow>
          <meshStandardMaterial map={tex.map} vertexColors bumpMap={tex.bump} bumpScale={0.3} roughness={0.62} side={THREE.DoubleSide} onUpdate={(m) => r.patch(m)} />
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
