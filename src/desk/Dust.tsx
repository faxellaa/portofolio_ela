// Partikel udara lembut: debu halus melayang pelan di ruangan, berkilau samar terkena cahaya.
// Semua gerakan dihitung di shader, jadi ratusan partikel tetap ringan.
import { useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'

const N = 240
// ruang tempat partikel melayang (cm): sedikit lebih lebar dari meja, dari atas meja sampai dekat rak
const BOX = { x: [-18, 158], y: [1, 72], z: [1.5, 78] } as const

const vert = /* glsl */ `
  uniform float uTime;
  uniform float uScale;
  attribute vec4 aSeed; // fase, kecepatan, ukuran, kedip
  varying float vAlpha;
  void main() {
    vec3 p = position;
    float t = uTime * aSeed.y;
    // melayang pelan ke segala arah + sedikit naik, lalu kembali (tanpa loncat)
    p.x += sin(t * 0.21 + aSeed.x) * 4.0 + sin(t * 0.07 + aSeed.x * 2.3) * 6.0;
    p.y += sin(t * 0.17 + aSeed.x * 1.7) * 3.0 + sin(t * 0.05 + aSeed.x) * 5.0;
    p.z += cos(t * 0.19 + aSeed.x * 0.6) * 3.5;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    float d = -mv.z;
    gl_PointSize = min(26.0, aSeed.z * uScale / max(d, 1.0));
    gl_Position = projectionMatrix * mv;
    // kedip halus seperti debu yang berputar terkena cahaya
    float tw = 0.55 + 0.45 * sin(uTime * (0.6 + aSeed.w) + aSeed.x * 5.0);
    // terlalu dekat kamera (saat zoom ke benda) → memudar, supaya tidak jadi bulatan besar
    vAlpha = tw * smoothstep(6.0, 22.0, d);
  }
`
const frag = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  varying float vAlpha;
  void main() {
    vec2 c = gl_PointCoord - 0.5;
    float r = length(c) * 2.0;
    float a = smoothstep(1.0, 0.0, r);
    a = a * a * 0.85 + smoothstep(0.45, 0.0, r) * 0.35;
    gl_FragColor = vec4(uColor, a * vAlpha * uOpacity);
  }
`

export function AirDust({ night, reduced }: { night: boolean; reduced: boolean }) {
  const { size, camera } = useThree()
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry()
    const pos = new Float32Array(N * 3)
    const seed = new Float32Array(N * 4)
    // acak tapi tetap sama tiap dibuka
    let s = 7
    const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647)
    for (let i = 0; i < N; i++) {
      pos[i * 3] = BOX.x[0] + rnd() * (BOX.x[1] - BOX.x[0])
      pos[i * 3 + 1] = BOX.y[0] + rnd() * (BOX.y[1] - BOX.y[0])
      pos[i * 3 + 2] = BOX.z[0] + rnd() * (BOX.z[1] - BOX.z[0])
      seed[i * 4] = rnd() * 100
      seed[i * 4 + 1] = 0.5 + rnd() * 0.9
      seed[i * 4 + 2] = 0.22 + rnd() * rnd() * 0.5 // kebanyakan sangat kecil, sesekali agak besar
      seed[i * 4 + 3] = rnd() * 1.4
    }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 4))
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(70, 36, 40), 140)
    return g
  }, [])
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: vert,
        fragmentShader: frag,
        uniforms: {
          uTime: { value: 0 },
          uScale: { value: 400 },
          uColor: { value: new THREE.Color('#FFF4DE') },
          uOpacity: { value: 0.5 },
        },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
      }),
    [],
  )
  const mix = useRef(night ? 1 : 0)
  const day = useMemo(() => new THREE.Color('#FFF4DE'), [])
  const nite = useMemo(() => new THREE.Color('#FFD7A1'), [])
  useFrame((_, dt) => {
    const u = mat.uniforms
    if (!reduced) u.uTime.value += Math.min(dt, 0.05)
    // ukuran titik mengikuti tinggi layar & sudut pandang kamera
    const fov = ((camera as THREE.PerspectiveCamera).fov * Math.PI) / 180
    u.uScale.value = (size.height * Math.min(2, window.devicePixelRatio)) / (2 * Math.tan(fov / 2))
    mix.current = THREE.MathUtils.damp(mix.current, night ? 1 : 0, 4, Math.min(dt, 0.05))
    ;(u.uColor.value as THREE.Color).copy(day).lerp(nite, mix.current)
    // siang: debu terlihat di cahaya matahari; malam: lebih samar, hangat terkena lampu
    u.uOpacity.value = 0.85 - 0.25 * mix.current
  })
  return <points geometry={geo} material={mat} frustumCulled={false} raycast={() => null} renderOrder={5} />
}
