import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import * as THREE from 'three'
import { OBJ, mid, size } from './scene'
import { canvasTexture } from './textures'
import { slab } from './geo'
import { sfx } from './sound'

const PW = 20.2
const PH = 28.6
/** tinggi lembar bawah (cukup jauh di bawah lembar atas supaya tidak saling tembus) */
const BOTTOM_Y = -0.12
const EW = size(OBJ.cv.x)
const ED = size(OBJ.cv.z)
const ET = 0.28

function kraft(withSeams: boolean) {
  return canvasTexture(560, 730, (g, w, h) => {
    g.fillStyle = '#C8955A'
    g.fillRect(0, 0, w, h)
    for (let i = 0; i < 9000; i++) {
      g.fillStyle = Math.random() < 0.5 ? 'rgba(120,75,30,.13)' : 'rgba(255,225,180,.12)'
      g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 2, 1)
    }
    if (!withSeams) return
    // lipatan amplop (bagian belakang)
    g.strokeStyle = 'rgba(90,55,20,.28)'
    g.lineWidth = 3
    g.beginPath()
    g.moveTo(0, 0)
    g.lineTo(w * 0.5, h * 0.34)
    g.lineTo(w, 0)
    g.moveTo(0, h)
    g.lineTo(w * 0.5, h * 0.34)
    g.lineTo(w, h)
    g.stroke()
  }).tex
}

function useCvPages() {
  return useMemo(() => {
    const l = new THREE.TextureLoader()
    return ['/cv/hal-1.jpg', '/cv/hal-2.jpg'].map((src) => {
      const t = l.load(src)
      t.colorSpace = THREE.SRGBColorSpace
      t.anisotropy = 16
      return t
    })
  }, [])
}

/**
 * Binder clip hitam kecil (ukuran 155, lebar ±3,2 cm) menjepit tengah tepi atas CV,
 * gagang kawatnya terlipat ke atas keluar dari kertas seperti di foto.
 * Koordinat lokal: x = sepanjang tepi kertas, y = keluar dari kertas (+y), z = ke atas.
 */
function BinderClip() {
  const W = 3.2
  const body = useMemo(() => {
    // penampang: rahang tipis di atas kertas yang naik ke punggung bergulung di tepi
    const sh = new THREE.Shape()
    sh.moveTo(-1.35, 0.02)
    sh.lineTo(-0.05, 0.42)
    sh.quadraticCurveTo(0.12, 0.48, 0.14, 0.32)
    sh.lineTo(0.14, 0.0)
    sh.closePath()
    const g = new THREE.ExtrudeGeometry(sh, { depth: W, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 2, curveSegments: 12 })
    g.translate(0, 0, -W / 2)
    g.applyMatrix4(new THREE.Matrix4().set(0, 0, 1, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1))
    g.computeVertexNormals()
    return g
  }, [])
  // gagang: dua kaki dari gulungan, menyempit jadi "leher", lalu lingkaran membulat di ujung
  const handle = (dz: number, spread: number) => {
    const s = spread
    const pts = [
      [-0.95 * s, 0.12, 0.42 + dz], [-0.78 * s, 0.9, 0.3 + dz], [-0.5 * s, 1.75, 0.2 + dz], [-0.3 * s, 2.15, 0.17 + dz],
      [-0.52 * s, 2.55, 0.16 + dz], [-0.4 * s, 2.92, 0.16 + dz], [0, 3.02, 0.16 + dz], [0.4 * s, 2.92, 0.16 + dz],
      [0.52 * s, 2.55, 0.16 + dz], [0.3 * s, 2.15, 0.17 + dz], [0.5 * s, 1.75, 0.2 + dz], [0.78 * s, 0.9, 0.3 + dz], [0.95 * s, 0.12, 0.42 + dz],
    ].map(([x, y, z]) => new THREE.Vector3(x, y, z))
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'centripetal'), 160, 0.045, 10, false)
  }
  const handles = useMemo(() => [handle(0, 1), handle(0.06, 0.94)], [])
  const black = <meshPhysicalMaterial color="#111113" metalness={0.5} roughness={0.35} clearcoat={0.7} clearcoatRoughness={0.25} />
  return (
    <group>
      <mesh geometry={body} castShadow>
        {black}
      </mesh>
      {/* gulungan di punggung: tiga ruas, celahnya tempat kaki gagang masuk */}
      {[-1.15, 0, 1.15].map((x, i) => (
        <mesh key={i} position={[x, 0.1, 0.4]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.11, 0.11, i === 1 ? 1.5 : 0.75, 18]} />
          {black}
        </mesh>
      ))}
      {handles.map((g, i) => (
        <mesh key={i} geometry={g} castShadow>
          <meshStandardMaterial color="#E3E6EA" metalness={1} roughness={0.15} />
        </mesh>
      ))}
    </group>
  )
}

/**
 * Amplop coklat berisi CV. Kertas CV menyembul dari bukaan dan berkibar pelan;
 * saat di-zoom kertasnya keluar dan rebahan di atas amplop, dengan tombol lihat & unduh.
 */
export function CvEnvelope({ open, reduced }: { open: boolean; reduced: boolean }) {
  const back = useMemo(() => kraft(true), [])
  const plain = useMemo(() => kraft(false), [])
  const pages = useCvPages()
  const geo = useMemo(() => new THREE.PlaneGeometry(PW, PH, 18, 26), [])
  const base = useMemo(() => Float32Array.from(geo.attributes.position.array as Float32Array), [geo])
  const sheet = useRef<THREE.Group>(null)
  const amp = useRef(1)
  const cx = mid(OBJ.cv.x)
  const z0 = OBJ.cv.z[0]
  const flap = useMemo(() => {
    const s = new THREE.Shape()
    s.moveTo(-EW / 2, 0)
    s.lineTo(EW / 2, 0)
    s.lineTo(EW / 2 - 4.5, 6.2)
    s.lineTo(-EW / 2 + 4.5, 6.2)
    s.closePath()
    return new THREE.ShapeGeometry(s)
  }, [])

  // jalur kertas: di dalam amplop → ditarik keluar lewat bukaan → diangkat seperti dipegang → diletakkan di atas amplop
  const path = useMemo(() => {
    const zIn = z0 + PH / 2 - 6.5
    const zMid = mid(OBJ.cv.z)
    return {
      pos: new THREE.CatmullRomCurve3(
        [
          new THREE.Vector3(cx, 0.14, zIn),
          new THREE.Vector3(cx, 0.7, zIn - 9),
          new THREE.Vector3(cx - 0.6, 4.5, zIn - 13),
          new THREE.Vector3(cx - 0.4, 9, zMid - 6),
          new THREE.Vector3(cx, 3, zMid - 1),
          new THREE.Vector3(cx, ET + 0.16, zMid),
        ],
        false,
        'centripetal',
      ),
      // kemiringan: [rotX, rotZ] di tiap titik
      rot: [
        [0, 0],
        [0.05, 0],
        [0.35, -0.04],
        [0.55, 0.06],
        [0.12, 0.02],
        [0, 0],
      ] as [number, number][],
    }
  }, [cx, z0])
  const prog = useRef(0)
  const [landed, setLanded] = useState(false)
  // balik halaman langsung di atas amplop: lembar atas diangkat ke samping lalu diselipkan ke bawah
  const [front, setFront] = useState(0)
  const [hover, setHover] = useState(false)
  const flip = useRef({ p: 1, from: 0 })
  const pageRefs = [useRef<THREE.Mesh>(null), useRef<THREE.Mesh>(null)]
  const turn = () => {
    if (flip.current.p < 1) return
    flip.current = { p: 0, from: front }
    sfx.flip()
    setFront((f) => 1 - f)
  }
  useEffect(() => {
    if (!open) {
      setFront(0)
      flip.current = { p: 1, from: 0 }
    }
  }, [open])
  const tmp = useMemo(() => new THREE.Vector3(), [])
  const flat = useRef(false)

  useFrame(({ clock }, dtRaw) => {
    const g = sheet.current
    if (!g) return
    const dt = Math.min(dtRaw, 1 / 30)
    const target = open ? 1 : 0
    const speed = open ? 1 / 1.6 : 1 / 1.1 // detik
    prog.current = reduced ? target : Math.max(0, Math.min(1, prog.current + Math.sign(target - prog.current) * dt * speed))
    const p = prog.current
    const e = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2
    path.pos.getPoint(e, tmp)
    g.position.copy(tmp)
    const f = e * (path.rot.length - 1)
    const i = Math.min(path.rot.length - 2, Math.floor(f))
    const k = f - i
    g.rotation.set(path.rot[i][0] * (1 - k) + path.rot[i + 1][0] * k, 0, path.rot[i][1] * (1 - k) + path.rot[i + 1][1] * k)
    const isLanded = p > 0.985 && open
    if (isLanded !== landed) setLanded(isLanded)
    // pose tiap lembar: atas = (0,0,0); bawah = sedikit bergeser & di bawahnya
    const fl = flip.current
    if (fl.p < 1) fl.p = Math.min(1, fl.p + dt / (reduced ? 0.01 : 0.8))
    const q = fl.p
    const eq = q < 0.5 ? 2 * q * q : 1 - Math.pow(-2 * q + 2, 2) / 2
    pageRefs.forEach((ref, i) => {
      const m = ref.current
      if (!m) return
      const isTopNow = i === front
      const moving = fl.p < 1 && i === fl.from
      if (moving) {
        // lembar yang dibalik diangkat & digeser KELUAR dari tumpukan dulu (tidak ada bagian yang
        // menyentuh lembar lain), baru diturunkan di samping lalu diselipkan ke bawah.
        // Tanpa memiringkan kertas, supaya tidak ada ujung yang "menembus" lembar lainnya.
        const arc = Math.sin(Math.PI * eq)
        const up = eq < 0.5 ? 0.06 + arc * 1.6 : BOTTOM_Y + 1.6 * Math.pow(arc, 40)
        m.position.set(0.35 * eq + arc * PW * 1.06, up, 0.3 * eq - arc * 0.5)
        m.rotation.set(-Math.PI / 2, 0, 0.015 * eq + arc * 0.06)
      } else if (isTopNow) {
        const k = fl.p < 1 ? eq : 1
        m.position.set(0.35 * (1 - k), 0.06 * k + BOTTOM_Y * (1 - k), 0.3 * (1 - k))
        m.rotation.set(-Math.PI / 2, 0, 0.015 * (1 - k))
      } else {
        m.position.set(0.35, BOTTOM_Y, 0.3)
        m.rotation.set(-Math.PI / 2, 0, 0.015)
      }
    })
    amp.current = 1 - Math.min(1, p * 3)
    if (reduced) return
    // kertas sudah rata & diam: tak perlu menghitung ulang ratusan titik tiap frame
    const still = amp.current === 0 && Math.sin(Math.PI * e) < 0.001
    if (still && flat.current) return
    flat.current = still
    const pos = geo.attributes.position as THREE.BufferAttribute
    const t = clock.elapsedTime
    const lift = Math.sin(Math.PI * e) // kertas melengkung saat dipegang
    for (let n = 0; n < pos.count; n++) {
      const x = base[n * 3]
      const y = base[n * 3 + 1]
      // y = +PH/2 adalah ujung atas yang keluar dari amplop
      const free = Math.max(0, (y - (PH / 2 - 6.5)) / 6.5) ** 1.5
      const wave = Math.sin(t * 2 + x * 0.3 + y * 0.4) * 0.35 + Math.sin(t * 3.3 + x * 0.5) * 0.12
      const curl = lift * (1.8 * Math.pow((y + PH / 2) / PH - 0.35, 2) + 0.25 * Math.pow(x / (PW / 2), 2))
      pos.setZ(n, free * (0.18 + wave * 0.4) * amp.current + free * 0.12 * amp.current - curl)
    }
    pos.needsUpdate = true
    geo.computeVertexNormals()
  })

  return (
    <group>
      <mesh geometry={slab(EW, ED, ET, 0.25, 0.06)} position={[cx, 0, mid(OBJ.cv.z)]} castShadow receiveShadow>
        <meshStandardMaterial map={plain} roughness={0.92} />
      </mesh>
      <mesh position={[cx, ET + 0.003, mid(OBJ.cv.z)]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[EW - 0.1, ED - 0.1]} />
        <meshStandardMaterial map={back} roughness={0.92} />
      </mesh>
      {/* tutup amplop terbuka, rebahan ke arah dinding */}
      <mesh geometry={flap} position={[cx, 0.04, z0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <meshStandardMaterial map={plain} roughness={0.92} color="#E8D2B4" side={THREE.DoubleSide} />
      </mesh>
      {/* dua lembar CV asli, dijepit paper clip di ujung kiri atas */}
      <group ref={sheet} position={[cx, 0.14, z0 + PH / 2 - 6.5]}>
        {[0, 1].map((i) => (
          <mesh
            key={i}
            ref={pageRefs[i]}
            geometry={geo}
            position={i ? [0.35, BOTTOM_Y, 0.3] : [0, 0.06, 0]}
            rotation={[-Math.PI / 2, 0, i ? 0.015 : 0]}
            castShadow
            receiveShadow
            onClick={(e) => {
              if (!landed) return
              e.stopPropagation()
              turn()
            }}
            onPointerOver={() => {
              if (!landed) return
              setHover(true)
              document.body.style.cursor = 'pointer'
            }}
            onPointerOut={() => {
              setHover(false)
              if (landed) document.body.style.cursor = ''
            }}
          >
            <meshStandardMaterial map={pages[i]} emissiveMap={pages[i]} emissive="#ffffff" emissiveIntensity={0.12} roughness={0.9} side={THREE.DoubleSide} />
          </mesh>
        ))}
        <group position={[0, 0.1, -PH / 2 + 0.05]} rotation={[-Math.PI / 2, 0, 0]}>
          <BinderClip />
        </group>
      </group>
      {open && landed && hover && (
        <Html position={[cx, 1.5, mid(OBJ.cv.z)]} center zIndexRange={[20, 0]} style={{ pointerEvents: 'none' }}>
          <span className="desk-tip">Page {front + 1} / 2 · click to turn</span>
        </Html>
      )}
    </group>
  )
}
