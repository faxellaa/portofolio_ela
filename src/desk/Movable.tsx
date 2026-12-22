import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { BRICK, DESK } from './scene'
import { EDIT, ON_WALL, ZERO, layout, selection, useLayout, useSelected, type MovKey } from './layout'

/* ------------------------------------------------------------ mode edit: geser benda sendiri */
type Drag = {
  k: MovKey
  mode: 'move' | 'rotate'
  plane: THREE.Plane
  start: THREE.Vector3
  /** titik tengah benda (dunia), untuk memutar */
  center: THREE.Vector3
  from: { x: number; y: number; z: number; r: number }
}
const drag: { cur: Drag | null } = { cur: null }

/* ------------------------------------------------------------ garis bantu (smart guides) */
/** titik tengah asli tiap benda (sebelum digeser), diisi oleh <Movable> */
const centers = new Map<MovKey, THREE.Vector3>()
type Guides = { x?: number; z?: number; y?: number; wall: boolean }
let guides: Guides | null = null
const guideListeners = new Set<() => void>()
const setGuides = (g: Guides | null) => {
  if (JSON.stringify(g) === JSON.stringify(guides)) return
  guides = g
  guideListeners.forEach((f) => f())
}
/** jarak tarik ke garis bantu (cm) */
const SNAP = 0.8

/** Cari garis bantu terdekat & tempelkan posisi ke situ (tengah meja / tengah benda lain). */
function snapMove(k: MovKey, x: number, y: number, z: number, free: boolean) {
  const c = centers.get(k)
  if (!c || free) return { x, y, z, g: null as Guides | null }
  const wall = ON_WALL.includes(k)
  const lay = layout.all()
  const xs: number[] = [DESK.w / 2]
  const ys: number[] = []
  const zs: number[] = wall ? [] : [DESK.d / 2]
  centers.forEach((oc, ok) => {
    if (ok === k || ON_WALL.includes(ok) !== wall) return
    const o = lay[ok] ?? ZERO
    xs.push(oc.x + o.x)
    if (wall) ys.push(oc.y + o.y)
    else zs.push(oc.z + o.z)
  })
  const near = (v: number, list: number[]) => {
    let best: number | undefined
    for (const t of list) if (Math.abs(t - v) < SNAP && (best === undefined || Math.abs(t - v) < Math.abs(best - v))) best = t
    return best
  }
  // saklar & stop kontak: menempel pas di tengah bata wallpaper (baris & kolomnya)
  if (k === 'plates') {
    const cy = c.y + y
    const n = Math.round((cy - BRICK.y0) / BRICK.h - 0.5)
    const rowY = BRICK.y0 + (n + 0.5) * BRICK.h
    // baris dihitung dari atas ubin; baris ganjil bergeser setengah bata
    const r = BRICK.rows - 1 - (((n % BRICK.rows) + BRICK.rows) % BRICK.rows)
    const off = r % 2 ? 0 : BRICK.w / 2
    const j = Math.round((c.x + x - BRICK.x0 - off - BRICK.w / 2) / BRICK.w)
    const colX = BRICK.x0 + off + BRICK.w / 2 + j * BRICK.w
    if (Math.abs(rowY - cy) < SNAP * 2.5) {
      y = rowY - c.y
      ys.push(rowY)
    }
    if (Math.abs(colX - (c.x + x)) < SNAP * 2.5) {
      x = colX - c.x
      xs.push(colX)
    }
  }
  const g: Guides = { wall }
  const tx = near(c.x + x, xs)
  if (tx !== undefined) {
    x = tx - c.x
    g.x = tx
  }
  if (wall) {
    const ty = near(c.y + y, ys)
    if (ty !== undefined) {
      y = ty - c.y
      g.y = ty
    }
  } else {
    const tz = near(c.z + z, zs)
    if (tz !== undefined) {
      z = tz - c.z
      g.z = tz
    }
  }
  return { x, y, z, g: g.x !== undefined || g.y !== undefined || g.z !== undefined ? g : null }
}

/** Garis bantu merah muda yang muncul saat benda pas di tengah (meja atau benda lain). */
export function EditGuides() {
  const [g, setG] = useState<Guides | null>(null)
  useEffect(() => {
    const f = () => setG(guides)
    guideListeners.add(f)
    return () => {
      guideListeners.delete(f)
    }
  }, [])
  if (!g) return null
  const mat = <meshBasicMaterial color="#FF4FA3" depthTest={false} transparent opacity={0.95} toneMapped={false} />
  const T = 0.14
  return (
    <group renderOrder={10}>
      {g.wall ? (
        <>
          {g.x !== undefined && (
            <mesh position={[g.x, 40, 0.6]} renderOrder={10}>
              <planeGeometry args={[T, 80]} />
              {mat}
            </mesh>
          )}
          {g.y !== undefined && (
            <mesh position={[DESK.w / 2, g.y, 0.6]} renderOrder={10}>
              <planeGeometry args={[DESK.w + 40, T]} />
              {mat}
            </mesh>
          )}
        </>
      ) : (
        <>
          {g.x !== undefined && (
            <mesh position={[g.x, 0.2, DESK.d / 2]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={10}>
              <planeGeometry args={[T, DESK.d]} />
              {mat}
            </mesh>
          )}
          {g.z !== undefined && (
            <mesh position={[DESK.w / 2, 0.2, g.z]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={10}>
              <planeGeometry args={[DESK.w, T]} />
              {mat}
            </mesh>
          )}
        </>
      )}
    </group>
  )
}

/**
 * Bungkus satu benda: menerapkan geseran & putaran dari layout.json (putar di titik tengahnya sendiri).
 * Di mode edit (?edit) benda bisa dipilih lalu diseret.
 */
export function Movable({ k, children }: { k: MovKey; children: ReactNode }) {
  const lay = useLayout()
  const o = lay[k] ?? ZERO
  const sel = useSelected() === k
  const inner = useRef<THREE.Group>(null)
  const outer = useRef<THREE.Group>(null)
  const [piv, setPiv] = useState<{ c: THREE.Vector3; box: THREE.Box3 } | null>(null)
  useLayoutEffect(() => {
    // titik tengah benda (dalam koordinat meja asli) dihitung sekali dari ukurannya
    const g = inner.current
    if (!g) return
    g.updateWorldMatrix(true, true)
    const inv = g.matrixWorld.clone().invert()
    const box = new THREE.Box3()
    const tmp = new THREE.Box3()
    g.traverse((m) => {
      const mesh = m as THREE.Mesh
      if (!mesh.isMesh || !mesh.geometry) return
      // kotak pilihan hanya membungkus benda yang terlihat: abaikan bagian tersembunyi
      // (alat bikin matcha, uap, area klik tak terlihat) supaya kotaknya pas
      for (let o: THREE.Object3D | null = mesh; o && o !== g; o = o.parent) if (!o.visible) return
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
      if (mats.every((mt) => !mt || !mt.visible || (mt.transparent && mt.opacity < 0.05))) return
      if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox()
      tmp.copy(mesh.geometry.boundingBox!).applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, mesh.matrixWorld))
      box.union(tmp)
    })
    if (!box.isEmpty()) {
      const c = box.getCenter(new THREE.Vector3())
      centers.set(k, c)
      setPiv({ c, box })
    }
  }, [])
  const px = piv?.c.x ?? 0
  const pz = piv?.c.z ?? 0
  const helper = useMemo(() => (piv ? new THREE.Box3Helper(piv.box.clone().expandByScalar(0.4), new THREE.Color('#F6C76B')) : null), [piv])
  // cincin putar di meja di sekeliling benda (tidak untuk papan di dinding)
  const ringR = piv ? Math.hypot(piv.box.max.x - piv.box.min.x, piv.box.max.z - piv.box.min.z) / 2 + 1.6 : 0
  const canRotate = EDIT && sel && piv && !ON_WALL.includes(k)
  return (
    <group
      ref={outer}
      position={[px + o.x, o.y, pz + o.z]}
      rotation={[0, THREE.MathUtils.degToRad(o.r), 0]}
      userData={{ mov: k }}
    >
      <group ref={inner} position={[-px, 0, -pz]}>
        {children}
        {EDIT && sel && helper && <primitive object={helper} />}
      </group>
      {canRotate && (
        <group position={[0, (piv?.box.min.y ?? 0) + 0.15, 0]}>
          {/* garis cincin tipis + tombol bulat; area tangkap dibuat lebar supaya mudah diseret */}
          <mesh rotation={[-Math.PI / 2, 0, 0]} raycast={() => null}>
            <ringGeometry args={[ringR - 0.08, ringR + 0.08, 96]} />
            <meshBasicMaterial color="#F6C76B" transparent opacity={0.9} depthTest={false} toneMapped={false} />
          </mesh>
          <mesh rotation={[-Math.PI / 2, 0, 0]} userData={{ rot: k }} onPointerOver={() => (document.body.style.cursor = 'grab')} onPointerOut={() => (document.body.style.cursor = '')}>
            <ringGeometry args={[ringR - 1.1, ringR + 1.1, 64]} />
            <meshBasicMaterial transparent opacity={0} depthWrite={false} />
          </mesh>
          <mesh position={[ringR, 0, 0]} userData={{ rot: k }} renderOrder={2}>
            <sphereGeometry args={[0.55, 20, 14]} />
            <meshBasicMaterial color="#F6C76B" depthTest={false} toneMapped={false} />
          </mesh>
        </group>
      )}
    </group>
  )
}

/** Menangani seretan mouse di mode edit (di seluruh kanvas, bukan cuma di atas benda). */
export function EditController() {
  const { camera, gl, scene } = useThree()
  useEffect(() => {
    if (!EDIT) return
    const el = gl.domElement
    const ray = new THREE.Raycaster()
    const ndc = new THREE.Vector2()
    const hit = new THREE.Vector3()
    const move = (ev: PointerEvent) => {
      const d = drag.cur
      if (!d) return
      // tombol sudah tidak ditekan (lepasnya terlewat, mis. dilepas di luar jendela / di atas toolbar):
      // akhiri seretan, jangan biarkan benda ikut kursor ke mana-mana
      if (ev.buttons === 0) {
        endDrag()
        return
      }
      const r = el.getBoundingClientRect()
      ndc.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1)
      ray.setFromCamera(ndc, camera)
      if (!ray.ray.intersectPlane(d.plane, hit)) return
      if (d.mode === 'rotate') {
        // sudut dari titik tengah benda; Shift = kunci tiap 5°
        const a0 = Math.atan2(-(d.start.z - d.center.z), d.start.x - d.center.x)
        const a1 = Math.atan2(-(hit.z - d.center.z), hit.x - d.center.x)
        let r = d.from.r + THREE.MathUtils.radToDeg(a1 - a0)
        r = ((((r + 180) % 360) + 360) % 360) - 180
        if (ev.shiftKey) r = Math.round(r / 5) * 5
        layout.set(d.k, { ...d.from, r })
        return
      }
      const wall = ON_WALL.includes(d.k)
      // Alt = geser bebas tanpa menempel ke garis bantu
      const p = snapMove(
        d.k,
        d.from.x + hit.x - d.start.x,
        wall ? d.from.y + hit.y - d.start.y : d.from.y,
        wall ? d.from.z : d.from.z + hit.z - d.start.z,
        ev.altKey,
      )
      setGuides(p.g)
      layout.set(d.k, { x: p.x, y: p.y, z: p.z, r: d.from.r })
    }
    const cursor = (c: string) => (document.body.style.cursor = c)
    // Di mode edit, kanvas tidak meneruskan klik ke benda (matcha, buku, saklar, dll.):
    // semua klik dipakai untuk memilih/memindah. Benda yang kena dicari lewat raycast sendiri.
    const pick = (ev: PointerEvent | WheelEvent) => {
      const r = el.getBoundingClientRect()
      ndc.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1)
      ray.setFromCamera(ndc, camera)
      const hits = ray.intersectObjects(scene.children, true)
      for (const h of hits) {
        const m = h.object as THREE.Mesh
        if (!m.isMesh || !m.visible) continue
        let rot: MovKey | null = null
        for (let o: THREE.Object3D | null = m; o; o = o.parent) {
          if (o.userData.rot) rot = o.userData.rot
          if (o.userData.mov) return { k: o.userData.mov as MovKey, rot: rot !== null, root: o, point: h.point.clone() }
        }
        return null // benda pertama yang kena bukan barang (meja, dinding): tidak memilih apa-apa
      }
      return null
    }
    const down = (ev: PointerEvent) => {
      if (ev.target !== el) return
      ev.stopPropagation()
      const p = pick(ev)
      if (!p) {
        selection.set(null)
        return
      }
      const base = { k: p.k, start: p.point, from: { ...layout.get(p.k) } }
      if (p.rot) {
        const c = new THREE.Vector3()
        p.root.getWorldPosition(c)
        layout.checkpoint()
        drag.cur = { ...base, mode: 'rotate', plane: new THREE.Plane(new THREE.Vector3(0, 1, 0), -p.point.y), center: c }
        return
      }
      selection.set(p.k)
      layout.checkpoint()
      const wall = ON_WALL.includes(p.k)
      const plane = wall ? new THREE.Plane(new THREE.Vector3(0, 0, 1), -p.point.z) : new THREE.Plane(new THREE.Vector3(0, 1, 0), -p.point.y)
      drag.cur = { ...base, mode: 'move', plane, center: new THREE.Vector3() }
      cursor('grabbing')
    }
    const endDrag = () => {
      if (!drag.cur) return
      drag.cur = null
      setGuides(null)
      cursor('')
    }
    const up = (ev: PointerEvent) => {
      if (ev.target === el) ev.stopPropagation()
      endDrag()
    }
    const lost = () => endDrag()
    const key = (ev: KeyboardEvent) => {
      const d = drag.cur
      if (ev.key !== 'Escape' || !d) return
      // batal: kembalikan ke posisi semula
      layout.set(d.k, d.from)
      drag.cur = null
      setGuides(null)
      cursor('')
    }
    // scroll / geser dua jari di trackpad = putar benda yang dipilih (Shift = per 5°)
    let wheelT = 0
    const wheel = (ev: WheelEvent) => {
      const k = selection.get()
      if (!k || ON_WALL.includes(k)) return
      // hanya kalau kursor ada di atas benda yang dipilih, supaya scroll biasa tidak ikut memutar barang
      if (pick(ev)?.k !== k) return
      ev.preventDefault()
      const now = performance.now()
      if (now - wheelT > 450) layout.checkpoint()
      wheelT = now
      const o = layout.get(k)
      const dlt = Math.abs(ev.deltaY) > Math.abs(ev.deltaX) ? ev.deltaY : ev.deltaX
      let r = o.r + dlt * 0.12
      r = ((((r + 180) % 360) + 360) % 360) - 180
      if (ev.shiftKey) r = Math.round(r / 5) * 5
      layout.set(k, { ...o, r })
    }
    addEventListener('pointermove', move)
    addEventListener('pointerup', up, true)
    addEventListener('pointercancel', lost, true)
    addEventListener('blur', lost)
    document.addEventListener('visibilitychange', lost)
    addEventListener('pointerdown', down, true)
    addEventListener('keydown', key, true)
    el.addEventListener('wheel', wheel, { passive: false })
    return () => {
      removeEventListener('pointermove', move)
      removeEventListener('pointerup', up, true)
      removeEventListener('pointercancel', lost, true)
      removeEventListener('blur', lost)
      document.removeEventListener('visibilitychange', lost)
      removeEventListener('pointerdown', down, true)
      removeEventListener('keydown', key, true)
      el.removeEventListener('wheel', wheel)
    }
  }, [camera, gl, scene])
  return null
}

