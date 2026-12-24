import { renderIntro } from './introSound'
import { renderCardTick, renderClack, renderClipJingle, renderPaper, renderStrapLoop, renderSwitch, type PaperKind } from './paperSound'
// Semua suara dibuat langsung dengan Web Audio API, jadi tidak perlu file audio.
// Browser baru mengizinkan suara setelah pengunjung klik/ketuk pertama kali.

let ctx: AudioContext | null = null
let master: GainNode | null = null
let musicBus: GainNode | null = null
let enabled = true

function makeContext() {
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
  if (!AC) return null
  try {
    ctx = new AC({ latencyHint: 'interactive' })
  } catch {
    ctx = null
    return null
  }
  dbg.created++
  const c0 = ctx
  // kalau browser membekukan suara saat halaman sedang dilihat, langsung coba bangunkan
  c0.onstatechange = () => {
    dbg.log(`state → ${c0.state}`)
    if (c0 === ctx && c0.state !== 'running' && c0.state !== 'closed' && document.visibilityState === 'visible') {
      void c0.resume().catch(() => {})
    }
  }
  // SATU konteks untuk efek suara & musik, lewat satu limiter di ujung:
  // keras-pelannya konsisten, tidak ada dua mesin yang "berebut" speaker.
  const limiter = ctx.createDynamicsCompressor()
  limiter.threshold.value = -3
  limiter.knee.value = 0
  limiter.ratio.value = 20
  limiter.attack.value = 0.002
  limiter.release.value = 0.15
  limiter.connect(ctx.destination)
  // efek suara: kompresor lembut supaya kertas/klik/saklar sama kerasnya
  const sfxComp = ctx.createDynamicsCompressor()
  sfxComp.threshold.value = -20
  sfxComp.knee.value = 12
  sfxComp.ratio.value = 3
  sfxComp.attack.value = 0.003
  sfxComp.release.value = 0.2
  sfxComp.connect(limiter)
  master = ctx.createGain()
  master.gain.value = 1
  master.connect(sfxComp)
  musicBus = ctx.createGain()
  musicBus.gain.value = 1
  musicBus.connect(limiter)
  // "penjaga" super pelan (±-100 dB, tak terdengar) yang terus mengalir ke speaker.
  // AirPods/speaker Bluetooth & macOS mematikan jalur audio saat hening, lalu butuh
  // ±0,3–1 detik untuk bangun lagi: itu yang bikin suara klik telat / kepotong.
  try {
    const len = ctx.sampleRate
    const buf = ctx.createBuffer(1, len, ctx.sampleRate)
    const d = buf.getChannelData(0)
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * 1e-5
    const keep = ctx.createBufferSource()
    keep.buffer = buf
    keep.loop = true
    keep.connect(ctx.destination)
    keep.start()
  } catch {
    /* abaikan */
  }
  return ctx
}

/** Catatan kecil untuk mencari penyebab suara hilang (tampil dengan ?debug-audio). */
export const dbg = {
  created: 0,
  rebuilds: 0,
  lines: [] as string[],
  log(t: string) {
    const ts = new Date().toLocaleTimeString('en-GB')
    this.lines.unshift(`${ts} ${t}`)
    this.lines.length = Math.min(this.lines.length, 8)
  },
}
export function audioState() {
  if (!ctx) return { state: gestured ? 'none' : 'waiting for first click', time: 0, rate: 0, base: 0, out: 0 }
  const c = ctx as AudioContext & { outputLatency?: number }
  return { state: c.state as string, time: c.currentTime, rate: c.sampleRate, base: c.baseLatency ?? 0, out: c.outputLatency ?? 0 }
}

/**
 * Safari hanya mau bunyi kalau AudioContext DIBUAT di dalam klik/ketukan pengunjung.
 * Jadi sebelum ada interaksi, konteks tidak dibuat sama sekali (lihat unlockAudio).
 */
function audio() {
  if (!ctx) {
    if (!gestured) return null
    makeContext()
  }
  if (ctx && ctx.state !== 'running' && ctx.state !== 'closed') void ctx.resume()
  return ctx
}
let gestured = false

function env(c: AudioContext, g: GainNode, peak: number, attack: number, release: number) {
  const t = c.currentTime
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(peak, t + attack)
  g.gain.exponentialRampToValueAtTime(0.0001, t + attack + release)
}

function tone(freq: number, type: OscillatorType, peak: number, attack: number, release: number, endFreq?: number) {
  const c = audio()
  if (!c || !master || !enabled) return
  const o = c.createOscillator()
  const g = c.createGain()
  o.type = type
  o.frequency.setValueAtTime(freq, c.currentTime)
  if (endFreq) o.frequency.exponentialRampToValueAtTime(endFreq, c.currentTime + attack + release)
  o.connect(g).connect(master)
  env(c, g, peak, attack, release)
  o.start()
  o.stop(c.currentTime + attack + release + 0.05)
}


/** Suara kertas: lihat paperSound.ts (gesekan halus + kibasan udara + "pap"). */
function paperSynth(kind: PaperKind, vol = 0.55) {
  playData((sr) => renderPaper(kind, sr), Math.min(vol, 0.5), 'paper-' + kind)
}
/**
 * Bunyi sintetis dirender sekali lalu disimpan (beberapa variasi per jenis),
 * jadi klik berikutnya tidak menahan layar untuk menghitung ulang suaranya.
 */
const bufCache = new Map<string, AudioBuffer[]>()
const VARIANTS = 3
/**
 * Samakan kerasnya: semua bunyi diukur dari bagian 40 ms yang paling keras
 * (bukan cuma puncaknya), lalu disetel ke tingkat yang sama.
 */
function normalize(data: Float32Array, sr: number, target = 0.16) {
  const win = Math.max(1, Math.floor(sr * 0.04))
  let sum = 0
  let best = 0
  for (let i = 0; i < data.length; i++) {
    sum += data[i] * data[i]
    if (i >= win) sum -= data[i - win] * data[i - win]
    if (i >= win - 1) best = Math.max(best, sum / win)
  }
  if (best <= 0 && data.length) best = data.reduce((a, v) => a + v * v, 0) / data.length
  let gain = best > 0 ? target / Math.sqrt(best) : 1
  let peak = 0
  for (const v of data) peak = Math.max(peak, Math.abs(v))
  if (peak * gain > 0.95) gain = 0.95 / peak
  for (let i = 0; i < data.length; i++) data[i] *= gain
  return data
}
function renderBuf(c: AudioContext, make: (sr: number) => Float32Array) {
  const data = normalize(make(c.sampleRate), c.sampleRate)
  const buf = c.createBuffer(1, data.length, c.sampleRate)
  buf.getChannelData(0).set(data)
  return buf
}
function getBuf(c: AudioContext, make: (sr: number) => Float32Array, key?: string) {
  if (!key) return renderBuf(c, make)
  const list = bufCache.get(key) ?? []
  bufCache.set(key, list)
  if (list.length < VARIANTS) {
    // pakai yang sudah ada sekarang, siapkan variasi berikutnya saat senggang
    if (list.length) {
      idle(() => list.length < VARIANTS && list.push(renderBuf(c, make)))
      return list[Math.floor(Math.random() * list.length)]
    }
    const b = renderBuf(c, make)
    list.push(b)
    return b
  }
  return list[Math.floor(Math.random() * list.length)]
}
const idle = (f: () => void) => {
  const ric = (window as unknown as { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }).requestIdleCallback
  if (ric) ric(f, { timeout: 1500 })
  else setTimeout(f, 60)
}
/** Render semua bunyi klik/kertas di waktu senggang setelah audio aktif. */
function prewarm(c: AudioContext) {
  const jobs: [string, (sr: number) => Float32Array][] = [
    ['paper-balik', (sr) => renderPaper('balik', sr)],
    ['paper-taruh', (sr) => renderPaper('taruh', sr)],
    ['paper-keluar', (sr) => renderPaper('keluar', sr)],
    ['paper-masuk', (sr) => renderPaper('masuk', sr)],
    ['paper-swish', (sr) => renderPaper('swish', sr)],
    ['switch-true', (sr) => renderSwitch(sr, true)],
    ['switch-false', (sr) => renderSwitch(sr, false)],
    ['clack', renderClack],
  ]
  loadSample(c, 'tuang')
  let i = 0
  const next = () => {
    if (i >= jobs.length * 2) return
    const [key, make] = jobs[i % jobs.length]
    i++
    const list = bufCache.get(key) ?? []
    bufCache.set(key, list)
    if (list.length < VARIANTS) list.push(renderBuf(c, make))
    idle(next)
  }
  idle(next)
}
/** Seruput sintetis yang lebih alami (tiap varian sedikit beda). */
function renderSip(sr: number): Float32Array {
  const dur = 0.78
  const n = Math.floor(sr * dur)
  const out = new Float32Array(n)
  // 1) tarikan udara lewat bibir: noise disaring band-pass yang naik pelan, bergetar halus
  let x1 = 0
  let x2 = 0
  let y1 = 0
  let y2 = 0
  let flutter = 0
  for (let i = 0; i < n; i++) {
    const t = i / sr
    if (t > 0.42) break
    const env = Math.min(1, t / 0.05) * Math.max(0, 1 - Math.max(0, t - 0.26) / 0.16)
    const w = (2 * Math.PI * (900 + 800 * (t / 0.42))) / sr
    const al = Math.sin(w) / (2 * 2.2)
    const x = Math.random() * 2 - 1
    // band-pass RBJ: b0 = al, b1 = 0, b2 = -al, a1 = -2cos(w), a2 = 1 - al
    const y = (al * x - al * x2 + 2 * Math.cos(w) * y1 - (1 - al) * y2) / (1 + al)
    x2 = x1
    x1 = x
    y2 = y1
    y1 = y
    flutter += 0.002 * (Math.random() * 2 - 1 - flutter)
    out[i] += y * env * 0.32 * (0.75 + 6 * flutter)
  }
  // 2) gelembung cairan: nada pendek yang naik cepat (seperti tetes/gelembung)
  const drops = 7 + Math.floor(Math.random() * 4)
  for (let d = 0; d < drops; d++) {
    const at = 0.05 + Math.random() * 0.3
    const f0 = 480 + Math.random() * 620
    const tau = 0.022 + Math.random() * 0.02
    const amp = 0.18 + Math.random() * 0.16
    const st = Math.floor(at * sr)
    let ph = 0
    for (let k = 0; st + k < n; k++) {
      const t = k / sr
      if (t > tau * 6) break
      const f = f0 * (1 + (0.9 * t) / tau / 6)
      ph += (2 * Math.PI * f) / sr
      out[st + k] += Math.sin(ph) * Math.exp(-t / tau) * Math.min(1, t / 0.002) * amp
    }
  }
  // 3) menelan "glek": nada rendah yang turun + klik lembut
  const gAt = 0.5 + Math.random() * 0.06
  const gs = Math.floor(gAt * sr)
  let ph = 0
  let lp = 0
  for (let k = 0; gs + k < n; k++) {
    const t = k / sr
    if (t > 0.2) break
    const f = 175 - 80 * Math.min(1, t / 0.1)
    ph += (2 * Math.PI * f) / sr
    lp += 0.08 * ((Math.random() * 2 - 1) - lp)
    out[gs + k] += (Math.sin(ph) * 0.55 + lp * 0.5) * Math.exp(-t / 0.045) * Math.min(1, t / 0.004)
  }
  return out
}

function playData(make: (sr: number) => Float32Array, vol: number, key?: string) {
  const c = audio()
  if (!c || !master || !enabled) return
  const buf = getBuf(c, make, key)
  const s = c.createBufferSource()
  s.buffer = buf
  // sedikit variasi tiap kali, biar tidak terdengar seperti rekaman yang diulang
  s.playbackRate.value = 0.97 + Math.random() * 0.06
  const g = c.createGain()
  g.gain.value = vol
  s.connect(g).connect(master)
  s.start()
}

/**
 * Kalau mau pakai rekaman asli: taruh file di public/sfx/ dengan nama
 * kertas-keluar.mp3, kertas-balik.mp3, kertas-masuk.mp3. Kalau ada, file itu
 * yang dipakai; kalau tidak ada, pakai suara sintetis di atas.
 */
const samples: Record<string, AudioBuffer | null | 'loading'> = {}
/** volume rata-rata (RMS) tiap rekaman, supaya keras-pelannya setara dengan suara lain */
const sampleGain: Record<string, number> = {}
function loadSample(c: AudioContext, name: string) {
  if (samples[name] !== undefined) return
  samples[name] = 'loading'
  fetch(`/sfx/${name}.mp3`)
    .then((r) => (r.ok && (r.headers.get('content-type') ?? '').includes('audio') ? r.arrayBuffer() : Promise.reject()))
    .then((b) => c.decodeAudioData(b))
    .then((buf) => {
      const d = buf.getChannelData(0)
      let sum = 0
      for (let i = 0; i < d.length; i += 4) sum += d[i] * d[i]
      const rms = Math.sqrt(sum / (d.length / 4)) || 0.1
      sampleGain[name] = Math.min(1.5, 0.16 / rms)
      samples[name] = buf
    })
    .catch(() => (samples[name] = null))
}
function sample(name: string, fallback: () => void) {
  const c = audio()
  if (!c || !master || !enabled) return
  const s = samples[name]
  if (s && s !== 'loading') {
    const src = c.createBufferSource()
    src.buffer = s
    src.connect(master)
    src.start()
    return
  }
  fallback()
  if (s === undefined) {
    samples[name] = 'loading'
    fetch(`/sfx/${name}.mp3`)
      .then((r) => (r.ok && (r.headers.get('content-type') ?? '').includes('audio') ? r.arrayBuffer() : Promise.reject()))
      .then((b) => c.decodeAudioData(b))
      .then((buf) => (samples[name] = buf))
      .catch(() => (samples[name] = null))
  }
}

/** Suara tuang cairan: noise bergelembung yang menyala selama dituang. Kembalikan fungsi stop. */
export function startPour(kind: 'water' | 'thick' | 'milk'): () => void {
  const c = audio()
  if (!c || !master || !enabled) return () => {}
  // rekaman asli tuang air ke gelas (public/sfx/tuang.mp3) kalau ada
  const rec = samples['tuang']
  if (rec && rec !== 'loading') {
    const src = c.createBufferSource()
    src.buffer = rec
    // matcha kental & susu sedikit lebih rendah/berat dari air
    src.playbackRate.value = (kind === 'water' ? 1 : kind === 'milk' ? 0.93 : 0.84) * (0.98 + Math.random() * 0.04)
    src.loop = true
    src.loopStart = Math.min(0.6, rec.duration * 0.15)
    src.loopEnd = rec.duration * 0.85
    const g = c.createGain()
    const vol = (sampleGain['tuang'] ?? 1) * (kind === 'thick' ? 0.85 : 1)
    g.gain.setValueAtTime(0.0001, c.currentTime)
    g.gain.exponentialRampToValueAtTime(vol, c.currentTime + 0.06)
    src.connect(g).connect(master)
    src.start(c.currentTime, Math.min(0.15, rec.duration * 0.05))
    return () => {
      const t = c.currentTime
      g.gain.cancelScheduledValues(t)
      g.gain.setValueAtTime(Math.max(0.0001, g.gain.value), t)
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22)
      src.stop(t + 0.3)
    }
  }
  loadSample(c, 'tuang')
  /*
   * Suara cairan dituang ke gelas (bukan desis hujan):
   * - aliran: desis lembut yang disaring sempit & beresonansi seperti rongga gelas,
   *   nadanya naik terus karena ruang udara di gelas makin pendek saat terisi;
   * - gelembung: "plup" kecil (sinus yang nadanya naik cepat) muncul acak di permukaan.
   */
  const sr = c.sampleRate
  const len = Math.floor(sr * 3)
  const buf = c.createBuffer(1, len, sr)
  const d = buf.getChannelData(0)
  const thick = kind === 'thick'
  const base = kind === 'water' ? 1 : kind === 'milk' ? 0.85 : 0.7
  let lp = 0
  let lp2 = 0
  for (let i = 0; i < len; i++) {
    // desis aliran yang lembut (dua kali disaring supaya tidak "kresek")
    lp += 0.18 * (Math.random() * 2 - 1 - lp)
    lp2 += 0.35 * (lp - lp2)
    d[i] = lp2 * 0.55
  }
  // gelembung: 25–40 per detik, tiap gelembung 15–45 ms
  const rate = thick ? 18 : 34
  const n = Math.floor(rate * 3)
  for (let k = 0; k < n; k++) {
    const at = Math.floor(Math.random() * (len - sr * 0.06))
    const dur = (0.015 + Math.random() * 0.03) * (thick ? 1.6 : 1)
    const f0 = (380 + Math.random() * 900) * base
    const amp = (0.18 + Math.random() * 0.35) * (thick ? 1.3 : 1)
    const m = Math.floor(dur * sr)
    let ph = 0
    for (let j = 0; j < m; j++) {
      const t = j / sr
      const f = f0 * (1 + 4.5 * (t / dur)) // nada gelembung naik cepat
      ph += (2 * Math.PI * f) / sr
      const env = Math.exp(-t / (dur * 0.35)) * Math.min(1, j / (sr * 0.0015))
      d[at + j] += Math.sin(ph) * env * amp
    }
  }
  const s = c.createBufferSource()
  s.buffer = buf
  s.loop = true
  // resonansi rongga gelas: naik dari nada rendah ke tinggi selama dituang
  const res = c.createBiquadFilter()
  res.type = 'peaking'
  res.Q.value = 4
  res.gain.value = 9
  const f1 = (thick ? 520 : 700) * base
  res.frequency.setValueAtTime(f1, c.currentTime)
  res.frequency.exponentialRampToValueAtTime(f1 * 2.4, c.currentTime + 1.6)
  const hp = c.createBiquadFilter()
  hp.type = 'highpass'
  hp.frequency.value = 180
  const lpF = c.createBiquadFilter()
  lpF.type = 'lowpass'
  lpF.frequency.value = thick ? 2600 : 4200
  const g = c.createGain()
  g.gain.setValueAtTime(0.0001, c.currentTime)
  g.gain.exponentialRampToValueAtTime(thick ? 0.42 : 0.38, c.currentTime + 0.08)
  s.connect(hp).connect(res).connect(lpF).connect(g).connect(master)
  s.start()
  return () => {
    const t = c.currentTime
    g.gain.cancelScheduledValues(t)
    g.gain.setValueAtTime(Math.max(0.0001, g.gain.value), t)
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18)
    s.stop(t + 0.25)
    // tetes terakhir
    setTimeout(() => sfx.drip(), 120)
  }
}

export const sfx = {
  /** satu tetes kecil jatuh ke permukaan minuman */
  drip: () => {
    const c = audio()
    if (!c || !master || !enabled) return
    const o = c.createOscillator()
    const g = c.createGain()
    const t = c.currentTime
    o.type = 'sine'
    o.frequency.setValueAtTime(900, t)
    o.frequency.exponentialRampToValueAtTime(2200, t + 0.05)
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(0.22, t + 0.004)
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.07)
    o.connect(g).connect(master)
    o.start(t)
    o.stop(t + 0.08)
  },
  /** seruput: tarikan udara pelan + gelembung cairan + suara menelan. Pakai rekaman public/sfx/seruput.mp3 kalau ada. */
  sip: () => {
    const c = audio()
    if (!c || !master || !enabled) return
    const smp = samples['seruput']
    if (smp && smp !== 'loading') {
      const src = c.createBufferSource()
      src.buffer = smp
      const g = c.createGain()
      g.gain.value = sampleGain['seruput'] ?? 1
      src.connect(g).connect(master)
      src.start()
      return
    }
    loadSample(c, 'seruput')
    playData(renderSip, 0.55, 'sip')
  },
  /** sendok menyentuh gelas */
  tink: () => tone(3100 + Math.random() * 400, 'sine', 0.05, 0.002, 0.25),
  /** minuman jadi */
  ready: () => {
    tone(880, 'sine', 0.06, 0.01, 0.2)
    setTimeout(() => tone(1320, 'sine', 0.06, 0.01, 0.3), 120)
  },
  /** kertas ditarik keluar dari amplop */
  paperOut: () => sample('kertas-keluar', () => paperSynth('keluar')),
  /** kertas dimasukkan kembali */
  paperIn: () => sample('kertas-masuk', () => paperSynth('masuk')),
  /** halaman dibalik */
  flip: () => sample('kertas-balik', () => paperSynth('balik')),
  /** klik umum */
  click: () => tone(1400, 'sine', 0.08, 0.004, 0.06),
  /** buka panel */
  open: () => tone(520, 'sine', 0.07, 0.01, 0.18, 880),
  /** tutup panel */
  close: () => tone(700, 'sine', 0.06, 0.01, 0.16, 380),
  /** saklar lampu */
  lamp: (on = true) => playData((sr) => renderSwitch(sr, on), 0.45, 'switch-' + on),
  /** jam bergetar */
  buzz: () => {
    for (let i = 0; i < 3; i++) setTimeout(() => tone(140, 'sawtooth', 0.05, 0.01, 0.09), i * 130)
  },
  /** jam alarm: "titit titit" */
  alarm: () => {
    const beep = (t: number) => setTimeout(() => tone(2600, 'square', 0.05, 0.004, 0.07), t)
    ;[0, 130, 420, 550].forEach(beep)
  },
  /** kertas "srek" */
  paper: () => paperSynth('taruh', 0.4),
  /** halaman kalender dibalik */
  page: () => paperSynth('balik', 0.35),
  /** tali / kartu berayun */
  swish: () => paperSynth('swish', 0.35),
  /** pensil beradu di wadah */
  clack: () => playData(renderClack, 0.4, 'clack'),
  /** kartu di sleeve bening disentuh */
  cardTick: () => playData((sr) => renderCardTick(sr), 0.22),
  /** jepitan logam lanyard */
  clip: () => {
    playData((sr) => renderClipJingle(sr), 0.1)
    paperSynth('swish', 0.22)
  },
  /** kaktus "pop" */
  pop: () => tone(320, 'sine', 0.1, 0.005, 0.15, 900),
}

/**
 * Safari (dan iPhone) baru mengizinkan suara kalau AudioContext "dibuka" di dalam
 * klik/ketukan pengunjung DAN langsung memutar sesuatu. Dulu tugas ini kebetulan
 * dikerjakan suara angin; sekarang diganti bunyi hening 1 sampel.
 */
/**
 * Dipanggil di SETIAP klik/ketukan/tombol (bukan cuma yang pertama), supaya
 * suara yang dibekukan browser (pindah tab, Mac tidur, ganti AirPods) bangun lagi.
 * Konteks lama cukup di-resume; konteks baru hanya dibuat kalau yang lama
 * benar-benar tertutup, atau sudah lama gagal di-resume (maks. sekali per 10 dtk),
 * karena Safari membatasi jumlah AudioContext.
 */
let pendingAt = 0
let lastRebuild = 0
export function unlockAudio() {
  gestured = true
  const now = performance.now()
  const st = ctx?.state as string | undefined
  // "interrupted" = Safari menyerahkan speaker ke aplikasi lain (mis. WhatsApp terbuka):
  // konteks itu tidak bisa di-resume, jadi langsung diganti yang baru di klik ini.
  const stuck = pendingAt > 0 && now - pendingAt > 1200 && st !== 'running'
  const broken = st === 'closed' || ((st === 'interrupted' || stuck) && now - lastRebuild > 3000)
  if (ctx && broken) {
    lastRebuild = now
    dbg.rebuilds++
    dbg.log(`rebuild (was ${st})`)
    if (st !== 'closed') void ctx.close().catch(() => {})
    ctx = null
    master = null
    musicBus = null
    pendingAt = 0
  }
  const c = audio()
  if (!c || !master) return false
  if (!bufCache.size) {
    // buffer 1 sampel: "kunci" Safari dibuka di dalam klik pertama
    try {
      const b = c.createBuffer(1, 1, c.sampleRate)
      const src = c.createBufferSource()
      src.buffer = b
      src.connect(master)
      src.start(0)
    } catch {
      /* abaikan */
    }
    prewarm(c)
  }
  if (c.state !== 'running') {
    if (!pendingAt) pendingAt = now
    void c
      .resume()
      .then(() => {
        pendingAt = 0
        if (introState === 'waiting') introNow()
      })
      .catch(() => {})
  } else {
    pendingAt = 0
    if (introState === 'waiting') introNow()
  }
  return c.state === 'running'
}

/** Konteks & jalur musik bersama (untuk music.ts). Null sebelum pengunjung klik. */
export function audioGraph(): { ctx: AudioContext; bus: GainNode } | null {
  const c = audio()
  if (!c || !musicBus) return null
  return { ctx: c, bus: musicBus }
}

/** Putar ulang suara pembuka (dipakai "Back to the start"). */
export function replayIntro() {
  playIntroSound()
}

/** Saat tab kembali terlihat, coba bangunkan suara (Chrome mengizinkan; Safari menunggu klik). */
export function wakeOnVisible() {
  dbg.log(`page ${document.visibilityState}${ctx ? ', audio ' + ctx.state : ''}`)
  if (document.visibilityState !== 'visible' || !ctx) return
  // tandai: kalau klik berikutnya masih belum "running", konteks diganti tanpa menunggu lama
  if (ctx.state !== 'running') pendingAt = performance.now() - 1200
  if (ctx.state !== 'running' && ctx.state !== 'closed') void ctx.resume().catch(() => {})
}

/**
 * Suara pembuka dihitung duluan saat halaman masih memuat (tidak butuh AudioContext),
 * jadi begitu klik pertama / tombol "Back to start", tinggal diputar tanpa jeda.
 */
const INTRO_SR = 48000
let introData: Float32Array | null = null
let introAB: AudioBuffer | null = null
const introPCM = () => (introData ??= normalize(renderIntro(INTRO_SR), INTRO_SR))
export function prepareIntro() {
  if (!introData) idle(() => void introPCM())
}
function playIntroSound() {
  const c = audio()
  if (!c || !master || !enabled) return
  if (!introAB) {
    const d = introPCM()
    introAB = c.createBuffer(1, d.length, INTRO_SR)
    introAB.getChannelData(0).set(d)
  }
  const s = c.createBufferSource()
  s.buffer = introAB
  s.playbackRate.value = 0.98 + Math.random() * 0.04
  const g = c.createGain()
  g.gain.value = 0.5
  s.connect(g).connect(master)
  s.start()
}

let introState: 'idle' | 'waiting' | 'done' = 'idle'
function introNow() {
  introState = 'done'
  playIntroSound()
}
/**
 * Suara pembuka saat website dibuka. Browser melarang suara sebelum pengunjung
 * berinteraksi, jadi kalau diblokir, suara ini menunggu klik/ketukan pertama.
 */
export function playIntro() {
  if (introState !== 'idle') return
  // jangan bikin AudioContext sebelum ada klik (Safari bakal membisukannya)
  if (ctx && ctx.state === 'running') introNow()
  else introState = 'waiting'
}

export function setSoundEnabled(on: boolean) {
  enabled = on
}

let strapBuf: AudioBuffer | null = null
/** Suara tali lanyard ketarik: mulai saat kartu dipegang, kerasnya ikut kecepatan tarikan. */
export function startStrap() {
  const c = audio()
  if (!c || !master || !enabled) return { set: (_v: number) => {}, stop: () => {} }
  if (!strapBuf) {
    const d = renderStrapLoop(c.sampleRate)
    strapBuf = c.createBuffer(1, d.length, c.sampleRate)
    strapBuf.getChannelData(0).set(d)
  }
  const s = c.createBufferSource()
  s.buffer = strapBuf
  s.loop = true
  const g = c.createGain()
  g.gain.value = 0
  s.connect(g).connect(master)
  s.start()
  let stopped = false
  return {
    set: (v: number) => {
      if (stopped) return
      const t = c.currentTime
      g.gain.setTargetAtTime(Math.min(1, v) * 0.32, t, 0.04)
      s.playbackRate.setTargetAtTime(0.85 + Math.min(1, v) * 0.35, t, 0.05)
    },
    stop: () => {
      if (stopped) return
      stopped = true
      g.gain.setTargetAtTime(0, c.currentTime, 0.05)
      s.stop(c.currentTime + 0.3)
    },
  }
}
