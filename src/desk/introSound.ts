// Suara pembuka saat masuk ke website: pad hangat yang mengembang pelan,
// arpeggio kalimba/bel lembut, dan desir udara yang naik mengikuti kamera
// yang mendekat ke meja. Dihitung sampel per sampel, lalu diberi gema ringan.

function rng(seed: number) {
  let s = seed >>> 0 || 1
  return () => {
    s ^= s << 13
    s ^= s >>> 17
    s ^= s << 5
    return ((s >>> 0) / 4294967296) * 2 - 1
  }
}

const hz = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12)

/** Gema sederhana (Schroeder): 4 comb paralel + 2 allpass. */
function reverb(x: Float32Array, sr: number, mix: number) {
  const combs = [1557, 1617, 1491, 1422].map((d) => Math.floor((d * sr) / 44100))
  const aps = [225, 556].map((d) => Math.floor((d * sr) / 44100))
  const wet = new Float32Array(x.length)
  for (const d of combs) {
    const buf = new Float32Array(d)
    let i = 0
    let lp = 0
    for (let n = 0; n < x.length; n++) {
      const y = buf[i]
      lp = y * 0.6 + lp * 0.4 // redam frekuensi tinggi di ekor gema
      buf[i] = x[n] + lp * 0.8
      wet[n] += y * 0.25
      i = (i + 1) % d
    }
  }
  for (const d of aps) {
    const buf = new Float32Array(d)
    let i = 0
    for (let n = 0; n < wet.length; n++) {
      const b = buf[i]
      const y = -wet[n] + b
      buf[i] = wet[n] + b * 0.5
      wet[n] = y
      i = (i + 1) % d
    }
  }
  for (let n = 0; n < x.length; n++) x[n] = x[n] * (1 - mix) + wet[n] * mix
}

export function renderIntro(sr: number): Float32Array {
  const dur = 3.6
  const n = Math.floor(sr * dur)
  const out = new Float32Array(n)
  const rnd = rng(42)

  // 1) pad: Cmaj9 lembut, mengembang lalu memudar
  const pad = [48, 55, 59, 62, 64] // C3 G3 B3 D4 E4
  for (const m of pad) {
    for (const det of [-0.12, 0.12]) {
      const f = hz(m + det)
      for (let i = 0; i < n; i++) {
        const t = i / sr
        // langsung terdengar (naik cepat 0,12 dtk), bukan mengembang pelan
        const env = Math.min(1, t / 0.12) * Math.exp(-Math.max(0, t - 1.0) / 0.9)
        out[i] += (Math.sin(2 * Math.PI * f * t) + 0.25 * Math.sin(4 * Math.PI * f * t)) * env * 0.045
      }
    }
  }

  // 2) arpeggio kalimba naik: C5 E5 G5 B5 D6, lalu satu nada E6 penutup
  const notes: [number, number, number][] = [
    [72, 0.03, 0.9],
    [76, 0.2, 0.8],
    [79, 0.37, 0.75],
    [83, 0.54, 0.7],
    [86, 0.71, 0.7],
    [88, 1.13, 0.85],
  ]
  for (const [m, at, a] of notes) {
    const f = hz(m)
    const st = Math.floor(at * sr)
    for (let k = 0; st + k < n; k++) {
      const t = k / sr
      if (t > 2.2) break
      // kalimba: dasar + nada atas tak harmonis yang cepat hilang
      const v =
        Math.sin(2 * Math.PI * f * t) * Math.exp(-t / 0.55) +
        0.35 * Math.sin(2 * Math.PI * f * 2.76 * t) * Math.exp(-t / 0.12) +
        0.12 * Math.sin(2 * Math.PI * f * 5.4 * t) * Math.exp(-t / 0.05)
      const att = Math.min(1, t / 0.003)
      out[st + k] += v * att * a * 0.16
    }
  }

  // 3) desir udara naik (kamera mendekat), disaring halus
  let a1 = 0
  let a2 = 0
  let a3 = 0
  let hp = 0
  for (let i = 0; i < n; i++) {
    const t = i / sr
    const env = Math.sin(Math.PI * Math.min(1, t / 2.1)) ** 2
    // frekuensi potong naik pelan: dari ~150 Hz ke ~900 Hz
    const cut = 0.02 + 0.1 * Math.min(1, t / 1.6)
    a1 += cut * (rnd() - a1)
    a2 += cut * (a1 - a2)
    a3 += cut * (a2 - a3)
    hp += 0.004 * (a3 - hp)
    out[i] += (a3 - hp) * env * 1.6
  }

  reverb(out, sr, 0.32)

  // normalisasi + fade
  let peak = 0
  for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(out[i]))
  const fadeOut = Math.floor(sr * 0.6)
  for (let i = 0; i < n; i++) {
    let f = 1
    if (i > n - fadeOut) f = (n - i) / fadeOut
    if (i < 64) f *= i / 64
    out[i] *= (0.75 / (peak || 1)) * f
  }
  return out
}
