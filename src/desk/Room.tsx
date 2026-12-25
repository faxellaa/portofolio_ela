import { useMemo , type ReactNode } from 'react'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { BRICK, DESK, OBJ } from './scene'
import { alphaTexture, canvasTexture, stops } from './textures'
import { Movable } from './Movable'
import { EDIT } from './layout'

/** Kain putih bergaris kotak abu-abu (seperti taplak meja). 1 tekstur = 40 × 40 cm. */
function useClothTexture() {
  return useMemo(() => {
    const t = canvasTexture(1024, 1024, (g, w, h) => {
      g.fillStyle = '#F7F6F2'
      g.fillRect(0, 0, w, h)
      // serat kain halus
      for (let i = 0; i < 26000; i++) {
        g.fillStyle = Math.random() < 0.5 ? 'rgba(0,0,0,.025)' : 'rgba(255,255,255,.4)'
        g.fillRect(Math.random() * w, Math.random() * h, 1.5, 1.5)
      }
      // garis kotak (tiap 8 cm)
      g.strokeStyle = 'rgba(95,100,108,.85)'
      g.lineWidth = 4
      for (let i = 0; i <= 5; i++) {
        const p = (i / 5) * w
        g.beginPath()
        g.moveTo(p, 0)
        g.lineTo(p, h)
        g.moveTo(0, p)
        g.lineTo(w, p)
        g.stroke()
      }
    }).tex
    t.wrapS = t.wrapT = THREE.RepeatWrapping
    t.anisotropy = 8
    return t
  }, [])
}

/**
 * Taplak yang menutupi meja dan menjuntai di depan & samping, dengan lipatan kain.
 * Dibuat dari satu bidang datar yang "dilipat" turun di luar tepi meja,
 * jadi garis kotaknya ikut menjuntai seperti kain sungguhan.
 */
function Tablecloth() {
  const tex = useClothTexture()
  const geo = useMemo(() => {
    const D = OBJ.cloth.drop
    const r = 1.6 // lengkung kain di tepi meja
    const arc = (Math.PI / 2) * r
    const x0 = -D - arc
    const x1 = DESK.w + D + arc
    const z0 = 0
    const z1 = DESK.d + D + arc
    const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0, 220, 120)
    g.rotateX(-Math.PI / 2)
    g.translate((x0 + x1) / 2, 0, (z0 + z1) / 2)
    const p = g.attributes.position as THREE.BufferAttribute
    const uv = g.attributes.uv as THREE.BufferAttribute
    const v = new THREE.Vector3()
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i)
      const z = p.getZ(i)
      uv.setXY(i, x / 40, -z / 40)
      const cx = Math.min(DESK.w, Math.max(0, x))
      const cz = Math.min(DESK.d, Math.max(0, z))
      const ox = x - cx
      const oz = z - cz
      const dist = Math.hypot(ox, oz)
      if (dist < 1e-6) {
        p.setXYZ(i, x, 0.02, z)
        continue
      }
      const nx = ox / dist
      const nz = oz / dist
      let out: number
      let y: number
      if (dist <= arc) {
        const a = dist / r
        out = r * Math.sin(a)
        y = -(r - r * Math.cos(a))
      } else {
        const d = dist - arc
        // kain sedikit melebar ke bawah + lipatan bergelombang
        const along = Math.abs(nx) > Math.abs(nz) ? z : x
        const fold = Math.sin(along * 0.42 + d * 0.05) * 0.9 + Math.sin(along * 0.17 + 1.3) * 0.6
        out = r + d * 0.07 + fold * Math.min(1, d / 10)
        y = -r - d
      }
      v.set(cx + nx * out, y + 0.02, cz + nz * out)
      p.setXYZ(i, v.x, v.y, v.z)
    }
    g.computeVertexNormals()
    return g
  }, [])
  return (
    <mesh geometry={geo} castShadow receiveShadow>
      <meshPhysicalMaterial map={tex} roughness={0.92} sheen={0.6} sheenRoughness={0.8} sheenColor="#ffffff" side={THREE.DoubleSide} />
    </mesh>
  )
}

const BOOK_COLORS = ['#2E4A7D', '#C9A227', '#7A9E7E', '#B5654A', '#EDE3CF', '#D99A9A', '#5B3A29', '#1F2F4D', '#A7B9C9', '#8C6E9E']

/** Rak buku dinding (kayu) + buku-buku + pot kecil + lampu LED tempel di bawahnya. */
const TITLES = ['TYPOGRAPHY', 'GRID SYSTEMS', 'COLOR', 'UI / UX BASICS', 'REACT', 'SKETCHBOOK', 'ALGORITHMS', 'NETWORKING', 'PHOTOGRAPHY', 'BRANDING', 'CLEAN CODE', 'ILLUSTRATION', 'LAYOUT', 'JAVASCRIPT', 'STORIES', 'DESIGN']

function light(hex: string) {
  const c = new THREE.Color(hex)
  return c.r * 0.3 + c.g * 0.59 + c.b * 0.11 > 0.6
}

/**
 * Punggung buku HD: warna dasar bertekstur kain/kertas, bayangan lengkung punggung,
 * pita & garis emas, judul vertikal, dan logo penerbit kecil.
 */
function spineTexture(color: string, wCm: number, hCm: number, i: number, lying = false) {
  const PX = 48 // piksel per cm
  const W = Math.round(wCm * PX)
  const H = Math.round(hCm * PX)
  const cw = lying ? H : W
  const ch = lying ? W : H
  return canvasTexture(cw, ch, (g) => {
    if (lying) {
      g.translate(cw, 0)
      g.rotate(Math.PI / 2)
    }
    const ink = light(color) ? '#2A2622' : '#F4EBD6'
    const gold = '#D9B45A'
    g.fillStyle = color
    g.fillRect(0, 0, W, H)
    // serat kain halus
    let s = 97 + i * 131
    const r = () => ((s = (s * 16807) % 2147483647) / 2147483647)
    for (let k = 0; k < W * H * 0.04; k++) {
      g.fillStyle = r() > 0.5 ? 'rgba(255,255,255,.05)' : 'rgba(0,0,0,.06)'
      g.fillRect(r() * W, r() * H, 1 + r() * 2, 1)
    }
    // bayangan lengkung punggung (terang di tengah, gelap di tepi)
    const sh = g.createLinearGradient(0, 0, W, 0)
    sh.addColorStop(0, 'rgba(0,0,0,.35)')
    sh.addColorStop(0.18, 'rgba(0,0,0,.05)')
    sh.addColorStop(0.5, 'rgba(255,255,255,.10)')
    sh.addColorStop(0.82, 'rgba(0,0,0,.05)')
    sh.addColorStop(1, 'rgba(0,0,0,.35)')
    g.fillStyle = sh
    g.fillRect(0, 0, W, H)
    // lekukan engsel atas/bawah
    g.fillStyle = 'rgba(0,0,0,.22)'
    g.fillRect(0, 10, W, 3)
    g.fillRect(0, H - 13, W, 3)
    const style = i % 4
    if (style === 0) {
      // dua pita kontras
      g.fillStyle = gold
      g.fillRect(0, 34, W, 4)
      g.fillRect(0, 44, W, 2)
      g.fillRect(0, H - 50, W, 2)
      g.fillRect(0, H - 44, W, 4)
    } else if (style === 1) {
      g.fillStyle = light(color) ? 'rgba(0,0,0,.75)' : 'rgba(255,255,255,.85)'
      g.fillRect(0, H * 0.12, W, H * 0.1)
    } else if (style === 2) {
      g.strokeStyle = gold
      g.lineWidth = 2
      g.strokeRect(6, 30, W - 12, H - 60)
    }
    // judul vertikal
    const title = TITLES[i % TITLES.length]
    g.save()
    g.translate(W / 2, H * 0.5)
    g.rotate(-Math.PI / 2)
    const fs = Math.min(W * 0.46, 30)
    g.font = `${i % 3 === 0 ? '700' : '800'} ${fs}px ${i % 2 ? 'Manrope, sans-serif' : '"Instrument Serif", Georgia, serif'}`
    g.fillStyle = style === 0 || style === 2 ? gold : ink
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.fillText(title, 0, 0, H * 0.62)
    g.restore()
    // inisial penulis & logo penerbit
    g.fillStyle = style === 1 && !light(color) ? '#2A2622' : ink
    g.globalAlpha = 0.85
    g.font = `600 ${Math.max(10, W * 0.24)}px Manrope, sans-serif`
    g.textAlign = 'center'
    g.fillText(String.fromCharCode(65 + ((i * 7) % 26)) + '.' + String.fromCharCode(65 + ((i * 3) % 26)), W / 2, H * 0.86)
    g.beginPath()
    g.arc(W / 2, H - 26, Math.min(W * 0.18, 8), 0, Math.PI * 2)
    g.fillStyle = style === 0 || style === 2 ? gold : ink
    g.fill()
    g.globalAlpha = 1
  }).tex
}

/** Sisi halaman buku: garis-garis kertas tipis krem. */
function pageTexture() {
  return canvasTexture(256, 256, (g, w, h) => {
    g.fillStyle = '#F1EADB'
    g.fillRect(0, 0, w, h)
    for (let y = 0; y < h; y += 2) {
      g.fillStyle = `rgba(120,100,70,${0.05 + Math.random() * 0.08})`
      g.fillRect(0, y, w, 1)
    }
  }).tex
}

/** Plat dinding persegi dengan lubang (lubang bulat untuk stop kontak, persegi untuk saklar). */
function platePlate(hole: 'round' | 'square') {
  const W = 7.2
  const r = 0.55
  const sh = new THREE.Shape()
  sh.moveTo(-W / 2 + r, -W / 2)
  sh.lineTo(W / 2 - r, -W / 2)
  sh.quadraticCurveTo(W / 2, -W / 2, W / 2, -W / 2 + r)
  sh.lineTo(W / 2, W / 2 - r)
  sh.quadraticCurveTo(W / 2, W / 2, W / 2 - r, W / 2)
  sh.lineTo(-W / 2 + r, W / 2)
  sh.quadraticCurveTo(-W / 2, W / 2, -W / 2, W / 2 - r)
  sh.lineTo(-W / 2, -W / 2 + r)
  sh.quadraticCurveTo(-W / 2, -W / 2, -W / 2 + r, -W / 2)
  const h = new THREE.Path()
  if (hole === 'round') h.absarc(0, 0, 2.35, 0, Math.PI * 2, true)
  else {
    const q = 2.45
    h.moveTo(-q, -q)
    h.lineTo(-q, q)
    h.lineTo(q, q)
    h.lineTo(q, -q)
    h.lineTo(-q, -q)
  }
  sh.holes.push(h)
  const g = new THREE.ExtrudeGeometry(sh, { depth: 0.42, bevelEnabled: true, bevelThickness: 0.1, bevelSize: 0.1, bevelSegments: 4, curveSegments: 48 })
  return g
}

/** Saklar lampu & stop kontak di dinding (plat putih). Klik saklar = ganti siang/malam. */
export function WallPlates({ night, onToggle, plug }: { night: boolean; onToggle: () => void; plug?: ReactNode }) {
  const round = useMemo(() => platePlate('round'), [])
  const square = useMemo(() => platePlate('square'), [])
  const white = { color: '#F7F6F2', roughness: 0.32, clearcoat: 0.4, clearcoatRoughness: 0.25 }
  return (
    <group>
      {/* saklar: plat berlubang persegi + tombol rocker di dalamnya */}
      <group position={[108.6, 28, 0.02]}>
        <mesh geometry={square} castShadow receiveShadow>
          <meshPhysicalMaterial {...white} />
        </mesh>
        {/* dasar dalam lubang (bayangan sela) */}
        <mesh position={[0, 0, 0.05]}>
          <planeGeometry args={[4.9, 4.9]} />
          <meshStandardMaterial color="#9C9A94" roughness={0.8} />
        </mesh>
        <group
          onClick={(e) => {
            if (EDIT) return
            e.stopPropagation()
            onToggle()
          }}
          onPointerOver={() => (document.body.style.cursor = 'pointer')}
          onPointerOut={() => (document.body.style.cursor = '')}
        >
          <RoundedBox args={[4.6, 4.6, 0.6]} radius={0.12} smoothness={3} position={[0, 0, 0.42]} rotation={[night ? -0.07 : 0.07, 0, 0]} castShadow>
            <meshPhysicalMaterial {...white} color="#FBFAF7" />
          </RoundedBox>
          {/* garis tengah tipis & titik indikator */}
          <mesh position={[0, 0, 0.74]} rotation={[night ? -0.07 : 0.07, 0, 0]}>
            <planeGeometry args={[4.2, 0.03]} />
            <meshBasicMaterial color="#D9D6CF" />
          </mesh>
          <mesh position={[0, -1.6, 0.74 + (night ? 0.11 : -0.11)]}>
            <circleGeometry args={[0.09, 16]} />
            <meshBasicMaterial color={night ? '#FFB35C' : '#BEBAB2'} toneMapped={false} />
          </mesh>
        </group>
      </group>
      {/* stop kontak: plat berlubang bulat, ceruk dalam, dua lubang colokan, klip ground */}
      <group position={[100, 28, 0.02]}>
        {plug}
        <mesh geometry={round} castShadow receiveShadow>
          <meshPhysicalMaterial {...white} />
        </mesh>
        <mesh position={[0, 0, 0.3]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[2.35, 2.35, 0.5, 48, 1, true]} />
          <meshStandardMaterial color="#D8D5CE" roughness={0.6} side={THREE.BackSide} />
        </mesh>
        {/* dasar cekungan: lebih gelap di tengah supaya lubang terlihat dalam */}
        <mesh position={[0, 0, 0.06]}>
          <circleGeometry args={[2.36, 48]} />
          <meshStandardMaterial color="#CFCBC3" roughness={0.6} />
        </mesh>
        <mesh position={[0, 0, 0.062]}>
          <circleGeometry args={[1.7, 40]} />
          <meshBasicMaterial color="#000" transparent opacity={0.16} depthWrite={false} />
        </mesh>
        {[-0.95, 0.95].map((x) => (
          <group key={x} position={[x, 0, 0.07]}>
            <mesh>
              <circleGeometry args={[0.36, 24]} />
              <meshBasicMaterial color="#1B1B1D" />
            </mesh>
            <mesh position={[0, 0, 0.002]}>
              <ringGeometry args={[0.36, 0.46, 24]} />
              <meshStandardMaterial color="#D2CFC8" roughness={0.6} />
            </mesh>
          </group>
        ))}
        {[1.9, -1.9].map((y) => (
          <mesh key={y} position={[0, y, 0.2]}>
            <boxGeometry args={[0.9, 0.3, 0.25]} />
            <meshStandardMaterial color="#C9CDD2" metalness={1} roughness={0.2} />
          </mesh>
        ))}
      </group>
    </group>
  )
}

function Bookshelf({ night }: { night: boolean }) {
  const S = OBJ.shelf
  const books = useMemo(() => {
    let seed = 11
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
    const out: { x: number; w: number; h: number; d: number; c: string; lean: number; i: number }[] = []
    let x = S.x[0] + 1.5
    while (x < S.x[1] - 10) {
      const w = 1.6 + rnd() * 2.2
      const h = 15 + rnd() * 7
      const lean = out.length === 9 ? -0.22 : 0
      out.push({ x: x + w / 2, w, h, d: 9 + rnd() * 2, c: BOOK_COLORS[(rnd() * BOOK_COLORS.length) | 0], lean, i: out.length })
      x += w + (lean ? 2.6 : 0.15)
    }
    return out
  }, [S.x])
  // tekstur punggung buku resolusi tinggi, beda-beda tiap buku
  const spines = useMemo(() => books.map((b) => spineTexture(b.c, b.w, b.h, b.i)), [books])
  const pages = useMemo(() => pageTexture(), [])
  const lying = useMemo(() => ['#7A9E7E', '#EDE3CF', '#2E4A7D'].map((c, k) => spineTexture(c, 2, 9, 20 + k, true)), [])
  const mid = (S.x[0] + S.x[1]) / 2
  const top = S.y + S.t
  const wash = useMemo(() => {
    // gradasi cahaya: terang di tepi rak, memudar menjauh; ujung kiri-kanan juga memudar halus
    const mk = (fromTop: boolean) =>
      alphaTexture(256, 256, [255, 190, 115], (x, y) => {
        // gradasi lonjong dari tepi rak: memudar ke bawah/atas dan ke kiri-kanan, tanpa tepi keras
        const dx = (x - 128) / 128
        const dy = (fromTop ? y : 256 - y) / 256
        return stops(Math.hypot(dx, dy), [[0, 0.8], [0.2, 0.5], [0.5, 0.18], [0.8, 0.04], [1, 0]])
      })
    return { down: mk(true), up: mk(false) }
  }, [])
  return (
    <group>
      {/* papan rak */}
      <RoundedBox args={[S.x[1] - S.x[0], S.t, S.d]} radius={0.3} smoothness={3} position={[mid, S.y + S.t / 2, S.d / 2]} castShadow receiveShadow>
        <meshStandardMaterial color="#C89A66" roughness={0.6} />
      </RoundedBox>
      {/* siku besi */}
      {[S.x[0] + 4, S.x[1] - 4].map((x) => (
        <group key={x} position={[x, S.y, 0]}>
          <mesh position={[0, -3, 0.25]}>
            <boxGeometry args={[0.5, 6, 0.5]} />
            <meshStandardMaterial color="#1E1F22" metalness={0.6} roughness={0.4} />
          </mesh>
          <mesh position={[0, -0.25, 4.5]}>
            <boxGeometry args={[0.5, 0.5, 9]} />
            <meshStandardMaterial color="#1E1F22" metalness={0.6} roughness={0.4} />
          </mesh>
        </group>
      ))}
      {/* buku */}
      {books.map((b, i) => (
        <mesh key={i} position={[b.x, top + b.h / 2 - Math.abs(b.lean) * 0.8, S.d / 2 - 0.5]} rotation={[0, 0, b.lean]} castShadow receiveShadow>
          <boxGeometry args={[b.w, b.h, b.d]} />
          <meshStandardMaterial attach="material-0" color={b.c} roughness={0.65} />
          <meshStandardMaterial attach="material-1" color={b.c} roughness={0.65} />
          <meshStandardMaterial attach="material-2" map={pages} roughness={0.95} />
          <meshStandardMaterial attach="material-3" map={pages} roughness={0.95} />
          <meshStandardMaterial attach="material-4" map={spines[i]} roughness={0.55} metalness={0.05} />
          <meshStandardMaterial attach="material-5" color={b.c} roughness={0.65} />
        </mesh>
      ))}
      {/* tumpukan buku rebahan + pot kecil di ujung kanan */}
      {[0, 1, 2].map((k) => (
        <mesh key={k} position={[S.x[1] - 5.5, top + 1 + k * 2, S.d / 2 - 0.5]} rotation={[0, k * 0.12 - 0.1, 0]} castShadow>
          <boxGeometry args={[9, 2, 8]} />
          <meshStandardMaterial attach="material-0" map={pages} roughness={0.95} />
          <meshStandardMaterial attach="material-1" map={pages} roughness={0.95} />
          <meshStandardMaterial attach="material-2" color={['#7A9E7E', '#EDE3CF', '#2E4A7D'][k]} roughness={0.7} />
          <meshStandardMaterial attach="material-3" color={['#7A9E7E', '#EDE3CF', '#2E4A7D'][k]} roughness={0.7} />
          <meshStandardMaterial attach="material-4" map={lying[k]} roughness={0.55} />
          <meshStandardMaterial attach="material-5" map={pages} roughness={0.95} />
        </mesh>
      ))}
      <mesh position={[S.x[1] - 5.5, top + 6 + 2.2, S.d / 2 - 0.5]} castShadow>
        <cylinderGeometry args={[2.2, 1.8, 4.4, 24]} />
        <meshStandardMaterial color="#F1EEE8" roughness={0.6} />
      </mesh>
      {[0, 1, 2, 3, 4].map((k) => (
        <mesh key={k} position={[S.x[1] - 5.5 + Math.cos(k * 1.3) * 1.2, top + 11.5 + (k % 2), S.d / 2 - 0.5 + Math.sin(k * 1.3) * 1.2]} rotation={[Math.sin(k) * 0.5, k, Math.cos(k) * 0.5]} castShadow>
          <sphereGeometry args={[1.5, 10, 8]} />
          <meshStandardMaterial color="#5E8C55" roughness={0.7} />
        </mesh>
      ))}
      {/* lampu LED memanjang di bawah rak, menempel di belakang dekat dinding (seperti rak dengan lampu tersembunyi) */}
      <group position={[mid, S.y - 0.45, 2.2]}>
        <RoundedBox args={[S.x[1] - S.x[0] - 3, 0.9, 1.6]} radius={0.35} smoothness={3}>
          <meshStandardMaterial color="#E9E8E4" roughness={0.4} />
        </RoundedBox>
        <mesh position={[0, -0.46, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <planeGeometry args={[S.x[1] - S.x[0] - 3.6, 1.1]} />
          <meshStandardMaterial color="#FFF3D6" emissive="#FFD08A" emissiveIntensity={night ? 6 : 0.15} toneMapped={false} />
        </mesh>
      </group>
      {/* sapuan cahaya hangat di dinding: kuat di bawah rak, tipis di atasnya */}
      <mesh position={[mid, S.y - 13, 0.05]} renderOrder={1}>
        <planeGeometry args={[S.x[1] - S.x[0] + 22, 28]} />
        <meshBasicMaterial map={wash.down} transparent opacity={night ? 0.95 : 0} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </mesh>
      <mesh position={[mid, S.y + S.t + 9, 0.05]} renderOrder={1}>
        <planeGeometry args={[S.x[1] - S.x[0] + 14, 20]} />
        <meshBasicMaterial map={wash.up} transparent opacity={night ? 0.45 : 0} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </mesh>
    </group>
  )
}

/**
 * Wallpaper bata busa 3D putih: tekstur warna + peta timbul (bump) dari kanvas.
 * Satu ubin = 3 bata × 8 baris (60 × 65,6 cm), baris selang-seling bergeser setengah bata.
 */
function useBrickWall() {
  return useMemo(() => {
    const W = 1024
    const H = Math.round((W * (BRICK.h * BRICK.rows)) / (BRICK.w * BRICK.cols))
    const sx = W / (BRICK.w * BRICK.cols)
    const gap = 0.75 * sx
    let seed = 7
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
    const bricks: { x: number; y: number; w: number; h: number; tone: number }[] = []
    for (let r = 0; r < BRICK.rows; r++) {
      const off = r % 2 ? (BRICK.w / 2) * sx : 0
      for (let c = -1; c <= BRICK.cols; c++) {
        bricks.push({ x: c * BRICK.w * sx + off, y: r * BRICK.h * sx, w: BRICK.w * sx, h: BRICK.h * sx, tone: rnd() })
      }
    }
    // retakan & lekukan halus di permukaan bata (seperti busa cetak)
    const wrinkles = bricks.map(() =>
      Array.from({ length: 4 }, () => ({ x: rnd(), y: rnd(), len: 0.25 + rnd() * 0.45, bend: (rnd() - 0.5) * 0.5, tilt: (rnd() - 0.5) * 0.6 })),
    )
    const drawBrick = (g: CanvasRenderingContext2D, b: (typeof bricks)[number], fill: (b: (typeof bricks)[number]) => string) => {
      const x = b.x + gap / 2
      const y = b.y + gap / 2
      const w = b.w - gap
      const h = b.h - gap
      const r = gap * 0.9
      g.beginPath()
      g.roundRect(x, y, w, h, r)
      g.fillStyle = fill(b)
      g.fill()
    }
    const color = canvasTexture(W, H, (g) => {
      g.fillStyle = '#DEDDD8'
      g.fillRect(0, 0, W, H)
      bricks.forEach((b) => drawBrick(g, b, (b) => `hsl(40, 12%, ${94 + b.tone * 3}%)`))
      // bayangan lembut di sisi bawah tiap bata
      g.globalAlpha = 0.18
      bricks.forEach((b) => {
        g.fillStyle = '#B9B7B0'
        g.fillRect(b.x + gap, b.y + b.h - gap * 1.2, b.w - gap * 2, gap * 0.7)
      })
      g.globalAlpha = 1
    })
    const bump = canvasTexture(W, H, (g) => {
      g.fillStyle = '#000'
      g.fillRect(0, 0, W, H)
      bricks.forEach((b, i) => {
        const x = b.x + gap / 2
        const y = b.y + gap / 2
        const w = b.w - gap
        const h = b.h - gap
        // tepi bata membulat (dari gelap di nat ke terang di permukaan)
        for (let k = 0; k < 6; k++) {
          const inset = k * gap * 0.35
          g.beginPath()
          g.roundRect(x + inset, y + inset, w - inset * 2, h - inset * 2, Math.max(1, gap * 0.9 - inset * 0.3))
          g.fillStyle = `rgb(${120 + k * 22},${120 + k * 22},${120 + k * 22})`
          g.fill()
        }
        // lekukan
        g.strokeStyle = 'rgba(0,0,0,0.35)'
        g.lineWidth = 2.2
        g.lineCap = 'round'
        for (const wr of wrinkles[i]) {
          const cx = x + w * (0.12 + wr.x * 0.76)
          const cy = y + h * (0.2 + wr.y * 0.6)
          const L = w * wr.len * 0.5
          g.beginPath()
          g.moveTo(cx - L, cy - L * wr.tilt * 0.3)
          g.quadraticCurveTo(cx, cy + h * wr.bend, cx + L, cy + L * wr.tilt * 0.3)
          g.stroke()
        }
      })
    })
    color.tex.colorSpace = THREE.SRGBColorSpace
    bump.tex.colorSpace = THREE.NoColorSpace
    for (const t of [color.tex, bump.tex]) {
      t.wrapS = t.wrapT = THREE.RepeatWrapping
      t.repeat.set(600 / (BRICK.w * BRICK.cols), 300 / (BRICK.h * BRICK.rows))
      t.anisotropy = 8
    }
    return { map: color.tex, bump: bump.tex }
  }, [])
}

/** Ruangan: tembok bata putih, lantai, meja dengan taplak, rak buku & lampu LED. */
export function Room({ night }: { night: boolean }) {
  const wall = useBrickWall()
  return (
    <>
      {/* dinding wallpaper bata busa 3D putih */}
      <mesh position={[DESK.w / 2, 60, -0.5]} receiveShadow>
        <planeGeometry args={[600, 300]} />
        {/* malam: dinding diredupkan lebih gelap & timbulnya diperhalus supaya bata tidak tampak putih */}
        <meshStandardMaterial map={wall.map} bumpMap={wall.bump} bumpScale={night ? 0.9 : 1.4} color={night ? '#5672A2' : '#FFFFFF'} roughness={0.92} envMapIntensity={night ? 0.6 : 1} />
      </mesh>
      <mesh position={[DESK.w / 2, -75, 100]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[800, 400]} />
        <meshStandardMaterial color={night ? '#1A1714' : '#7A5E46'} roughness={0.8} />
      </mesh>
      {/* meja (tertutup taplak) */}
      <RoundedBox args={[DESK.w, DESK.thick, DESK.d]} radius={0.6} smoothness={4} position={[DESK.w / 2, -DESK.thick / 2 - 0.05, DESK.d / 2]} receiveShadow>
        <meshStandardMaterial color="#C9995F" roughness={0.8} />
      </RoundedBox>
      <Tablecloth />
      <Movable k="shelf">
        <Bookshelf night={night} />
      </Movable>
    </>
  )
}
