import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import { Html, RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { OBJ, mid } from './scene'
import { alphaTextureFrom, canvasTexture, stops } from './textures'
import { sfx, startPour } from './sound'



/**
 * Lampu meja hitam dengan tali tarik (seperti lampu tidur).
 * Tarik talinya ke bawah (atau klik) untuk menyalakan / mematikan.
 */
export function Lamp({ night, pullAt }: { night: boolean; pullAt: number }) {
  const L = OBJ.lamp
  const head = new THREE.Vector3(...L.head)
  // klik lampu = nyala/mati; tombol sentuh di alas berkedip saat ditekan
  const touch = useRef<THREE.Mesh>(null)
  const pressAt = useRef(0)
  useEffect(() => {
    if (pullAt) pressAt.current = performance.now()
  }, [pullAt])
  useFrame(() => {
    const k = Math.max(0, 1 - (performance.now() - pressAt.current) / 250)
    touch.current?.scale.setScalar(1 + k * 0.6)
  })

  // lampu belajar LED putih: alas bulat, leher angsa (gooseneck) melengkung, kepala bulat pipih
  const neck = useMemo(() => {
    const path = new THREE.CatmullRomCurve3([
      new THREE.Vector3(L.base[0], 2.2, L.base[1]),
      new THREE.Vector3(L.base[0], 14, L.base[1] + 0.3),
      new THREE.Vector3(L.base[0] - 0.4, 27, L.base[1] + 1.2),
      new THREE.Vector3(L.base[0] - 2.2, 34, L.base[1] + 4),
      new THREE.Vector3(head.x + 4.4, head.y + 2.6, head.z - 3.2),
      new THREE.Vector3(head.x + 2.6, head.y + 1.6, head.z - 1.6),
    ])
    return new THREE.TubeGeometry(path, 120, 0.42, 16, false)
  }, [L.base, head.x, head.y, head.z])
  // kepala menghadap ke meja (ke arah sorot lampu)
  const headQ = useMemo(() => {
    const dir = new THREE.Vector3(104, 0, 34).sub(head).normalize()
    return new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir)
  }, [head])
  const WHITE = { color: '#F3F2EE', roughness: 0.38, metalness: 0.02 }
  return (
    <group>
      {/* alas bulat putih */}
      <mesh position={[L.base[0], 1.1, L.base[1]]} castShadow receiveShadow>
        <cylinderGeometry args={[5.2, 5.5, 2.2, 64]} />
        <meshPhysicalMaterial {...WHITE} clearcoat={0.4} />
      </mesh>
      <mesh position={[L.base[0], 2.21, L.base[1]]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[5.2, 64]} />
        <meshPhysicalMaterial {...WHITE} clearcoat={0.5} />
      </mesh>
      {/* tombol sentuh kecil di alas */}
      {[-1.4, 0, 1.4].map((dx) => (
        <mesh key={dx} ref={dx === 0 ? touch : undefined} position={[L.base[0] + dx, 2.23, L.base[1] + 3.4]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.22, 16]} />
          <meshBasicMaterial color={night && dx === 0 ? '#FFD38A' : '#C9C7C1'} toneMapped={false} />
        </mesh>
      ))}
      <mesh position={[L.base[0], 2.6, L.base[1]]} castShadow>
        <cylinderGeometry args={[0.7, 0.9, 0.9, 24]} />
        <meshPhysicalMaterial {...WHITE} />
      </mesh>
      {/* leher angsa */}
      <mesh geometry={neck} castShadow>
        <meshPhysicalMaterial {...WHITE} />
      </mesh>
      {/* kepala bulat pipih */}
      <group position={head} quaternion={headQ}>
        {/* tanpa castShadow: bayangan kepala lampu jatuh lepas di dinding & terlihat seperti kotak abu-abu */}
        <mesh>
          <cylinderGeometry args={[4.6, 4.6, 1.3, 64]} />
          <meshPhysicalMaterial {...WHITE} clearcoat={0.5} />
        </mesh>
        <mesh position={[0, 0.66, 0]}>
          <cylinderGeometry args={[4.3, 4.6, 0.04, 64]} />
          <meshPhysicalMaterial {...WHITE} clearcoat={0.6} />
        </mesh>
        {/* panel LED (diffuser) di bawah */}
        <mesh position={[0, -0.66, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <circleGeometry args={[4.1, 64]} />
          <meshStandardMaterial color="#FFF8EA" emissive="#FFD9A0" emissiveIntensity={night ? 4.5 : 0.18} roughness={0.5} toneMapped={false} />
        </mesh>
      </group>
    </group>
  )
}

/* angka 7 segmen: a b c d e f g */
const SEG: Record<string, string> = {
  '0': 'abcdef', '1': 'bc', '2': 'abdeg', '3': 'abcdg', '4': 'bcfg', '5': 'acdfg', '6': 'acdefg', '7': 'abc', '8': 'abcdefg', '9': 'abcdfg',
}
/* ---------- jam digital 3D model "LED wall clock": angka besar berbingkai putih, segmen biru ---------- */
const CK = { dw: 2.9, dh: 5.3, t: 0.62, m: 0.14, depth: 0.95, lift: 0.75 }
/** poligon segmen (ujung lancip) dalam koordinat satu digit (0..dw, 0..dh) */
function segShapes() {
  const { dw, dh, t } = CK
  const g = 0.07 // celah putih antar segmen
  const hBar = (y: number) => {
    const x0 = g
    const x1 = dw - g
    return [
      [x0 + t * 0.15, y],
      [x0 + t * 0.6, y + t / 2],
      [x1 - t * 0.6, y + t / 2],
      [x1 - t * 0.15, y],
      [x1 - t * 0.6, y - t / 2],
      [x0 + t * 0.6, y - t / 2],
    ]
  }
  const vBar = (x: number, y0: number, y1: number) => [
    [x, y0 + t * 0.15],
    [x + t / 2, y0 + t * 0.6],
    [x + t / 2, y1 - t * 0.6],
    [x, y1 - t * 0.15],
    [x - t / 2, y1 - t * 0.6],
    [x - t / 2, y0 + t * 0.6],
  ]
  const half = dh / 2
  const pts: Record<string, number[][]> = {
    a: hBar(dh - t / 2),
    g: hBar(half),
    d: hBar(t / 2),
    f: vBar(t / 2, half + g, dh - g),
    b: vBar(dw - t / 2, half + g, dh - g),
    e: vBar(t / 2, g, half - g),
    c: vBar(dw - t / 2, g, half - g),
  }
  const out: Record<string, THREE.BufferGeometry> = {}
  for (const k of Object.keys(pts)) {
    const sh = new THREE.Shape(pts[k].map(([x, y]) => new THREE.Vector2(x, y)))
    out[k] = new THREE.ExtrudeGeometry(sh, { depth: 0.12, bevelEnabled: false })
  }
  return out
}
/** bingkai putih: persegi panjang bersudut terpotong dengan dua jendela tembus (lubang angka 8) */
function digitFrame() {
  const { dw, dh, t, m, depth } = CK
  const c = 0.45
  const x0 = -m
  const y0 = -m
  const x1 = dw + m
  const y1 = dh + m
  const sh = new THREE.Shape()
  sh.moveTo(x0 + c, y0)
  sh.lineTo(x1 - c, y0)
  sh.lineTo(x1, y0 + c)
  sh.lineTo(x1, y1 - c)
  sh.lineTo(x1 - c, y1)
  sh.lineTo(x0 + c, y1)
  sh.lineTo(x0, y1 - c)
  sh.lineTo(x0, y0 + c)
  sh.closePath()
  const win = (wx0: number, wy0: number, wx1: number, wy1: number) => {
    const p = new THREE.Path()
    const r = 0.12
    p.moveTo(wx0 + r, wy0)
    p.lineTo(wx1 - r, wy0)
    p.lineTo(wx1, wy0 + r)
    p.lineTo(wx1, wy1 - r)
    p.lineTo(wx1 - r, wy1)
    p.lineTo(wx0 + r, wy1)
    p.lineTo(wx0, wy1 - r)
    p.lineTo(wx0, wy0 + r)
    p.closePath()
    return p
  }
  sh.holes.push(win(t, dh / 2 + t / 2, dw - t, dh - t), win(t, t, dw - t, dh / 2 - t / 2))
  const g = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.06, bevelSegments: 3 })
  g.translate(0, 0, -depth)
  return g
}

/** Jam digital LED putih bergaya "3D wall clock": empat angka besar berbingkai, segmen biru menyala. */
export function LedClock({ night = false }: { night?: boolean }) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 10000)
    return () => clearInterval(id)
  }, [])
  const segs = useMemo(() => segShapes(), [])
  const frame = useMemo(() => digitFrame(), [])
  const time = useMemo(
    () => new Date(now).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Asia/Jakarta' }).replace('.', ':'),
    [now],
  )
  const hour = +time.slice(0, 2)
  // jam 12-an seperti jam aslinya, lampu "PM" menyala siang-malam
  const h12 = ((hour + 11) % 12) + 1
  const digits = [String(h12).padStart(2, ' ')[0], String(h12).padStart(2, '0')[1], time[3], time[4]]
  const label = useMemo(
    () =>
      canvasTexture(256, 400, (g, w, h) => {
        g.fillStyle = '#F6F6F4'
        g.fillRect(0, 0, w, h)
        g.fillStyle = '#3A3D42'
        g.font = '700 26px Manrope, sans-serif'
        g.textAlign = 'center'
        g.fillText('PM', w * 0.22, 46)
        g.fillText('AL', w * 0.78, 46)
        g.fillText('TEMP', w * 0.78, h * 0.72)
      }),
    [],
  )
  const { dw, dh, lift } = CK
  const gap = 0.2
  const mw = 2.5
  const xs = [-(mw / 2 + gap + dw * 2 + gap), -(mw / 2 + gap + dw), mw / 2 + gap, mw / 2 + gap + dw + gap]
  // siang: angka navy pekat (kontras di bodi putih); malam: biru muda menyala. Berganti halus saat lampu dinyalakan/dimatikan.
  const lit = useMemo(
    () => new THREE.MeshStandardMaterial({ color: night ? '#8FD3FA' : '#1F2E52', emissive: '#1A86E0', emissiveIntensity: night ? 1.8 : 0, roughness: 0.35 }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  )
  const goal = useRef(night ? 1 : 0)
  goal.current = night ? 1 : 0
  const mix = useRef(goal.current)
  const DAY = useMemo(() => new THREE.Color('#1F2E52'), [])
  const NIGHT = useMemo(() => new THREE.Color('#8FD3FA'), [])
  useFrame((_, dt) => {
    const m = mix.current + (goal.current - mix.current) * Math.min(1, dt * 4)
    if (Math.abs(m - mix.current) < 1e-4 && m === goal.current) return
    mix.current = Math.abs(m - goal.current) < 0.002 ? goal.current : m
    lit.color.copy(DAY).lerp(NIGHT, mix.current)
    lit.emissiveIntensity = 1.8 * mix.current
  })
  const unlit = useMemo(() => new THREE.MeshStandardMaterial({ color: '#D9DCE1', roughness: 0.6 }), [])
  return (
    <group position={[mid(OBJ.clock.x), 0, mid(OBJ.clock.z)]}>
      {/* sedikit miring ke belakang, bertumpu pada dua kaki */}
      <group position={[0, lift, 0.6]} rotation={[-0.12, 0, 0]}>
        {digits.map((ch, i) => (
          <group key={i} position={[xs[i], 0, 0]}>
            <mesh geometry={frame} castShadow receiveShadow>
              <meshStandardMaterial color="#F7F7F5" roughness={0.45} />
            </mesh>
            {'abcdefg'.split('').map((k) => (
              // sedikit di depan muka bingkai (bevel 0.06) supaya tidak "bertabrakan" & berkedip
              <mesh key={k} geometry={segs[k]} material={ch !== ' ' && (SEG[ch] ?? '').includes(k) ? lit : unlit} position={[0, 0, 0.075]} />
            ))}
          </group>
        ))}
        {/* modul tengah dengan tulisan PM / AL / TEMP */}
        <RoundedBox args={[mw, dh * 0.82, 0.9]} radius={0.12} smoothness={3} position={[0, dh / 2, -0.45]} castShadow>
          <meshStandardMaterial color="#F7F7F5" roughness={0.45} />
        </RoundedBox>
        <mesh position={[0, dh / 2, 0.01]}>
          <planeGeometry args={[mw - 0.2, dh * 0.82 - 0.2]} />
          <meshStandardMaterial map={label.tex} roughness={0.5} />
        </mesh>
        <mesh position={[-mw * 0.28, dh / 2 + dh * 0.82 * 0.35, 0.03]}>
          <circleGeometry args={[0.16, 24]} />
          <meshStandardMaterial color={night ? '#9FD8FA' : '#1F2E52'} emissive="#2E9BEA" emissiveIntensity={night ? 1.6 : 0} />
        </mesh>
      </group>
      {/* dua kaki penyangga */}
      {[-mw / 2 - 0.2, mw / 2 + 0.2].map((x) => (
        <group key={x} position={[x, 0, 0]}>
          <mesh position={[0, 0.42, 0.2]} rotation={[0.35, 0, 0]} castShadow>
            <boxGeometry args={[0.55, 1.1, 0.35]} />
            <meshStandardMaterial color="#F2F2F0" roughness={0.45} />
          </mesh>
          <mesh position={[0, 0.08, -0.3]} castShadow receiveShadow>
            <boxGeometry args={[0.55, 0.16, 1.6]} />
            <meshStandardMaterial color="#F2F2F0" roughness={0.45} />
          </mesh>
        </group>
      ))}
    </group>
  )
}

/** Kaktus bergerigi dalam pot terakota (pajangan, bisa digoyang). */
/** Kerikil hias kecil-kecil di atas tanah pot (putih, abu, krem, sedikit terakota). */
function Pebbles({ cx, cz, y, r }: { cx: number; cz: number; y: number; r: number }) {
  const ref = useRef<THREE.InstancedMesh>(null)
  const geo = useMemo(() => {
    const g = new THREE.IcosahedronGeometry(1, 1)
    const p = g.attributes.position as THREE.BufferAttribute
    // sedikit penyok supaya tidak bulat sempurna
    for (let i = 0; i < p.count; i++) {
      const k = 0.85 + 0.3 * Math.abs(Math.sin(p.getX(i) * 5.1 + p.getY(i) * 3.7 + p.getZ(i) * 4.3))
      p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * 0.6, p.getZ(i) * k)
    }
    g.computeVertexNormals()
    return g
  }, [])
  const items = useMemo(() => {
    let s = 5
    const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647)
    const cols = ['#F2EFE8', '#E4DED3', '#CFC8BC', '#B9B2A6', '#D8C9B0', '#9E968A', '#C9A68C']
    const out: { p: [number, number, number]; s: number; rot: number; c: string }[] = []
    let tries = 0
    while (out.length < 170 && tries++ < 4000) {
      const a = rnd() * Math.PI * 2
      const d = Math.sqrt(rnd()) * (r - 0.25)
      const x = Math.cos(a) * d
      const z = Math.sin(a) * d
      const sz = 0.14 + rnd() * 0.2
      if (out.some((o) => Math.hypot(o.p[0] - x, o.p[2] - z) < (o.s + sz) * 0.95)) continue
      out.push({ p: [x, sz * 0.35 + rnd() * 0.05, z], s: sz, rot: rnd() * Math.PI, c: cols[(rnd() * cols.length) | 0] })
    }
    return out
  }, [r])
  useEffect(() => {
    const m = ref.current
    if (!m) return
    const o = new THREE.Object3D()
    const c = new THREE.Color()
    items.forEach((it, i) => {
      o.position.set(...it.p)
      o.rotation.set(it.rot * 0.3, it.rot, it.rot * 0.2)
      o.scale.setScalar(it.s)
      o.updateMatrix()
      m.setMatrixAt(i, o.matrix)
      m.setColorAt(i, c.set(it.c))
    })
    m.instanceMatrix.needsUpdate = true
    if (m.instanceColor) m.instanceColor.needsUpdate = true
  }, [items])
  return (
    <instancedMesh ref={ref} args={[geo, undefined, items.length]} position={[cx, y, cz]} castShadow receiveShadow>
      <meshStandardMaterial roughness={0.75} />
    </instancedMesh>
  )
}

export function Cactus({ shakeAt }: { shakeAt: number }) {
  const ref = useRef<THREE.Group>(null)
  const geo = useMemo(() => {
    const g = new THREE.CapsuleGeometry(1.9, 6, 12, 40)
    const p = g.attributes.position as THREE.BufferAttribute
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i)
      const z = p.getZ(i)
      const a = Math.atan2(z, x)
      const k = 1 + Math.pow(Math.abs(Math.cos(a * 4)), 3) * 0.1
      p.setX(i, x * k)
      p.setZ(i, z * k)
    }
    g.computeVertexNormals()
    return g
  }, [])
  const spines = useMemo(() => {
    const pts: number[] = []
    for (let i = 0; i < 260; i++) {
      const a = (Math.floor(Math.random() * 8) / 8) * Math.PI * 2
      const y = Math.random() * 8 - 4
      const r = 2.1 * (Math.abs(y) > 3 ? Math.sqrt(Math.max(0, 1 - ((Math.abs(y) - 3) / 1.9) ** 2)) : 1)
      pts.push(Math.cos(a) * r, y, Math.sin(a) * r)
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3))
    return g
  }, [])
  useFrame(() => {
    if (!ref.current) return
    const a = Math.max(0, 1 - (performance.now() - shakeAt) / 900)
    ref.current.rotation.z = Math.sin(performance.now() * 0.03) * 0.18 * a
  })
  const P = OBJ.pot
  return (
    <group>
      <mesh position={[P.cx, P.h / 2, P.cz]} castShadow receiveShadow>
        <cylinderGeometry args={[P.r, P.r * 0.78, P.h, 40]} />
        <meshStandardMaterial color="#C0704A" roughness={0.88} />
      </mesh>
      <mesh position={[P.cx, P.h - 0.4, P.cz]} castShadow>
        <cylinderGeometry args={[P.r + 0.35, P.r + 0.35, 1, 40]} />
        <meshStandardMaterial color="#C77A52" roughness={0.85} />
      </mesh>
      <mesh position={[P.cx, P.h - 0.05, P.cz]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[P.r, 32]} />
        <meshStandardMaterial color="#4A3626" roughness={1} />
      </mesh>
      <Pebbles cx={P.cx} cz={P.cz} y={P.h - 0.05} r={P.r} />
      <group ref={ref} position={[P.cx, P.h, P.cz]}>
        <mesh geometry={geo} position={[0, 4.5, 0]} castShadow>
          <meshStandardMaterial color="#4E8B5C" roughness={0.65} />
        </mesh>
        <points geometry={spines} position={[0, 4.5, 0]}>
          <pointsMaterial color="#F3EEDC" size={0.12} />
        </points>
        <mesh position={[-2.5, 5.2, 0]} rotation={[0, 0, 0.55]} castShadow>
          <capsuleGeometry args={[0.85, 2.2, 8, 20]} />
          <meshStandardMaterial color="#4E8B5C" roughness={0.65} />
        </mesh>
        <mesh position={[0, 9.4, 0]}>
          <sphereGeometry args={[0.6, 16, 12]} />
          <meshStandardMaterial color="#F28DA6" roughness={0.6} />
        </mesh>
      </group>
    </group>
  )
}

/** Tekstur asap lembut untuk uap minuman: banyak gumpalan tipis bergradasi halus, tanpa tepi keras. */
function useSteamTexture() {
  return useMemo(() => {
    const w = 256
    const h = 512
    const A = new Float32Array(w * h)
    const N = 150
    for (let i = 0; i < N; i++) {
      const f = i / N
      const cy = h * 0.92 - f * h * 0.8
      const cx = w / 2 + Math.sin(f * 7.5) * w * 0.12 + Math.sin(f * 19 + 1) * w * 0.03
      const r = w * (0.1 + f * 0.2)
      // makin ke atas makin tipis
      const a = 0.06 * (1 - f * 0.55)
      const x0 = Math.max(0, Math.floor(cx - r)), x1 = Math.min(w - 1, Math.ceil(cx + r))
      const y0 = Math.max(0, Math.floor(cy - r)), y1 = Math.min(h - 1, Math.ceil(cy + r))
      for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) {
          const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy) / r
          if (d >= 1) continue
          const v = a * stops(d, [[0, 1], [0.45, 0.45], [1, 0]])
          const k = y * w + x
          A[k] += v * (1 - A[k])
        }
      }
    }
    return alphaTextureFrom(w, h, [255, 255, 255], A)
  }, [])
}

type Step = 'water' | 'ice' | 'matcha' | 'milk' | 'stir'
type Kind = 'hot' | 'iced'
const RECIPE: Record<Kind, { k: Step; label: string; to: number; color: string }[]> = {
  hot: [
    { k: 'water', label: 'Pour hot water from the thermos', to: 0.38, color: '#D7E4E2' },
    { k: 'matcha', label: 'Pour in the matcha', to: 0.62, color: '#5E8F2E' },
    { k: 'milk', label: 'Add fresh milk', to: 1, color: '#A9C27A' },
    { k: 'stir', label: 'Stir it gently', to: 1, color: '#9DBB63' },
  ],
  iced: [
    { k: 'ice', label: 'Drop in the ice cubes', to: 0, color: '#5E8F2E' },
    { k: 'matcha', label: 'Pour in the matcha', to: 0.42, color: '#5E8F2E' },
    { k: 'milk', label: 'Add cold milk', to: 1, color: '#9FBE6B' },
    { k: 'stir', label: 'Stir it gently', to: 1, color: '#93B65E' },
  ],
}
/**
 * es batu tersebar di seluruh gelas: (sudut, jarak dari tengah, tumpukan saat gelas kosong, putaran,
 * kedalaman: 0 = dasar gelas, 1 = mengapung di permukaan)
 */
const ICE = [
  [0.2, 1.2, 0, 0.3, 1],
  [2.25, 1.15, 0, 1.1, 1],
  [4.3, 1.2, 0, 2.2, 0.95],
  [1.2, 1.1, 1, 0.8, 0.55],
  [3.3, 1.15, 1, 1.9, 0.5],
  [5.3, 1.0, 2, 2.6, 0.12],
] as const
const ICE_S = 1.62
const STEP_SEC = 1.9

const CARAFE_BLACK = { color: '#1B1C1F', metalness: 0.55, roughness: 0.42 }
/** Teko termos stainless hitam (880 ml): badan membulat, tutup flip, cerat, gagang melengkung. */
function Thermos() {
  const body = useMemo(() => {
    const pts = [
      [0, 0],
      [3.0, 0],
      [3.3, 0.25],
      [3.45, 1.2],
      [3.5, 3.6],
      [3.3, 6.6],
      [2.9, 8.8],
      [2.45, 10.1],
      [2.35, 10.6],
      [0, 10.6],
    ].map(([r, y]) => new THREE.Vector2(r, y))
    return new THREE.LatheGeometry(pts, 64)
  }, [])
  return (
    <group>
      <mesh geometry={body} castShadow>
        <meshStandardMaterial {...CARAFE_BLACK} />
      </mesh>
      {/* tutup flip */}
      <mesh position={[0, 11.05, 0]} castShadow>
        <cylinderGeometry args={[2.4, 2.45, 0.9, 48]} />
        <meshStandardMaterial color="#121315" metalness={0.3} roughness={0.5} />
      </mesh>
      <mesh position={[0.9, 11.6, 0]} rotation={[0, 0, -0.18]} castShadow>
        <boxGeometry args={[2.2, 0.35, 1.3]} />
        <meshStandardMaterial color="#121315" metalness={0.3} roughness={0.5} />
      </mesh>
      {/* cerat di kiri */}
      <mesh position={[-2.75, 10.55, 0]} rotation={[0, 0, Math.PI / 2 - 0.35]} castShadow>
        <cylinderGeometry args={[0.35, 0.75, 1.3, 24, 1, true]} />
        <meshStandardMaterial {...CARAFE_BLACK} side={THREE.DoubleSide} />
      </mesh>
      {/* gagang di kanan */}
      <mesh position={[3.1, 7.2, 0]} rotation={[0, 0, -Math.PI / 2]} castShadow>
        <torusGeometry args={[2.6, 0.45, 16, 40, Math.PI * 1.05]} />
        <meshStandardMaterial color="#121315" metalness={0.3} roughness={0.5} />
      </mesh>
    </group>
  )
}

function MatchaPitcher() {
  return (
    <group>
      <mesh position={[0, 2.2, 0]} castShadow>
        <cylinderGeometry args={[1.9, 1.5, 4.4, 32, 1, true]} />
        <meshStandardMaterial color="#E7E1D2" roughness={0.5} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, 3.9, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[1.8, 32]} />
        <meshStandardMaterial color="#5E8F2E" roughness={0.4} />
      </mesh>
      <mesh position={[0, 0.1, 0]}>
        <cylinderGeometry args={[1.5, 1.5, 0.2, 32]} />
        <meshStandardMaterial color="#E7E1D2" roughness={0.5} />
      </mesh>
      <mesh position={[-1.85, 4.25, 0]} rotation={[0, 0, 0.5]}>
        <boxGeometry args={[0.6, 0.2, 0.9]} />
        <meshStandardMaterial color="#E7E1D2" roughness={0.5} />
      </mesh>
    </group>
  )
}

/** Kotak susu segar (karton atap pelana) biru-putih dengan tutup putih. */
function MilkCarton() {
  const side = useMemo(
    () =>
      canvasTexture(256, 640, (g, w, h) => {
        const bg = g.createLinearGradient(0, 0, 0, h)
        bg.addColorStop(0, '#62B6E6')
        bg.addColorStop(1, '#3E9AD6')
        g.fillStyle = bg
        g.fillRect(0, 0, w, h)
        // cipratan susu putih menyilang
        g.fillStyle = '#FFFFFF'
        g.beginPath()
        g.moveTo(w * 0.55, 0)
        g.bezierCurveTo(w * 1.1, h * 0.3, -w * 0.2, h * 0.55, w * 0.45, h)
        g.lineTo(w * 0.95, h)
        g.bezierCurveTo(w * 0.35, h * 0.6, w * 1.3, h * 0.3, w * 0.85, 0)
        g.closePath()
        g.fill()
        for (let i = 0; i < 14; i++) {
          g.beginPath()
          g.arc(w * (0.3 + Math.random() * 0.6), h * (0.2 + Math.random() * 0.6), 3 + Math.random() * 7, 0, Math.PI * 2)
          g.fill()
        }
        g.fillStyle = '#FFFFFF'
        g.font = '900 40px Manrope, sans-serif'
        g.fillText('100%', 18, 70)
        g.font = '800 24px Manrope, sans-serif'
        g.fillText('PURE MILK', 18, 100)
        g.save()
        g.translate(w * 0.62, h * 0.78)
        g.rotate(-Math.PI / 2.3)
        g.fillStyle = '#1F6E3A'
        g.font = 'italic 900 58px Manrope, sans-serif'
        g.fillText('Fresh', 0, 0)
        g.restore()
        g.fillStyle = '#1F6E3A'
        g.font = '800 26px Manrope, sans-serif'
        g.fillText('Fresh', w - 110, h - 110)
        g.fillText('Milk', w - 110, h - 80)
      }).tex,
    [],
  )
  const roof = useMemo(() => {
    // prisma atap pelana, punggung sejajar sumbu z
    const sh = new THREE.Shape()
    sh.moveTo(-1.7, 0)
    sh.lineTo(1.7, 0)
    sh.lineTo(0.12, 1.5)
    sh.lineTo(-0.12, 1.5)
    sh.closePath()
    const g = new THREE.ExtrudeGeometry(sh, { depth: 3.4, bevelEnabled: false })
    g.translate(0, 0, -1.7)
    return g
  }, [])
  return (
    <group>
      <mesh position={[0, 4.25, 0]} castShadow>
        <boxGeometry args={[3.4, 8.5, 3.4]} />
        <meshStandardMaterial attach="material-0" map={side} roughness={0.5} />
        <meshStandardMaterial attach="material-1" map={side} roughness={0.5} />
        <meshStandardMaterial attach="material-2" color="#EAF4FA" roughness={0.5} />
        <meshStandardMaterial attach="material-3" color="#EAF4FA" roughness={0.5} />
        <meshStandardMaterial attach="material-4" map={side} roughness={0.5} />
        <meshStandardMaterial attach="material-5" map={side} roughness={0.5} />
      </mesh>
      <mesh geometry={roof} position={[0, 8.5, 0]} castShadow>
        <meshStandardMaterial color="#4FA8DD" roughness={0.5} />
      </mesh>
      <mesh position={[0, 10.15, 0]} castShadow>
        <boxGeometry args={[0.24, 0.5, 3.4]} />
        <meshStandardMaterial color="#EAF4FA" roughness={0.5} />
      </mesh>
      {/* tutup ulir putih di sisi kiri atap */}
      <mesh position={[-0.95, 9.35, 0.4]} rotation={[0, 0, Math.atan2(1.58, 1.5)]} castShadow>
        <cylinderGeometry args={[0.6, 0.62, 0.6, 32]} />
        <meshStandardMaterial color="#FAFAF8" roughness={0.35} />
      </mesh>
    </group>
  )
}

/** Titik cerat (lokal, x ke kiri negatif) dan seberapa miring saat menuang. */
const POUR: Record<Exclude<Step, 'stir' | 'ice'>, { spout: [number, number]; tilt: number; scale: number }> = {
  water: { spout: [-3.4, 10.7], tilt: 1.2, scale: 0.66 },
  matcha: { spout: [-2.1, 4.3], tilt: 1.65, scale: 1 },
  milk: { spout: [-1.25, 9.7], tilt: 1.85, scale: 1 },
}

/**
 * Gelas matcha latte: gim bikin minuman.
 * Klik = seruput (5 kali habis). Kalau kosong, tekan & tahan untuk bikin lagi:
 * termos air panas → teh matcha → susu segar → diaduk sendok → jadi!
 */
const _mc = new THREE.Vector3()
const _md = new THREE.Vector3()
const _mo = new THREE.Vector3()
type FadeData = { o0: number; t0: boolean; last: number }
/** kalikan opacity semua material dengan f; nilai yang diubah kode lain (uap, es) ikut terbaca ulang */
function applyFade(g: THREE.Object3D, f: number) {
  g.traverse((o) => {
    const mats = (o as THREE.Mesh).material
    if (!mats) return
    for (const m of Array.isArray(mats) ? mats : [mats]) {
      const u = m.userData as { fade?: FadeData }
      if (!u.fade) u.fade = { o0: m.opacity, t0: m.transparent, last: m.opacity }
      const d = u.fade
      if (m.opacity !== d.last) d.o0 = m.opacity
      const wantT = f < 1 ? true : d.t0
      if (m.transparent !== wantT) {
        m.transparent = wantT
        m.needsUpdate = true
      }
      m.opacity = d.o0 * f
      d.last = m.opacity
    }
  })
}
export function MatchaGlass({ reduced, focused, other, onFocus }: { reduced: boolean; focused: boolean; other: boolean; onFocus: () => void }) {
  // saat kamera fokus ke benda lain dan gelas ini menghalangi pandangan, gelas memudar
  const root = useRef<THREE.Group>(null)
  const fade = useRef(1)
  const M = OBJ.matcha
  const steam = useSteamTexture()
  const wisps = useRef<THREE.Mesh[]>([])
  const liquid = useRef<THREE.Mesh>(null)
  const liquidMat = useRef<THREE.MeshPhysicalMaterial>(null)
  const foamRef = useRef<THREE.Mesh>(null)
  const foamMat = useRef<THREE.MeshStandardMaterial>(null)
  const glassG = useRef<THREE.Group>(null)
  const prop = useRef<THREE.Group>(null)
  const stream = useRef<THREE.Mesh>(null)
  const streamMat = useRef<THREE.MeshStandardMaterial>(null)
  const spoon = useRef<THREE.Group>(null)
  const [level, setLevel] = useState(1)
  const [making, setMaking] = useState<{ step: number } | null>(null)
  const [hover, setHover] = useState(false)
  const [holding, setHolding] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)
  /** minuman yang ada di gelas sekarang (menentukan uap / es batu) */
  const [kind, setKind] = useState<Kind>('hot')
  /** pilihan untuk minuman berikutnya saat gelas kosong */
  const [pick, setPick] = useState<Kind | null>(null)
  const STEPS = RECIPE[making ? kind : pick ?? kind]
  const ice = useRef<THREE.Mesh[]>([])
  const iceT = useRef<number[]>(ICE.map(() => 0))
  const steamOn = useRef(1)
  const st = useRef({ shown: 1, holding: false, prog: 0, step: 0, sipAt: -10, pourStop: null as null | (() => void), lastTink: 0, skipClick: false, color: new THREE.Color('#86A84B'), foam: 1 })

  const foam = useMemo(
    () =>
      canvasTexture(256, 256, (g, w, h) => {
        g.fillStyle = '#9DBB63'
        g.fillRect(0, 0, w, h)
        g.fillStyle = '#EEF0DC'
        g.beginPath()
        g.ellipse(w / 2, h / 2, 70, 92, 0, 0, Math.PI * 2)
        g.fill()
        g.strokeStyle = '#9DBB63'
        g.lineWidth = 7
        for (let i = 0; i < 6; i++) {
          g.beginPath()
          g.ellipse(w / 2, h / 2 + 64 - i * 22, 60 - i * 8, 14, 0, Math.PI, 0)
          g.stroke()
        }
        g.beginPath()
        g.moveTo(w / 2, h / 2 + 92)
        g.lineTo(w / 2, h / 2 - 80)
        g.stroke()
      }).tex,
    [],
  )

  const liquidH = M.h * 0.78
  // tatakan kayu: profil membulat di tepi + serat kayu melingkar (potongan batang)
  const coasterGeo = useMemo(() => {
    const R = M.r + 1.35
    const pts = [new THREE.Vector2(0, 0), new THREE.Vector2(R - 0.15, 0)]
    for (let i = 0; i <= 8; i++) {
      const a = -Math.PI / 2 + (i / 8) * Math.PI
      pts.push(new THREE.Vector2(R - 0.15 + Math.cos(a) * 0.2, 0.22 + Math.sin(a) * 0.2))
    }
    pts.push(new THREE.Vector2(0, 0.44))
    return new THREE.LatheGeometry(pts, 96)
  }, [M.r])
  const grain = useMemo(
    () =>
      canvasTexture(512, 512, (g, w, h) => {
        g.fillStyle = '#B98552'
        g.fillRect(0, 0, w, h)
        for (let r = 6; r < w * 0.72; r += 5 + Math.random() * 6) {
          g.beginPath()
          g.ellipse(w / 2 + Math.sin(r) * 3, h / 2 + Math.cos(r * 0.7) * 3, r, r * 0.97, 0, 0, Math.PI * 2)
          g.strokeStyle = `rgba(${Math.random() > 0.5 ? '120,74,36' : '214,168,116'},${0.25 + Math.random() * 0.3})`
          g.lineWidth = 1 + Math.random() * 2.2
          g.stroke()
        }
        for (let i = 0; i < 1400; i++) {
          g.fillStyle = `rgba(90,55,25,${Math.random() * 0.12})`
          g.fillRect(Math.random() * w, Math.random() * h, 1, 3)
        }
      }).tex,
    [],
  )
  const stopPour = () => {
    st.current.pourStop?.()
    st.current.pourStop = null
  }
  useEffect(() => stopPour, [])

  const sip = () => {
    if (making || level <= 0.001) return
    sfx.sip()
    st.current.sipAt = performance.now()
    const next = Math.max(0, Math.round((level - 0.2) * 10) / 10)
    setLevel(next)
    setMsg(null)
    if (next <= 0.001) setPick(null)
  }

  useFrame(({ clock, camera }, dtRaw) => {
    const dt = Math.min(dtRaw, 0.1)
    const s = st.current
    const t = clock.elapsedTime
    // proses bikin minuman (jalan selama ditekan)
    if (making) {
      const step = STEPS[s.step]
      if (s.holding) {
        s.prog += dt / STEP_SEC
        const pouring = step.k !== 'stir' && step.k !== 'ice' && s.prog > 0.3 && s.prog < 0.8
        if (pouring && !s.pourStop) s.pourStop = startPour(step.k === 'water' ? 'water' : step.k === 'milk' ? 'milk' : 'thick')
        if (!pouring && s.pourStop) stopPour()
        if (step.k === 'ice') {
          // es batu jatuh satu per satu
          ICE.forEach((_, i) => {
            const at = 0.12 + i * 0.12
            if (s.prog >= at && iceT.current[i] === 0) {
              iceT.current[i] = 0.0001
              setTimeout(() => sfx.tink(), 160)
            }
          })
        }
        if (step.k === 'stir' && s.prog > 0.2 && s.prog < 0.85 && t - s.lastTink > 0.55) {
          sfx.tink()
          s.lastTink = t
        }
        if (s.prog >= 1) {
          s.prog = 0
          if (s.step < STEPS.length - 1) {
            s.step++
            setMaking({ step: s.step })
          } else {
            stopPour()
            setMaking(null)
            setLevel(1)
            sfx.ready()
            setMsg(kind === 'iced' ? 'Your iced matcha latte is ready! 🧊' : 'Your hot matcha latte is ready! ☕')
            setTimeout(() => setMsg(null), 2200)
          }
        }
      } else if (s.pourStop) stopPour()
      // isi gelas naik selama dituang
      const prev = s.step === 0 ? 0 : STEPS[s.step - 1].to
      const pourK = Math.min(1, Math.max(0, (s.prog - 0.3) / 0.5))
      s.shown = prev + (step.to - prev) * pourK
      s.color.lerp(new THREE.Color(step.color), step.k === 'stir' ? dt * 1.5 : pourK > 0 ? dt * 2 : 0)
      s.foam = step.k === 'stir' && kind === 'hot' ? Math.max(0, (s.prog - 0.3) / 0.6) : 0
    } else {
      s.shown += (level - s.shown) * (reduced ? 1 : 1 - Math.pow(0.01, dt))
      if (level > 0 && kind === 'hot') s.foam += (1 - s.foam) * dt * 2
      if (kind === 'iced') s.foam = 0
    }
    const lv = Math.max(0.0001, s.shown)
    if (liquid.current) {
      liquid.current.visible = s.shown > 0.01
      liquid.current.scale.y = lv
      liquid.current.position.y = 0.6 + (liquidH * lv) / 2
    }
    if (liquidMat.current) {
      liquidMat.current.color.copy(s.color)
      // air panas masih bening, makin pekat setelah matcha masuk
      const clear = making && s.step === 0 ? 0.5 : kind === 'iced' ? 0.9 : 0.96
      // matcha dingin: es batu di dalam tetap terlihat menembus susu
      liquidMat.current.depthWrite = kind !== 'iced'
      liquidMat.current.opacity += (clear - liquidMat.current.opacity) * Math.min(1, dt * 3)
    }
    if (foamRef.current) {
      foamRef.current.visible = s.shown > 0.04 && s.foam > 0.02
      foamRef.current.position.y = 0.6 + liquidH * lv + 0.01
      foamRef.current.scale.setScalar(0.92 + 0.08 * Math.min(1, lv * 3))
    }
    if (foamMat.current) foamMat.current.opacity = Math.min(1, s.foam)
    // gelas diangkat sedikit saat diseruput
    const sipK = Math.max(0, 1 - (performance.now() - s.sipAt) / 700)
    if (glassG.current) {
      const lift = Math.sin(Math.PI * (1 - sipK)) * (sipK > 0 ? 1 : 0)
      glassG.current.position.set(M.cx, 0.4 + lift * 2.2, M.cz + lift * 1.5)
      glassG.current.rotation.x = lift * 0.28
    }
    // properti (termos / matcha / susu / sendok)
    const step = making ? STEPS[s.step] : null
    const pp = s.prog
    if (prop.current) {
      const on = !!step && step.k !== 'stir' && step.k !== 'ice'
      prop.current.visible = on
      if (on && step) {
        const P = POUR[step.k as Exclude<Step, 'stir' | 'ice'>]
        const th = P.tilt
        const [sx, sy] = [P.spout[0] * P.scale, P.spout[1] * P.scale]
        // posisi alas supaya cerat tepat di atas gelas saat miring (dari sisi kanan)
        const ox = sx * Math.cos(th) - sy * Math.sin(th)
        const oy = sx * Math.sin(th) + sy * Math.cos(th)
        const rest = new THREE.Vector3(M.cx + 8.5, 0.4, M.cz - 1)
        const pour = new THREE.Vector3(M.cx + 1.0 - ox, M.h + 2.6 - oy, M.cz)
        const a = pp < 0.2 ? pp / 0.2 : pp > 0.95 ? (1 - pp) / 0.05 : 1
        const m = pp < 0.2 ? 0 : pp < 0.33 ? (pp - 0.2) / 0.13 : pp < 0.8 ? 1 : pp < 0.93 ? 1 - (pp - 0.8) / 0.13 : 0
        const e = m * m * (3 - 2 * m)
        prop.current.position.lerpVectors(rest, pour, e)
        prop.current.rotation.set(0, 0, e * th)
        prop.current.scale.setScalar(Math.max(0.001, a) * P.scale)
      }
    }
    if (stream.current && streamMat.current) {
      const pouring = !!step && step.k !== 'stir' && step.k !== 'ice' && pp > 0.33 && pp < 0.8
      stream.current.visible = pouring
      if (pouring && step) {
        const top = M.h + 2.6
        const bottom = 0.6 + liquidH * lv + 0.4
        stream.current.position.set(M.cx + 1.0, (top + bottom) / 2, M.cz)
        stream.current.scale.set(1, Math.max(0.1, top - bottom), 1)
        streamMat.current.color.set(step.k === 'water' ? '#E4F1F3' : step.k === 'milk' ? '#FBFBF7' : '#5E8F2E')
        streamMat.current.opacity = step.k === 'water' ? 0.55 : 0.95
      }
    }
    if (spoon.current) {
      const stirring = step?.k === 'stir'
      spoon.current.visible = stirring
      if (stirring) {
        const a = pp < 0.15 ? pp / 0.15 : pp > 0.9 ? (1 - pp) / 0.1 : 1
        const ang = (Math.max(0, pp - 0.15) / 0.7) * Math.PI * 2 * 3
        spoon.current.position.set(M.cx + Math.cos(ang) * 1.2, 0.4 + M.h * 0.55 + (1 - a) * 8, M.cz + Math.sin(ang) * 1.2)
        spoon.current.rotation.set(Math.sin(ang) * 0.25, 0, -Math.cos(ang) * 0.25)
      }
    }
    // uap hanya untuk matcha panas; muncul & hilang perlahan
    const warmGoal = kind === 'hot' && s.shown > 0.02 ? 1 : 0
    steamOn.current += (warmGoal - steamOn.current) * Math.min(1, dt * 1.2)
    const nW = wisps.current.length
    wisps.current.forEach((m, i) => {
      if (!m) return
      const k = ((reduced ? 0.4 : t * 0.09) + i / nW) % 1
      const sway = Math.sin(t * 0.35 + i * 1.7)
      m.position.set(M.cx + sway * 0.8 * k + Math.sin(i * 2.3) * 0.5, M.h + 0.4 + k * 12, M.cz + Math.cos(t * 0.28 + i) * 0.5 * k)
      m.scale.set(0.8 + k * 1.9, 0.9 + k * 1.1, 1)
      m.quaternion.copy(camera.quaternion)
      m.rotateZ(Math.sin(t * 0.2 + i * 0.9) * 0.18)
      // naik-turun lembut: muncul pelan di bawah, memudar panjang di atas
      const fin = THREE.MathUtils.smoothstep(k, 0, 0.22)
      const fout = 1 - THREE.MathUtils.smoothstep(k, 0.45, 1)
      ;(m.material as THREE.MeshBasicMaterial).opacity = fin * fout * 0.55 * steamOn.current
    })
    // es batu: jatuh ke gelas, lalu mengapung di bawah permukaan susu
    const top = 0.6 + liquidH * lv
    ice.current.forEach((m, i) => {
      if (!m) return
      const show = kind === 'iced'
      let p = iceT.current[i]
      if (p > 0 && p < 1) p = iceT.current[i] = Math.min(1, p + dt * 2.6)
      m.visible = show && p > 0
      if (!m.visible) return
      const [ang, rad, layer, r, depth] = ICE[i]
      // lapisan kedua diputar setengah langkah supaya tidak menumpuk tepat di atas yang bawah
      const a2 = ang + layer * 0.5
      const x = Math.cos(a2) * rad
      const z = Math.sin(a2) * rad
      const rest = 0.6 + ICE_S / 2 + layer * (ICE_S * 0.8)
      // tersebar: ada yang di dasar, di tengah, dan yang mengapung sedikit menyembul; bergoyang pelan
      const bob = Math.sin(t * 0.9 + i * 1.7) * 0.06
      const surf = Math.min(top - ICE_S * 0.25 + bob, M.h - ICE_S / 2 - 0.2)
      const float = s.shown > 0.05 ? rest + (surf - rest) * depth : rest
      const y = Math.max(rest, float)
      const fall = 1 - Math.pow(1 - p, 3)
      m.position.set(M.cx + x, y + (1 - fall) * 10, M.cz + z)
      m.rotation.set(r * 0.25 + (1 - fall) * 2 + bob * 0.6, r + t * 0.05 * (i % 2 ? 1 : -1), r * 0.2)
    })
    // gelas menghalangi? cek jarak pusat gelas ke garis pandang kamera
    const g = root.current
    if (g) {
      let goal = 1
      if (other) {
        const c = g.localToWorld(_mc.set(M.cx, M.h / 2, M.cz))
        camera.getWorldDirection(_md)
        const tt = _mo.copy(c).sub(camera.position).dot(_md)
        const dist = _mo.copy(camera.position).addScaledVector(_md, tt).distanceTo(c)
        if (tt > 0 && tt < 90 && dist < 8) goal = 0
      }
      const f0 = fade.current
      fade.current += (goal - fade.current) * Math.min(1, dt * 5)
      if (Math.abs(goal - fade.current) < 0.003) fade.current = goal
      const f = fade.current
      g.visible = f > 0.01
      if (f !== f0 || f < 1) applyFade(g, f)
    }
  })

  const down = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation()
    // klik pertama cuma zoom ke gelas; mainnya setelah di-zoom
    if (!focused) return
    if (level > 0.001 && !making) return
    // gelas kosong: pilih dulu hot / iced
    if (!making && !pick) return
    ;(e.target as Element).setPointerCapture?.(e.pointerId)
    if (!making && pick) {
      setKind(pick)
      iceT.current = ICE.map(() => 0)
      st.current.step = 0
      st.current.prog = 0
      st.current.color.set(RECIPE[pick][0].color)
      st.current.foam = 0
      setMaking({ step: 0 })
      setMsg(null)
    }
    st.current.holding = true
    st.current.skipClick = true
    setHolding(true)
  }
  const up = () => {
    st.current.holding = false
    setHolding(false)
  }

  const empty = level <= 0.001
  const choosing = focused && !making && empty && !msg
  const status = making
    ? `${making.step + 1}/4 · ${STEPS[making.step].label}${holding ? '…' : ' · keep holding'}`
    : msg ??
      (focused
        ? !empty
          ? `Click to sip · ${Math.round(level * 5)}/5 left`
          : pick
            ? `${pick === 'hot' ? 'Hot' : 'Iced'} matcha latte · press & hold the glass`
            : 'All gone! Hot or iced this time?'
        : hover
          ? `${kind === 'iced' ? 'Iced' : 'Hot'} matcha latte`
          : null)

  return (
    <group ref={root}>
      {/* tatakan kayu bundar */}
      <mesh geometry={coasterGeo} position={[M.cx, 0, M.cz]} castShadow receiveShadow>
        <meshStandardMaterial color="#A9754A" roughness={0.6} />
      </mesh>
      <mesh position={[M.cx, 0.442, M.cz]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[M.r + 1.22, 96]} />
        <meshPhysicalMaterial map={grain} roughness={0.55} clearcoat={0.25} clearcoatRoughness={0.5} />
      </mesh>
      <group
        ref={glassG}
        position={[M.cx, 0.4, M.cz]}
        onPointerDown={down}
        onPointerUp={up}
        onPointerCancel={up}
        onClick={(e) => {
          e.stopPropagation()
          if (!focused) {
            onFocus()
            return
          }
          // klik yang menutup sesi tekan-tahan bukan seruputan
          if (st.current.skipClick) {
            st.current.skipClick = false
            return
          }
          sip()
        }}
        onPointerOver={(e) => {
          e.stopPropagation()
          setHover(true)
          document.body.style.cursor = 'pointer'
        }}
        onPointerOut={() => {
          setHover(false)
          up()
          document.body.style.cursor = ''
        }}
      >
        <group position={[-M.cx, 0, -M.cz]}>
          <group position={[M.cx, 0, M.cz]}>
            <mesh position={[0, 0.3, 0]}>
              <cylinderGeometry args={[M.r - 0.05, M.r - 0.15, 0.6, 96]} />
              <meshPhysicalMaterial color="#DDEBE6" roughness={0.05} clearcoat={1} transparent opacity={0.55} />
            </mesh>
            <mesh ref={liquid} position={[0, 0.6 + liquidH / 2, 0]}>
              <cylinderGeometry args={[M.r - 0.22, M.r - 0.3, liquidH, 96]} />
              <meshPhysicalMaterial ref={liquidMat} color="#86A84B" roughness={0.3} clearcoat={0.5} transparent opacity={0.96} />
            </mesh>
            <mesh ref={foamRef} position={[0, 0.6 + liquidH + 0.01, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <circleGeometry args={[M.r - 0.22, 96]} />
              <meshStandardMaterial ref={foamMat} map={foam} roughness={0.8} transparent />
            </mesh>
            <mesh position={[0, M.h / 2, 0]} castShadow>
              <cylinderGeometry args={[M.r, M.r - 0.12, M.h, 128, 1, true]} />
              <meshPhysicalMaterial color="#F4FBF8" roughness={0.03} metalness={0.1} clearcoat={1} clearcoatRoughness={0.02} transparent opacity={0.22} depthWrite={false} side={THREE.DoubleSide} envMapIntensity={2} />
            </mesh>
            {/* dinding dalam: kaca terlihat tebal di tepinya */}
            <mesh position={[0, M.h / 2 + 0.3, 0]}>
              <cylinderGeometry args={[M.r - 0.16, M.r - 0.26, M.h - 0.6, 128, 1, true]} />
              <meshPhysicalMaterial color="#F4FBF8" roughness={0.03} clearcoat={1} transparent opacity={0.12} depthWrite={false} side={THREE.BackSide} envMapIntensity={2} />
            </mesh>
            <mesh position={[0, M.h, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[M.r - 0.06, 0.075, 16, 128]} />
              <meshPhysicalMaterial color="#F4FBF8" roughness={0.03} clearcoat={1} transparent opacity={0.6} />
            </mesh>
            {/* area tekan lebih besar */}
            <mesh position={[0, M.h / 2, 0]}>
              <cylinderGeometry args={[M.r + 1.2, M.r + 1.2, M.h + 2, 16]} />
              <meshBasicMaterial transparent opacity={0} depthWrite={false} />
            </mesh>
          </group>
        </group>
      </group>
      {/* termos / matcha / susu yang muncul saat bikin minuman */}
      <group ref={prop} visible={false} raycast={() => null}>
        {making && STEPS[making.step].k === 'water' && <Thermos />}
        {making && STEPS[making.step].k === 'matcha' && <MatchaPitcher />}
        {making && STEPS[making.step].k === 'milk' && <MilkCarton />}
      </group>
      <mesh ref={stream} visible={false} raycast={() => null}>
        <cylinderGeometry args={[0.22, 0.3, 1, 12]} />
        <meshStandardMaterial ref={streamMat} color="#E4F1F3" transparent opacity={0.6} roughness={0.1} />
      </mesh>
      <group ref={spoon} visible={false} raycast={() => null}>
        <mesh position={[0, 6, 0]} castShadow>
          <cylinderGeometry args={[0.13, 0.13, 13, 10]} />
          <meshStandardMaterial color="#D5D9DE" metalness={1} roughness={0.2} />
        </mesh>
        <mesh position={[0, -0.6, 0]} scale={[1, 0.35, 1.4]}>
          <sphereGeometry args={[0.55, 16, 12]} />
          <meshStandardMaterial color="#D5D9DE" metalness={1} roughness={0.2} />
        </mesh>
      </group>
      {/* es batu (matcha dingin) */}
      {ICE.map((_, i) => (
        <RoundedBox
          key={i}
          ref={(m: THREE.Mesh | null) => void (m && (ice.current[i] = m))}
          args={[ICE_S, ICE_S * 0.9, ICE_S]}
          radius={0.22}
          smoothness={3}
          visible={false}
          renderOrder={2}
          raycast={() => null}
        >
          {/* es bening: tembus pandang dengan pantulan tajam di permukaan */}
          <meshPhysicalMaterial color="#EAF6FB" roughness={0.05} metalness={0} clearcoat={1} clearcoatRoughness={0.02} ior={1.31} specularIntensity={1} transparent opacity={0.26} depthWrite={false} envMapIntensity={2.6} />
        </RoundedBox>
      ))}
      {/* uap hangat */}
      {Array.from({ length: 10 }, (_, i) => (
        <mesh key={i} ref={(m) => void (m && (wisps.current[i] = m))} raycast={() => null}>
          <planeGeometry args={[3.4, 6.8]} />
          <meshBasicMaterial map={steam} transparent depthWrite={false} opacity={0} toneMapped={false} />
        </mesh>
      ))}
      {status && (
        <Html position={[M.cx, M.h * 0.55, M.cz + M.r]} center zIndexRange={[20, 0]} style={{ pointerEvents: choosing ? 'auto' : 'none' }}>
          <span className="desk-tip matcha-tip">
            {status}
            {making && <i className="matcha-bar" style={{ ['--p' as string]: `${((making.step + st.current.prog) / 4) * 100}%` }} />}
            {choosing && (
              <span className="matcha-pick">
                {(['hot', 'iced'] as Kind[]).map((k) => (
                  <button
                    key={k}
                    className={pick === k ? 'on' : undefined}
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={(e) => {
                      e.stopPropagation()
                      sfx.tink()
                      setPick(k)
                    }}
                  >
                    {k === 'hot' ? 'Hot' : 'Iced'}
                  </button>
                ))}
              </span>
            )}
          </span>
        </Html>
      )}
    </group>
  )
}
