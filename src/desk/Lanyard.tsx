import { useMemo, useRef, useState } from 'react'
import { Html } from '@react-three/drei'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import * as THREE from 'three'
import { OBJ } from './scene'
import { canvasTexture, cover, img, roundRect } from './textures'
import { profile } from '../data/profile'
import { sfx } from './sound'

const BLUE = '#3446D4'
const ORANGE = '#F39A2B'
const STRAP = '#1E2945'
/** gesper: tinggi ujung atasnya diukur dari atas kartu (cm) */
const BUCKLE_TOP = 5.2
/** seluruh kartu + gesper diperkecil supaya seimbang dengan papan kawat */
const CARD_SCALE = 0.72
const BOARD_RIGHT = OBJ.board.x[1]

/** Bentuk lonjong (pil) diekstrusi, menghadap +z. */
function pill(w: number, h: number, t: number, r = Math.min(w, h) / 2) {
  const s = new THREE.Shape()
  const x = -w / 2
  const y = -h / 2
  s.moveTo(x + r, y)
  s.lineTo(x + w - r, y)
  s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0, false)
  s.lineTo(x + w, y + h - r)
  s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2, false)
  s.lineTo(x + r, y + h)
  s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI, false)
  s.lineTo(x, y + r)
  s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5, false)
  const g = new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.06, bevelSegments: 4, curveSegments: 24 })
  g.translate(0, 0, -t / 2)
  return g
}

/** Serat kayu oak terang untuk gantungan dinding. */
function woodTexture() {
  return canvasTexture(512, 160, (g, w, h) => {
    g.fillStyle = '#5E3B24'
    g.fillRect(0, 0, w, h)
    for (let i = 0; i < 70; i++) {
      const y = Math.random() * h
      g.strokeStyle = `rgba(${Math.random() > 0.5 ? '45,25,12' : '150,105,70'},${0.15 + Math.random() * 0.25})`
      g.lineWidth = 0.6 + Math.random() * 2
      g.beginPath()
      g.moveTo(0, y)
      for (let x = 0; x <= w; x += 32) g.lineTo(x, y + Math.sin(x * 0.02 + i) * 3 + (Math.random() - 0.5) * 1.5)
      g.stroke()
    }
  }).tex
}

/**
 * Tali lanyard: anyaman navy polos yang rapi, tulisan kecil "ELA STUDIO" berulang
 * warna putih pudar, dan jahitan tipis di kedua tepinya. Simpel & elegan.
 */
function strapTexture(_flip: boolean, short = false) {
  const W = 64
  const H = short ? 160 : 1024
  return canvasTexture(W, H, (g) => {
    g.fillStyle = '#1E2945'
    g.fillRect(0, 0, W, H)
    // anyaman halus
    g.fillStyle = 'rgba(0,0,0,0.14)'
    for (let y = 0; y < H; y += 3) g.fillRect(0, y, W, 1)
    g.fillStyle = 'rgba(255,255,255,0.05)'
    for (let x = 4; x < W; x += 6) g.fillRect(x, 0, 1, H)
    // jahitan tipis di tepi
    g.strokeStyle = 'rgba(230,226,214,0.45)'
    g.lineWidth = 1.5
    g.setLineDash([6, 5])
    for (const x of [5, W - 5]) {
      g.beginPath()
      g.moveTo(x, 0)
      g.lineTo(x, H)
      g.stroke()
    }
  }).tex
}
const G = 980 // gravitasi, cm/s²

/**
 * ID card di lanyard, tergantung di paku dinding.
 * Kartunya bisa ditarik (digeser & dipanjangkan sedikit) lalu dilepas:
 * dia berayun balik seperti bandul sungguhan.
 */
export function Lanyard({ reduced }: { reduced: boolean }) {
  const { hook, len, card } = OBJ.lanyard
  const H = useMemo(() => new THREE.Vector3(...hook), [hook])
  const st = useRef({ a: 0, w: 0, b: 0, bw: 0, l: len as number, lv: 0, dragging: false })
  const cardRef = useRef<THREE.Group>(null)
  const strapL = useRef<THREE.Mesh>(null)
  const strapR = useRef<THREE.Mesh>(null)
  const [hover, setHover] = useState(false)
  const plane = useMemo(() => new THREE.Plane(new THREE.Vector3(0, 0, 1), -(hook[2] + 2)), [hook])
  const hit = useMemo(() => new THREE.Vector3(), [])

  const tex = useMemo(() => {
    const t = canvasTexture(640, 1020, (g, w, h) => {
      // kartu putih keunguan lembut, gaya modern bersih
      const bg = g.createLinearGradient(0, 0, 0, h)
      bg.addColorStop(0, '#F7F7FC')
      bg.addColorStop(1, '#ECEDF8')
      g.fillStyle = bg
      g.fillRect(0, 0, w, h)
      // huruf dekoratif besar "ela" terpotong di bawah kiri
      g.save()
      g.font = '900 360px Manrope, sans-serif'
      g.fillStyle = BLUE
      g.globalAlpha = 0.95
      g.fillText('e', -30, h + 70)
      g.globalAlpha = 0.18
      g.fillText('la', 150, h + 70)
      g.restore()
      // foto (dipotong rapi, bawah menyatu dengan dasar kartu)
      const ph = img('/images/web/ela.jpg', () => t.redraw())
      g.save()
      roundRect(g, 300, 330, 300, 640, 28)
      g.clip()
      if (ph) cover(g, ph, 300, 330, 300, 640, 0.25)
      else {
        g.fillStyle = '#CFD6F5'
        g.fillRect(300, 330, 300, 640)
      }
      g.restore()
      // lubang slot di atas
      roundRect(g, w / 2 - 70, 34, 140, 26, 13)
      g.fillStyle = 'rgba(30,40,90,.12)'
      g.fill()
      // judul
      g.fillStyle = BLUE
      g.font = '900 120px Manrope, sans-serif'
      g.fillText('ELA', 46, 196)
      g.font = 'italic 300 44px Manrope, sans-serif'
      g.fillStyle = '#7C8AE6'
      g.fillText('DESIGN STUDIO', 50, 250)
      // nama & peran
      g.fillStyle = '#1B2350'
      g.font = '800 26px Manrope, sans-serif'
      g.fillText(profile.name.toUpperCase().replace('KHUSNIARTI', 'K.'), 46, 410)
      g.font = '500 21px Manrope, sans-serif'
      g.fillStyle = '#5A6390'
      g.fillText('Web Developer', 46, 444)
      g.fillText('& Graphic Designer', 46, 472)
      g.fillStyle = ORANGE
      g.fillRect(46, 496, 54, 6)
      // nomor & tahun
      g.fillStyle = '#5A6390'
      g.font = '600 18px Manrope, sans-serif'
      g.fillText('ID 2303-0172', 46, 560)
      g.fillText('VALID 2026', 46, 588)
    })
    return t.tex
  }, [])
  // dua helai pakai motif yang sama & sejajar supaya rapi
  const strapTex = useMemo(() => { const t = strapTexture(false); return [t, t] }, [])
  const basis = useMemo(() => new THREE.Matrix4(), [])
  const tab = useMemo(() => strapTexture(false, true), [])
  const wood = useMemo(() => woodTexture(), [])
  useFrame((_, dtRaw) => {
    const s = st.current
    const dt = Math.min(dtRaw, 1 / 30)
    if (!s.dragging) {
      // bandul teredam: sudut ke samping (a), ayunan ke depan (b), dan tali yang memantul (l)
      const damp = reduced ? 20 : 1.6
      s.w += (-(G / s.l) * Math.sin(s.a) - damp * s.w) * dt
      s.a += s.w * dt
      s.bw += (-(G / s.l) * Math.sin(s.b) - damp * 1.5 * s.bw) * dt
      s.b += s.bw * dt
      // tembok di belakang: kartu tidak boleh tembus, memantul pelan
      if (s.b < 0) {
        s.b = 0
        s.bw = -s.bw * 0.3
      }
      s.lv += (-140 * (s.l - len) - 9 * s.lv) * dt
      s.l += s.lv * dt
    }
    // posisi atas kartu
    const top = new THREE.Vector3(Math.sin(s.a) * s.l, -Math.cos(s.a) * Math.cos(s.b) * s.l, Math.sin(s.b) * s.l * 0.6).add(H)
    // jangan tembus tembok; kalau berayun ke atas papan kawat, kartu didorong ke depan papan
    const overBoard = THREE.MathUtils.clamp((BOARD_RIGHT + 3.5 - top.x) / 3.5, 0, 1)
    top.z = Math.max(top.z, H.z + overBoard * 2.4)
    if (cardRef.current) {
      cardRef.current.position.copy(top)
      cardRef.current.rotation.set(-s.b * 0.6, 0, s.a)
    }
    // dua helai tali: dari gantungan turun ke gesper hitam di atas kartu
    const cg = cardRef.current
    if (cg) {
      cg.updateMatrixWorld()
      ;[strapL, strapR].forEach((ref, i) => {
        if (!ref.current) return
        const k = i ? 1 : -1
        // di kait: berdampingan rapat; di gesper: menyatu (helai depan menutup helai belakang)
        const start = H.clone().add(new THREE.Vector3(k * 0.2, 0.15, i ? 0.3 : 0.25))
        const end = cg.localToWorld(new THREE.Vector3(k * 0.04, BUCKLE_TOP, i ? 0.04 : -0.01))
        const v = start.clone().sub(end)
        ref.current.position.copy(start).add(end).multiplyScalar(0.5)
        // sumbu y lokal = ke atas sepanjang tali, z lokal = menghadap depan (tekstur tidak terbalik)
        const y = v.clone().normalize()
        const x = new THREE.Vector3(0, 0, 1).cross(y).normalize()
        const z = y.clone().cross(x).normalize()
        ref.current.quaternion.setFromRotationMatrix(basis.makeBasis(x, y, z))
        ref.current.scale.set(1, v.length(), 1)
      })
    }
  })


  const onDown = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation()
    ;(e.target as Element).setPointerCapture?.(e.pointerId)
    st.current.dragging = true
    sfx.cardTick()
  }
  const onMove = (e: ThreeEvent<PointerEvent>) => {
    const s = st.current
    if (!s.dragging) return
    e.stopPropagation()
    if (!e.ray.intersectPlane(plane, hit)) return
    const d = hit.clone().sub(H)
    const l = Math.min(len + 8, Math.max(len - 2, Math.hypot(d.x, d.y) - (card.h * CARD_SCALE) / 2))
    s.a = THREE.MathUtils.clamp(Math.atan2(d.x, -d.y), -0.75, 1.1)
    s.l = l
    s.b = 0.25
    s.w = 0
    s.lv = 0
  }
  const onUp = (e: ThreeEvent<PointerEvent>) => {
    ;(e.target as Element).releasePointerCapture?.(e.pointerId)
    if (st.current.dragging) sfx.clip()
    st.current.dragging = false
    setHover(false)
    document.body.style.cursor = ''
  }

  return (
    <group>
      {/* gantungan dinding (diperkecil): papan kayu lonjong + satu kait */}
      <group position={[H.x, H.y, 0]} scale={0.7}>
      <group position={[-H.x, -H.y, 0]}>
      <group position={[H.x, H.y + 1.45, 0]}>
        <mesh position={[0, 0, 0.14]} geometry={pill(4.4, 2.4, 0.28)} castShadow>
          <meshStandardMaterial color="#2B2C30" roughness={0.45} />
        </mesh>
        <mesh position={[0, 0, 0.42]} geometry={pill(3.9, 2.0, 0.32)} castShadow>
          <meshStandardMaterial map={wood} roughness={0.55} />
        </mesh>
      </group>
      {[0].map((dx) => (
        <group key={dx} position={[H.x + dx, H.y, 0]}>
          <mesh position={[0, 0.55, 0.38]} castShadow>
            <boxGeometry args={[1.9, 1.1, 0.5]} />
            <meshStandardMaterial color="#2B2C30" roughness={0.4} />
          </mesh>
          <mesh position={[0, 0.15, 0.85]} scale={[1, 1, 4.2]} rotation={[0, Math.PI / 2, 0]} castShadow>
            <torusGeometry args={[0.42, 0.2, 12, 24, Math.PI]} />
            <meshStandardMaterial color="#2B2C30" roughness={0.4} />
          </mesh>
          <mesh position={[0, 0.15, 1.27]} scale={[4.2, 1, 1]} castShadow>
            <sphereGeometry args={[0.2, 16, 12]} />
            <meshStandardMaterial color="#2B2C30" roughness={0.4} />
          </mesh>
        </group>
      ))}
      </group>
      </group>
      {[strapL, strapR].map((ref, i) => (
        <mesh key={i} ref={ref} castShadow>
          <boxGeometry args={[0.55, 1, 0.035]} />
          <meshStandardMaterial attach="material-0" color={STRAP} roughness={0.7} />
          <meshStandardMaterial attach="material-1" color={STRAP} roughness={0.7} />
          <meshStandardMaterial attach="material-2" color={STRAP} roughness={0.7} />
          <meshStandardMaterial attach="material-3" color={STRAP} roughness={0.7} />
          <meshStandardMaterial attach="material-4" map={strapTex[i]} roughness={0.75} />
          <meshStandardMaterial attach="material-5" color={STRAP} roughness={0.7} />
        </mesh>
      ))}
      <group ref={cardRef} scale={CARD_SCALE}>
        {/* gesper plastik hitam (breakaway) */}
        <mesh position={[0, BUCKLE_TOP - 1.25, 0.05]} geometry={pill(1.25, 2.3, 0.4, 0.32)} castShadow>
          <meshPhysicalMaterial color="#141518" roughness={0.35} clearcoat={0.4} />
        </mesh>
        <mesh position={[0, BUCKLE_TOP - 1.15, 0.32]}>
          <boxGeometry args={[1.0, 0.05, 0.02]} />
          <meshStandardMaterial color="#000" />
        </mesh>
        {/* tali pendek + paku keling ke pengait */}
        <mesh position={[0, 1.35, 0.02]} castShadow>
          <boxGeometry args={[0.8, 2.3, 0.04]} />
          <meshStandardMaterial attach="material-4" map={tab} roughness={0.42} />
          <meshStandardMaterial attach="material-0" color={STRAP} roughness={0.7} />
          <meshStandardMaterial attach="material-1" color={STRAP} roughness={0.7} />
          <meshStandardMaterial attach="material-2" color={STRAP} roughness={0.7} />
          <meshStandardMaterial attach="material-3" color={STRAP} roughness={0.7} />
          <meshStandardMaterial attach="material-5" color={STRAP} roughness={0.7} />
        </mesh>
        {[2.05, 0.95].map((y) => (
          <mesh key={y} position={[0, y, 0.08]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.15, 0.15, 0.07, 20]} />
            <meshStandardMaterial color="#C9CDD2" metalness={1} roughness={0.18} />
          </mesh>
        ))}
        {/* pengait lobster + putaran */}
        <mesh position={[0, 0.5, 0.02]}>
          <torusGeometry args={[0.28, 0.07, 10, 24]} />
          <meshStandardMaterial color="#C9CDD2" metalness={1} roughness={0.18} />
        </mesh>
        <mesh position={[0, 0.05, 0.02]}>
          <capsuleGeometry args={[0.16, 0.5, 6, 12]} />
          <meshStandardMaterial color="#C9CDD2" metalness={1} roughness={0.18} />
        </mesh>
        <mesh position={[0.05, -0.3, 0.02]} rotation={[0, 0, Math.PI * 0.1]}>
          <torusGeometry args={[0.32, 0.075, 10, 24, Math.PI * 1.7]} />
          <meshStandardMaterial color="#C9CDD2" metalness={1} roughness={0.18} />
        </mesh>
        {/* sarung plastik bening */}
        <mesh
          position={[0, -card.h / 2 - 0.3, 0]}
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
          onPointerOver={(e) => {
            e.stopPropagation()
            setHover(true)
            document.body.style.cursor = 'grab'
          }}
          onPointerOut={() => {
            setHover(false)
            if (!st.current.dragging) document.body.style.cursor = ''
          }}
        >
          <boxGeometry args={[card.w + 0.7, card.h + 1.1, 0.24]} />
          <meshPhysicalMaterial color="#F4F8FB" transparent opacity={0.14} roughness={0.04} clearcoat={1} clearcoatRoughness={0.02} depthWrite={false} envMapIntensity={1.6} />
        </mesh>
        {/* lubang gantungan di sarung */}
        <mesh position={[0, -0.55, 0.13]}>
          <planeGeometry args={[1.5, 0.3]} />
          <meshBasicMaterial color="#9AA3B5" transparent opacity={0.5} />
        </mesh>
        <mesh position={[0, -card.h / 2 - 0.45, 0]} castShadow>
          <boxGeometry args={[card.w, card.h, 0.05]} />
          <meshStandardMaterial attach="material-0" color="#E9E7E1" />
          <meshStandardMaterial attach="material-1" color="#E9E7E1" />
          <meshStandardMaterial attach="material-2" color="#E9E7E1" />
          <meshStandardMaterial attach="material-3" color="#E9E7E1" />
          <meshStandardMaterial attach="material-4" map={tex} roughness={0.45} />
          <meshStandardMaterial attach="material-5" color="#1B2A4A" roughness={0.5} />
        </mesh>
        {hover && (
          <Html position={[0, 1.5, 0]} center zIndexRange={[20, 0]} style={{ pointerEvents: 'none' }}>
            <span className="desk-tip">ID card · pull & let go</span>
          </Html>
        )}
      </group>
    </group>
  )
}
