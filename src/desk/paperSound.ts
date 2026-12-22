// Suara kertas sintetis, dihitung sampel per sampel.
// Kertas beda dengan plastik (kresek): bunyinya didominasi desir gesekan yang
// halus dan tumpul (frekuensi tengah), bukan letupan tajam bernada tinggi.
// Jadi di sini hampir tidak ada "butiran" kresek; yang ada:
//   - gesekan: noise yang disaring bandpass, kerasnya mengikuti kecepatan gerak
//   - kibasan udara: noise rendah lembut saat kertas diangkat/dibalik
//   - "pap": kertas mendarat di atas kertas/map, tumpul dan sangat pendek

export type PaperKind = 'keluar' | 'masuk' | 'balik' | 'taruh' | 'swish'

type Biquad = { b0: number; b1: number; b2: number; a1: number; a2: number; x1: number; x2: number; y1: number; y2: number }

function biquad(type: 'lp' | 'hp' | 'bp', f: number, q: number, sr: number): Biquad {
  const w = (2 * Math.PI * Math.min(f, sr * 0.45)) / sr
  const cs = Math.cos(w)
  const al = Math.sin(w) / (2 * q)
  let b0 = 0
  let b1 = 0
  let b2 = 0
  if (type === 'lp') {
    b0 = (1 - cs) / 2
    b1 = 1 - cs
    b2 = (1 - cs) / 2
  } else if (type === 'hp') {
    b0 = (1 + cs) / 2
    b1 = -(1 + cs)
    b2 = (1 + cs) / 2
  } else {
    b0 = al
    b2 = -al
  }
  const a0 = 1 + al
  return { b0: b0 / a0, b1: b1 / a0, b2: b2 / a0, a1: (-2 * cs) / a0, a2: (1 - al) / a0, x1: 0, x2: 0, y1: 0, y2: 0 }
}
/** ubah frekuensi tanpa mereset isi filter (untuk sapuan) */
function retune(b: Biquad, type: 'lp' | 'hp' | 'bp', f: number, q: number, sr: number) {
  const n = biquad(type, f, q, sr)
  b.b0 = n.b0
  b.b1 = n.b1
  b.b2 = n.b2
  b.a1 = n.a1
  b.a2 = n.a2
}
function run(b: Biquad, x: number) {
  const y = b.b0 * x + b.b1 * b.x1 + b.b2 * b.x2 - b.a1 * b.y1 - b.a2 * b.y2
  b.x2 = b.x1
  b.x1 = x
  b.y2 = b.y1
  b.y1 = y
  return y
}

function rng(seed: number) {
  let s = seed >>> 0 || 1
  return () => {
    s ^= s << 13
    s ^= s >>> 17
    s ^= s << 5
    return ((s >>> 0) / 4294967296) * 2 - 1
  }
}

const smooth = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t))
/** gundukan halus dari a ke b, puncak di tengah */
const bump = (t: number, a: number, b: number) => (t <= a || t >= b ? 0 : Math.sin((Math.PI * (t - a)) / (b - a)) ** 2)

type Plan = {
  dur: number
  /** kecepatan gesekan 0..1 terhadap waktu (0..1) */
  slide: (t: number) => number
  /** frekuensi tengah gesekan (Hz) */
  slideHz: (t: number) => number
  /** kibasan udara 0..1 */
  air: (t: number) => number
  /** waktu "pap" (detik) dan kerasnya */
  taps: [number, number][]
  gain: number
}

const PLANS: Record<PaperKind, Plan> = {
  // kertas ditarik keluar dari map: "ssshhk"… diangkat "fff"… diletakkan "pap"
  keluar: {
    dur: 1.25,
    slide: (t) => smooth(t / 0.12) * (1 - smooth((t - 0.34) / 0.12)),
    slideHz: (t) => 1500 + 900 * smooth(t / 0.35),
    air: (t) => bump(t, 0.32, 0.8) * 0.55,
    taps: [[1.12, 0.7]],
    gain: 0.9,
  },
  // kertas dimasukkan lagi: diangkat, lalu digeser masuk, berhenti "tuk"
  masuk: {
    dur: 0.95,
    slide: (t) => smooth((t - 0.28) / 0.14) * (1 - smooth((t - 0.72) / 0.14)),
    slideHz: (t) => 2300 - 800 * smooth((t - 0.3) / 0.5),
    air: (t) => bump(t, 0, 0.36) * 0.45,
    taps: [[0.86, 0.45]],
    gain: 0.85,
  },
  // halaman dibalik: kibasan "fwup" lalu jatuh "pap"
  balik: {
    dur: 0.7,
    slide: (t) => bump(t, 0.02, 0.22) * 0.55,
    slideHz: (t) => 1800 + 1400 * t,
    air: (t) => bump(t, 0.08, 0.78),
    taps: [[0.6, 0.55]],
    gain: 0.95,
  },
  // kertas kecil digeser lalu ditempel/diletakkan: "sht-pap"
  taruh: {
    dur: 0.42,
    slide: (t) => bump(t, 0, 0.55) * 0.7,
    slideHz: (t) => 2200 - 700 * t,
    air: (t) => bump(t, 0, 0.5) * 0.3,
    taps: [[0.3, 0.6]],
    gain: 0.8,
  },
  // tali/kartu berayun: cuma kibasan udara pelan, tanpa gesekan
  swish: {
    dur: 0.5,
    slide: () => 0,
    slideHz: () => 1500,
    air: (t) => bump(t, 0, 1),
    taps: [],
    gain: 0.7,
  },
}

/**
 * "Tak-tok": pensil/kuas beradu di dalam wadah. Bunyi kayu/plastik kecil:
 * beberapa nada pendek yang cepat hilang + sedikit "klik" di depannya.
 */
export function renderClack(sr: number, seed = (Math.random() * 1e9) | 0): Float32Array {
  const rnd = rng(seed)
  const n = Math.floor(sr * 0.16)
  const out = new Float32Array(n)
  const hits = [0, 0.028 + Math.abs(rnd()) * 0.02, 0.07 + Math.abs(rnd()) * 0.03]
  const lp = biquad('lp', 7000, 0.7, sr)
  for (let h = 0; h < hits.length; h++) {
    const st = Math.floor(hits[h] * sr)
    const amp = [1, 0.55, 0.25][h]
    const f0 = 1700 + Math.abs(rnd()) * 900
    const modes: [number, number, number][] = [
      [f0, 1, 0.012],
      [f0 * 2.76, 0.5, 0.006],
      [f0 * 0.38, 0.6, 0.02],
    ]
    for (let k = 0; st + k < n && k < sr * 0.06; k++) {
      let v = 0
      for (const [f, a, d] of modes) v += Math.sin((2 * Math.PI * f * k) / sr) * a * Math.exp(-k / (sr * d))
      if (k < sr * 0.0015) v += rnd() * (1 - k / (sr * 0.0015)) * 0.8
      out[st + k] += v * amp
    }
  }
  let peak = 0
  for (let i = 0; i < n; i++) {
    out[i] = run(lp, out[i])
    peak = Math.max(peak, Math.abs(out[i]))
  }
  for (let i = 0; i < n; i++) out[i] *= 0.8 / (peak || 1)
  return out
}

export function renderPaper(kind: PaperKind, sr: number, seed = (Math.random() * 1e9) | 0): Float32Array {
  const P = PLANS[kind]
  const n = Math.floor(sr * P.dur)
  const out = new Float32Array(n)
  const rnd = rng(seed)

  // 1) gesekan serat kertas
  const bp1 = biquad('bp', 2000, 0.9, sr)
  const bp2 = biquad('bp', 2000, 0.9, sr)
  const lp = biquad('lp', 6500, 0.7, sr)
  const hp = biquad('hp', 450, 0.7, sr)
  // tekstur: kekasaran naik-turun pelan (bukan letupan), ~20–60 Hz
  let rough = 0
  let roughTarget = 0
  // 2) udara: noise rendah lembut
  const alp = biquad('lp', 900, 0.6, sr)
  const ahp = biquad('hp', 120, 0.7, sr)
  // 3) "pap": impuls tumpul
  const tlp = biquad('lp', 1900, 0.7, sr)
  const tlp2 = biquad('lp', 3200, 0.7, sr)
  const thp = biquad('hp', 180, 0.7, sr)

  for (let i = 0; i < n; i++) {
    const t = i / n
    if (i % 256 === 0) {
      retune(bp1, 'bp', P.slideHz(t), 0.9, sr)
      retune(bp2, 'bp', P.slideHz(t) * 1.04, 0.9, sr)
    }
    if (i % Math.floor(sr / 45) === 0) roughTarget = 0.55 + 0.45 * Math.abs(rnd())
    rough += (roughTarget - rough) * 0.004

    const v = P.slide(t)
    let s = 0
    if (v > 0.001) {
      const x = rnd()
      s = run(lp, run(hp, run(bp2, run(bp1, x)))) * v * rough * 3.2
    } else {
      run(lp, run(hp, run(bp2, run(bp1, 0))))
    }

    const a = P.air(t)
    const ax = rnd()
    const air = run(ahp, run(alp, ax)) * a * 0.9

    let tap = 0
    for (const [at, amp] of P.taps) {
      const k = i - Math.floor(at * sr)
      if (k >= 0 && k < sr * 0.06) {
        const e = (1 - Math.exp(-k / (sr * 0.0012))) * Math.exp(-k / (sr * 0.008))
        const thump = Math.sin((2 * Math.PI * 140 * k) / sr) * Math.exp(-k / (sr * 0.012))
        tap += (rnd() * e * 1.1 + thump * 0.35) * amp
      }
    }
    tap = run(thp, run(tlp2, run(tlp, tap)))

    out[i] = (s + air + tap) * P.gain
  }
  // normalisasi lembut + fade 4 ms di ujung agar tidak "klik"
  let peak = 0
  for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(out[i]))
  const norm = peak > 0 ? 0.8 / peak : 1
  const fade = Math.floor(sr * 0.004)
  for (let i = 0; i < n; i++) {
    let f = 1
    if (i < fade) f = i / fade
    else if (i > n - fade) f = (n - i) / fade
    out[i] *= norm * f * P.gain
  }
  return out
}

/** Kumpulan nada pendek yang cepat hilang (untuk bunyi benda keras kecil). */
function ring(sr: number, dur: number, hits: { at: number; amp: number; modes: [number, number, number][]; click?: number }[], seed: number) {
  const rnd = rng(seed)
  const n = Math.floor(sr * dur)
  const out = new Float32Array(n)
  for (const h of hits) {
    const st = Math.floor(h.at * sr)
    for (let k = 0; st + k < n; k++) {
      let v = 0
      for (const [f, a, d] of h.modes) v += Math.sin((2 * Math.PI * f * k) / sr) * a * Math.exp(-k / (sr * d))
      const cl = h.click ?? 0.001
      if (k < sr * cl) v += rnd() * (1 - k / (sr * cl)) * 0.6
      out[st + k] += v * h.amp
    }
  }
  const hp = biquad('hp', 300, 0.7, sr)
  let peak = 0
  for (let i = 0; i < n; i++) {
    out[i] = run(hp, out[i])
    peak = Math.max(peak, Math.abs(out[i]))
  }
  const fade = Math.floor(sr * 0.004)
  for (let i = 0; i < n; i++) out[i] *= (0.8 / (peak || 1)) * (i > n - fade ? (n - i) / fade : 1)
  return out
}

/** "Tk" pelan: sarung plastik kartu digenggam (tumpul, bukan bening seperti kaca). */
export function renderCardTick(sr: number, seed = (Math.random() * 1e9) | 0) {
  const rnd = rng(seed)
  const n = Math.floor(sr * 0.09)
  const out = new Float32Array(n)
  const bp = biquad('bp', 1900 + rnd() * 300, 1.1, sr)
  const lp = biquad('lp', 4200, 0.7, sr)
  for (let k = 0; k < n; k++) {
    const t = k / sr
    const click = rnd() * Math.exp(-t / 0.004)
    const body = Math.sin(2 * Math.PI * 420 * t) * Math.exp(-t / 0.012) * 0.5
    out[k] = run(lp, run(bp, click) * 2.2 + body)
  }
  let peak = 0
  for (const v of out) peak = Math.max(peak, Math.abs(v))
  for (let k = 0; k < n; k++) out[k] *= (0.7 / (peak || 1)) * (k > n - 200 ? (n - k) / 200 : 1)
  return out
}

/** "Klinik" kecil: jepitan logam lanyard bergoyang saat kartu dilepas. */
export function renderClipJingle(sr: number, seed = (Math.random() * 1e9) | 0) {
  const r = rng(seed)
  const j = () => 1 + r() * 0.03
  return ring(sr, 0.45, [
    { at: 0, amp: 0.8, modes: [[3100 * j(), 1, 0.025], [5200 * j(), 0.35, 0.015], [1550 * j(), 0.3, 0.02]] },
    { at: 0.11, amp: 0.35, modes: [[3150 * j(), 1, 0.02], [5300 * j(), 0.3, 0.012]] },
  ], seed)
}

/** Loop tali nilon lanyard yang tertarik/menggesek (diputar berulang, kerasnya diatur dari luar). */
export function renderStrapLoop(sr: number) {
  const n = Math.floor(sr * 1.5)
  const out = new Float32Array(n)
  const rnd = rng(7)
  const bp = biquad('bp', 1150, 0.8, sr)
  const lp = biquad('lp', 3200, 0.7, sr)
  let tex = 0.6
  let tgt = 0.6
  for (let i = 0; i < n; i++) {
    // serat anyaman: kekasaran naik-turun cepat tapi halus (~80 Hz)
    if (i % Math.floor(sr / 80) === 0) tgt = 0.35 + 0.65 * Math.abs(rnd())
    tex += (tgt - tex) * 0.01
    out[i] = run(lp, run(bp, rnd())) * tex
  }
  // sambungan loop mulus
  const x = Math.floor(sr * 0.05)
  for (let i = 0; i < x; i++) {
    const f = i / x
    out[i] = out[i] * f + out[n - x + i] * (1 - f)
  }
  const res = out.slice(0, n - x)
  let peak = 0
  for (const v of res) peak = Math.max(peak, Math.abs(v))
  for (let i = 0; i < res.length; i++) res[i] *= 0.8 / (peak || 1)
  return res
}

/**
 * "Cetek" saklar lampu: dua ketukan plastik (tekan + lepas pegas) dengan
 * dentum kecil badan saklar. Nada sedikit lebih tinggi saat menyala.
 */
export function renderSwitch(sr: number, on: boolean, seed = (Math.random() * 1e9) | 0) {
  const rnd = rng(seed)
  const n = Math.floor(sr * 0.16)
  const out = new Float32Array(n)
  const hits = [
    { at: 0, amp: 1, f: on ? 3300 : 2800, body: on ? 230 : 190 },
    { at: 0.038 + rnd() * 0.008, amp: 0.55, f: on ? 4300 : 3700, body: on ? 320 : 260 },
  ]
  for (const h of hits) {
    const bp = biquad('bp', h.f, 2.2, sr)
    const bp2 = biquad('bp', h.f * 0.52, 1.4, sr)
    const s0 = Math.floor(h.at * sr)
    for (let k = s0; k < n; k++) {
      const t = (k - s0) / sr
      const ex = (rnd() * 2 - 1) * Math.exp(-t / 0.0012)
      const click = run(bp, ex) * 3.2 + run(bp2, ex) * 1.6
      const body = Math.sin(2 * Math.PI * h.body * t) * Math.exp(-t / 0.009) * 0.55
      out[k] += h.amp * (click + body)
    }
  }
  const lp = biquad('lp', 7500, 0.7, sr)
  let peak = 0
  for (let k = 0; k < n; k++) {
    out[k] = run(lp, out[k])
    peak = Math.max(peak, Math.abs(out[k]))
  }
  for (let k = 0; k < n; k++) out[k] *= (0.85 / (peak || 1)) * (k > n - 300 ? (n - k) / 300 : 1)
  return out
}
