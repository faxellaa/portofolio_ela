// 5 lagu instrumental tenang, dimainkan langsung oleh browser (Web Audio API).
// Bebas hak cipta karena "dibikin" oleh kode ini. Melodinya ditulis nada per
// nada (bukan acak), dengan electric piano, piano, kotak musik, petikan gitar,
// bass lembut dan drum lo-fi pelan. Tanpa suara hujan / desis.
//
// Mau pakai lagu mp3 sendiri? Taruh filenya di public/music/ lalu isi `src`
// di salah satu lagu, contoh: src: '/music/lagu-ku.mp3'.

import { audioGraph } from './sound'

type Lead = 'rhodes' | 'piano' | 'musicbox' | 'pluck'

export type Track = {
  title: string
  mood: string
  bpm: number
  swing: number
  /** satu akor = satu bar, nada MIDI (urut dari bawah) */
  chords: number[][]
  /** melodi per bar: "langkah:nada:panjang" (langkah 0–15 = 16-an) */
  melody: string[]
  lead: Lead
  /** iringan akor */
  comp: 'rhodes' | 'piano' | 'arp' | 'strum'
  pad: number
  drums: number
  src?: string
}

const NOTE: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }
const n = (s: string) => {
  const m = s.match(/^([A-G])(#|b)?(-?\d)$/)!
  return NOTE[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + (Number(m[3]) + 1) * 12
}
const ch = (s: string) => s.split(' ').map(n)

export const TRACKS: Track[] = [
  {
    title: 'Golden Hour',
    mood: 'lo-fi · rhodes',
    bpm: 76,
    swing: 0.2,
    chords: [ch('F2 E3 A3 C4'), ch('E2 D3 G3 B3'), ch('D2 C3 F3 A3'), ch('C2 B2 E3 G3'), ch('Bb1 A2 D3 F3'), ch('A1 G2 C3 E3'), ch('G1 F2 Bb2 D3'), ch('C2 Bb2 E3 G3')],
    melody: [
      '0:A4:3 4:C5:2 6:E5:4 12:D5:2 14:C5:2',
      '0:B4:6 8:G4:2 10:A4:2 12:B4:4',
      '0:C5:3 4:A4:2 6:F4:2 8:A4:2 10:C5:2 12:F5:4',
      '0:E5:8 10:D5:2 12:C5:2 14:B4:2',
      '0:A4:3 4:D5:2 6:F5:4 12:E5:2 14:D5:2',
      '0:C5:6 8:E5:2 10:G5:2 12:E5:4',
      '0:D5:3 4:F5:2 6:D5:2 8:Bb4:4 12:A4:2 14:G4:2',
      '0:E4:4 4:G4:2 6:C5:8',
    ],
    lead: 'rhodes',
    comp: 'rhodes',
    pad: 0.35,
    drums: 0.75,
  },
  {
    title: 'Paper Planes',
    mood: 'music box · dreamy',
    bpm: 72,
    swing: 0.05,
    chords: [ch('C2 G2 E3'), ch('A1 E2 C3'), ch('F1 C2 A2'), ch('G1 D2 B2'), ch('C2 G2 E3'), ch('E2 B2 G3'), ch('F1 C2 A2'), ch('G1 D2 F3')],
    melody: [
      '0:E5:2 2:G5:2 4:C6:4 8:B5:2 10:G5:2 12:E5:4',
      '0:C5:2 2:E5:2 4:A5:6 12:G5:2 14:E5:2',
      '0:F5:2 2:A5:2 4:C6:4 8:A5:2 10:F5:2 12:C5:4',
      '0:D5:2 2:G5:2 4:B5:6 12:A5:2 14:B5:2',
      '0:C6:4 4:G5:2 6:E5:2 8:G5:4 12:C6:4',
      '0:B5:4 4:G5:2 6:E5:2 8:B4:4 12:E5:4',
      '0:A5:2 2:C6:2 4:F6:4 8:E6:2 10:C6:2 12:A5:4',
      '0:G5:6 8:F5:2 10:D5:2 12:B4:4',
    ],
    lead: 'musicbox',
    comp: 'arp',
    pad: 0.55,
    drums: 0,
  },
  {
    title: 'Soft Focus',
    mood: 'piano · slow',
    bpm: 64,
    swing: 0.04,
    chords: [ch('Db2 Ab2 F3 C4'), ch('Bb1 F2 Db3 Ab3'), ch('Gb1 Db2 Bb2 F3'), ch('Ab1 Eb2 C3 Eb3'), ch('Db2 Ab2 F3 C4'), ch('F1 C2 Ab2 Eb3'), ch('Gb1 Db2 Bb2 F3'), ch('Ab1 Eb2 Gb2 C3')],
    melody: [
      '0:F4:4 4:Ab4:2 6:C5:6 12:Bb4:4',
      '0:Ab4:8 8:F4:4 12:Db4:4',
      '0:Bb4:4 4:Db5:2 6:F5:6 12:Eb5:4',
      '0:C5:12 12:Eb5:4',
      '0:F5:4 4:Eb5:2 6:Db5:6 12:C5:4',
      '0:C5:4 4:Ab4:4 8:Eb4:8',
      '0:Db4:4 4:F4:2 6:Bb4:6 12:Ab4:2 14:Gb4:2',
      '0:F4:8 8:Eb4:8',
    ],
    lead: 'piano',
    comp: 'piano',
    pad: 0.45,
    drums: 0,
  },
  {
    title: 'Late Night Sketch',
    mood: 'jazzy · lo-fi beat',
    bpm: 84,
    swing: 0.24,
    chords: [ch('D2 C3 F3 A3'), ch('G1 F2 B2 E3'), ch('C2 B2 E3 G3'), ch('A1 G2 C#3 F3'), ch('D2 C3 F3 A3'), ch('G1 F2 B2 E3'), ch('E2 D3 G3 B3'), ch('A1 G2 C#3 E3')],
    melody: [
      '2:A4:2 4:C5:2 6:D5:2 8:F5:4 13:E5:3',
      '0:D5:2 2:B4:4 8:G4:2 10:A4:2 12:B4:4',
      '0:C5:2 2:E5:2 4:G5:6 12:F5:2 14:E5:2',
      '0:E5:6 8:C#5:2 10:A4:6',
      '2:F5:2 4:E5:2 6:D5:2 8:C5:2 10:A4:6',
      '0:B4:2 2:D5:2 4:F5:4 8:E5:2 10:D5:2 12:B4:4',
      '0:B4:4 4:D5:2 6:G5:6 12:F#5:2 14:E5:2',
      '0:E5:4 4:C#5:4 8:A4:8',
    ],
    lead: 'rhodes',
    comp: 'rhodes',
    pad: 0.25,
    drums: 0.9,
  },
  {
    title: 'Morning Pages',
    mood: 'guitar · bright',
    bpm: 88,
    swing: 0.1,
    chords: [ch('G2 D3 G3 B3'), ch('D2 A2 D3 F#3'), ch('E2 B2 E3 G3'), ch('C2 G2 C3 E3'), ch('G2 D3 G3 B3'), ch('B1 F#2 B2 D#3'), ch('C2 G2 C3 E3'), ch('D2 A2 D3 F#3')],
    melody: [
      '0:B4:2 2:D5:2 4:G5:4 10:F#5:2 12:E5:2 14:D5:2',
      '0:A4:4 4:D5:2 6:F#5:6 12:E5:4',
      '0:G5:2 2:E5:2 4:B4:4 8:E5:2 10:G5:2 12:B5:4',
      '0:A5:4 4:G5:2 6:E5:2 8:C5:8',
      '0:D5:2 2:G5:2 4:B5:4 8:A5:2 10:G5:2 12:D5:4',
      '0:D#5:4 4:F#5:2 6:B5:6 12:A5:2 14:F#5:2',
      '0:G5:4 4:E5:2 6:C5:2 8:E5:2 10:G5:2 12:C6:4',
      '0:A5:6 8:F#5:2 10:D5:2 12:A4:4',
    ],
    lead: 'pluck',
    comp: 'strum',
    pad: 0.3,
    drums: 0.55,
  },
]

type Ev = { at: number; m: number; len: number }
const parsed = TRACKS.map((t) =>
  t.melody.map((bar) =>
    bar
      .trim()
      .split(/\s+/)
      .map((tok) => {
        const [a, nn, l] = tok.split(':')
        return { at: Number(a), m: n(nn), len: Number(l) } as Ev
      }),
  ),
)

/* ------------------------------------------------------------------ mesin */
let ctx: AudioContext | null = null
let out: GainNode | null = null
let wet: GainNode | null = null
let bus: GainNode | null = null
let timer: number | null = null
let current = 0
let playing = false
let step = 0
let nextTime = 0
let fileEl: HTMLAudioElement | null = null
let autoNext: number | null = null
const listeners = new Set<() => void>()

const hz = (m: number) => 440 * Math.pow(2, (m - 69) / 12)

function rng(seed: number) {
  return () => {
    seed |= 0
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function setup() {
  const g = audioGraph()
  if (!g) return null
  if (ctx === g.ctx && out) return ctx
  // konteks bersama baru (atau pertama kali): bangun ulang jalur musik
  ctx = g.ctx
  noiseBuf = null
  out = ctx.createGain()
  out.gain.value = 0
  // kompresor pelan + gain tetap: lagu yang ramai & yang sepi terdengar sama keras
  const comp = ctx.createDynamicsCompressor()
  comp.threshold.value = -26
  comp.knee.value = 14
  comp.ratio.value = 3.5
  comp.attack.value = 0.02
  comp.release.value = 0.4
  const makeup = ctx.createGain()
  makeup.gain.value = 1.5
  const warm = ctx.createBiquadFilter()
  warm.type = 'lowpass'
  warm.frequency.value = 7000
  const low = ctx.createBiquadFilter()
  low.type = 'lowshelf'
  low.frequency.value = 180
  low.gain.value = 2
  out.connect(low).connect(warm).connect(comp).connect(makeup).connect(g.bus)

  // gema ruangan yang halus (stereo, ekor lembut)
  const conv = ctx.createConvolver()
  const len = Math.floor(ctx.sampleRate * 2.6)
  const ir = ctx.createBuffer(2, len, ctx.sampleRate)
  for (let c = 0; c < 2; c++) {
    const d = ir.getChannelData(c)
    let lp = 0
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1
      lp = lp * 0.55 + w * 0.45 // ekor sedikit gelap, tidak berdesis
      d[i] = lp * Math.pow(1 - i / len, 2.6) * (i < ctx.sampleRate * 0.012 ? i / (ctx.sampleRate * 0.012) : 1)
    }
  }
  conv.buffer = ir
  wet = ctx.createGain()
  wet.gain.value = 0.28
  wet.connect(conv).connect(out)
  bus = ctx.createGain()
  bus.connect(out)
  bus.connect(wet)
  return ctx
}

const voice = (t: number, peak: number, attack: number, decay: number, sustain: number, hold: number, release: number) => {
  const g = ctx!.createGain()
  g.gain.setValueAtTime(0.0001, t)
  g.gain.linearRampToValueAtTime(peak, t + attack)
  g.gain.setTargetAtTime(peak * sustain, t + attack, decay)
  g.gain.setTargetAtTime(0.0001, t + attack + hold, release / 3)
  return g
}
const osc = (type: OscillatorType, f: number, t: number, end: number, to: AudioNode, amp = 1, detune = 0) => {
  const o = ctx!.createOscillator()
  o.type = type
  o.frequency.value = f
  o.detune.value = detune
  if (amp === 1) o.connect(to)
  else {
    const g = ctx!.createGain()
    g.gain.value = amp
    o.connect(g).connect(to)
  }
  o.start(t)
  o.stop(end)
  return o
}

/** Electric piano (Rhodes): nada dasar bulat + "tine" logam yang cepat hilang + tremolo pelan. */
function rhodes(m: number, t: number, vel: number, dur: number, pan = 0) {
  const c = ctx!
  const f = hz(m)
  const g = voice(t, 0.085 * vel, 0.004, 0.9, 0.45, dur, 1.1)
  const p = c.createStereoPanner()
  p.pan.value = pan
  const lp = c.createBiquadFilter()
  lp.type = 'lowpass'
  lp.frequency.value = 1800 + vel * 1400
  const trem = c.createGain()
  const lfo = c.createOscillator()
  const lg = c.createGain()
  lfo.frequency.value = 4.2
  lg.gain.value = 0.05
  lfo.connect(lg).connect(trem.gain)
  trem.gain.value = 0.95
  const end = t + dur + 1.6
  osc('sine', f, t, end, lp)
  osc('sine', f * 2, t, end, lp, 0.22, 3)
  // tine
  const tg = voice(t, 0.5, 0.002, 0.05, 0.0001, 0.05, 0.1)
  osc('sine', f * 7.1, t, t + 0.4, tg)
  tg.connect(lp)
  lp.connect(trem).connect(g).connect(p).connect(bus!)
  lfo.start(t)
  lfo.stop(end)
}

/** Piano lembut: beberapa harmonik dengan peluruhan berbeda + sedikit palu. */
function piano(m: number, t: number, vel: number, dur: number, pan = 0) {
  const c = ctx!
  const f = hz(m)
  const p = c.createStereoPanner()
  p.pan.value = pan
  const lp = c.createBiquadFilter()
  lp.type = 'lowpass'
  lp.frequency.setValueAtTime(900 + vel * 3800, t)
  lp.frequency.setTargetAtTime(700 + vel * 900, t, 0.6)
  const g = voice(t, 0.09 * vel, 0.003, 1.4, 0.25, dur, 1.2)
  const end = t + dur + 1.8
  osc('triangle', f, t, end, lp, 1, -2)
  osc('sine', f, t, end, lp, 0.6, 2)
  osc('sine', f * 2, t, end, lp, 0.25)
  osc('sine', f * 3, t, t + 0.6, lp, 0.08)
  lp.connect(g).connect(p).connect(bus!)
}

/** Kotak musik: bunyi "ting" logam yang jernih dengan dengung panjang. */
function musicbox(m: number, t: number, vel: number, pan = 0) {
  const c = ctx!
  const f = hz(m)
  const p = c.createStereoPanner()
  p.pan.value = pan
  const g = voice(t, 0.07 * vel, 0.002, 0.5, 0.15, 0.3, 1.8)
  const end = t + 2.6
  osc('sine', f, t, end, g)
  osc('sine', f * 3.98, t, t + 0.5, g, 0.18)
  osc('sine', f * 2, t, end, g, 0.12)
  g.connect(p).connect(bus!)
}

/** Petikan gitar nilon: gergaji yang filternya cepat menutup. */
function pluck(m: number, t: number, vel: number, dur: number, pan = 0) {
  const c = ctx!
  const f = hz(m)
  const p = c.createStereoPanner()
  p.pan.value = pan
  const lp = c.createBiquadFilter()
  lp.type = 'lowpass'
  lp.Q.value = 0.8
  lp.frequency.setValueAtTime(f * 8, t)
  lp.frequency.setTargetAtTime(f * 1.6, t, 0.09)
  const g = voice(t, 0.07 * vel, 0.002, 0.35, 0.2, Math.min(dur, 0.6), 0.5)
  const end = t + dur + 1
  osc('sawtooth', f, t, end, lp, 0.6)
  osc('triangle', f, t, end, lp, 0.8, 4)
  lp.connect(g).connect(p).connect(bus!)
}

function pad(notes: number[], t: number, dur: number, amt: number) {
  const c = ctx!
  const g = c.createGain()
  g.gain.setValueAtTime(0.0001, t)
  g.gain.linearRampToValueAtTime(0.014 * amt, t + dur * 0.4)
  g.gain.setTargetAtTime(0.0001, t + dur, 0.5)
  const lp = c.createBiquadFilter()
  lp.type = 'lowpass'
  lp.frequency.value = 900
  lp.connect(g).connect(bus!)
  for (const m of notes.slice(1)) {
    for (const det of [-6, 6]) osc('triangle', hz(m + 12), t, t + dur + 2.5, lp, 1, det)
  }
}

function bass(m: number, t: number, dur: number, vel = 1) {
  const c = ctx!
  const lp = c.createBiquadFilter()
  lp.type = 'lowpass'
  lp.frequency.value = 260
  const g = voice(t, 0.2 * vel, 0.01, 0.5, 0.55, dur, 0.25)
  osc('sine', hz(m), t, t + dur + 1, lp)
  osc('triangle', hz(m), t, t + dur + 1, lp, 0.35)
  lp.connect(g).connect(out!)
}

let noiseBuf: AudioBuffer | null = null
function drum(kind: 'kick' | 'snare' | 'hat', t: number, vel: number) {
  const c = ctx!
  if (kind === 'kick') {
    const o = c.createOscillator()
    o.frequency.setValueAtTime(95, t)
    o.frequency.exponentialRampToValueAtTime(45, t + 0.18)
    const g = voice(t, 0.26 * vel, 0.003, 0.06, 0.0001, 0.08, 0.2)
    o.connect(g).connect(out!)
    o.start(t)
    o.stop(t + 0.5)
    return
  }
  if (!noiseBuf) {
    noiseBuf = c.createBuffer(1, c.sampleRate * 0.4, c.sampleRate)
    const d = noiseBuf.getChannelData(0)
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  }
  const s = c.createBufferSource()
  s.buffer = noiseBuf
  const f = c.createBiquadFilter()
  const f2 = c.createBiquadFilter()
  f2.type = 'lowpass'
  if (kind === 'hat') {
    f.type = 'highpass'
    f.frequency.value = 6500
    f2.frequency.value = 11000
  } else {
    f.type = 'bandpass'
    f.frequency.value = 1500
    f.Q.value = 0.7
    f2.frequency.value = 4200
  }
  const g = kind === 'hat' ? voice(t, 0.028 * vel, 0.001, 0.02, 0.0001, 0.02, 0.04) : voice(t, 0.07 * vel, 0.002, 0.05, 0.0001, 0.06, 0.16)
  s.connect(f).connect(f2).connect(g).connect(out!)
  if (kind === 'snare') {
    g.connect(wet!)
    // badan snare
    const b = voice(t, 0.05 * vel, 0.002, 0.04, 0.0001, 0.03, 0.06)
    osc('triangle', 190, t, t + 0.2, b)
    b.connect(out!)
  }
  s.start(t)
  s.stop(t + 0.4)
}

function schedule() {
  const c = ctx!
  const tr = TRACKS[current]
  const mel = parsed[current]
  const sixteenth = 60 / tr.bpm / 4
  const barLen = sixteenth * 16
  while (nextTime < c.currentTime + 0.2) {
    const s = step % 16
    const bar = Math.floor(step / 16)
    const chord = tr.chords[bar % tr.chords.length]
    const swingDelay = s % 2 === 1 ? tr.swing * sixteenth : 0
    const t = nextTime + swingDelay
    const r = rng(current * 977 + bar * 31 + s)
    const human = (r() - 0.5) * 0.008
    // intro 2 bar tanpa melodi, lalu melodi; tiap 16 bar ada jeda melodi 4 bar
    const cycle = (bar - 2) % 20
    const melodyOn = bar >= 2 && cycle < 16

    // iringan
    if (tr.comp === 'rhodes' || tr.comp === 'piano') {
      const play = tr.comp === 'rhodes' ? rhodes : piano
      const voicing = chord.slice(1)
      if (s === 0) voicing.forEach((m, i) => play(m, t + human + i * 0.012, 0.5, barLen * 0.55, (i - 1) * 0.25))
      if (s === 10 && tr.drums) voicing.forEach((m, i) => play(m, t + human + i * 0.01, 0.32, sixteenth * 4, (i - 1) * 0.25))
      if (s === 8 && !tr.drums) voicing.slice(-2).forEach((m, i) => play(m + 12, t + human + i * 0.02, 0.26, barLen * 0.4, 0.3))
    } else if (tr.comp === 'arp' && s % 2 === 0) {
      const seq = [0, 1, 2, 1, 2, 1, 2, 1]
      const m = chord[seq[(s / 2) % 8] % chord.length] + 12
      musicbox(m, t + human, 0.4 + (s % 8 === 0 ? 0.15 : 0), ((s / 2) % 2) * 0.5 - 0.25)
    } else if (tr.comp === 'strum' && (s === 0 || s === 6 || s === 10)) {
      chord.slice(1).forEach((m, i) => pluck(m + 12, t + human + i * 0.022, s === 0 ? 0.55 : 0.35, sixteenth * 5, -0.2 + i * 0.15))
    }

    if (tr.pad && s === 0) pad(chord, t, barLen, tr.pad)
    if (s === 0) bass(chord[0], t + human, barLen * (tr.drums ? 0.4 : 0.8))
    if (tr.drums && (s === 7 || s === 10)) bass(chord[0] + (s === 7 ? 0 : 7), t + human, sixteenth * 2.5, 0.7)

    // melodi (ditulis nada per nada)
    if (melodyOn) {
      for (const ev of mel[bar % mel.length]) {
        if (ev.at !== s) continue
        const vel = 0.68 + r() * 0.06
        const dur = ev.len * sixteenth
        const lt = t + human
        if (tr.lead === 'rhodes') rhodes(ev.m, lt, vel + 0.1, dur, 0.1)
        else if (tr.lead === 'piano') piano(ev.m, lt, vel + 0.1, dur, 0.1)
        else if (tr.lead === 'musicbox') musicbox(ev.m, lt, vel + 0.15, 0.1)
        else pluck(ev.m, lt, vel + 0.15, dur, 0.1)
      }
    }

    if (tr.drums) {
      const d = tr.drums
      if (s === 0 || (s === 9 && r() < 0.5) || s === 10) drum('kick', t, d * (s === 0 ? 1 : 0.7))
      if (s === 4 || s === 12) drum('snare', t, d)
      if (s % 2 === 0) drum('hat', t, d * (s % 4 === 0 ? 0.9 : 0.6))
    }
    nextTime += sixteenth
    step++
  }
}

function fade(to: number, sec = 0.6) {
  if (!ctx || !out) return
  const t = ctx.currentTime
  out.gain.cancelScheduledValues(t)
  out.gain.setValueAtTime(out.gain.value, t)
  out.gain.linearRampToValueAtTime(to, t + sec)
}

function startEngine() {
  const c = setup()
  if (!c) return
  if (c.state === 'suspended') void c.resume()
  const tr = TRACKS[current]
  fileEl?.pause()
  if (tr.src) {
    fileEl = new Audio(tr.src)
    fileEl.loop = true
    void fileEl.play()
    return
  }
  step = 0
  nextTime = c.currentTime + 0.08
  if (timer == null) timer = window.setInterval(schedule, 25)
  fade(0.95, 1.2)
}

function stopEngine() {
  fade(0, 0.5)
  fileEl?.pause()
  if (timer != null) {
    const id = timer
    timer = null
    setTimeout(() => clearInterval(id), 0)
  }
}

function emit() {
  listeners.forEach((f) => f())
}

function scheduleAutoNext() {
  if (autoNext) clearTimeout(autoNext)
  // ganti lagu otomatis tiap ±3 menit
  autoNext = window.setTimeout(() => playing && music.next(), 180000)
}

/**
 * Bangunkan mesin musik di dalam klik pengunjung: kalau konteksnya dibekukan
 * browser (tab disembunyikan, ganti AirPods, dll) dilanjutkan; kalau rusak,
 * dibuat ulang dan lagu yang sedang main diputar lagi.
 */
function wake() {
  if (!ctx) return
  const g = audioGraph()
  if (!g) return
  if (g.ctx !== ctx || (ctx.state as string) === 'closed') {
    // konteks bersama diganti: pasang ulang mesin musik di konteks baru
    ctx = null
    out = wet = bus = null
    if (timer != null) {
      clearInterval(timer)
      timer = null
    }
    if (playing) startEngine()
  } else if (ctx.state !== 'running') {
    void ctx.resume().catch(() => {})
    if (playing) nextTime = ctx.currentTime + 0.08
  }
}

export const music = {
  wake,
  get index() {
    return current
  },
  get playing() {
    return playing
  },
  play(i = current) {
    current = (i + TRACKS.length) % TRACKS.length
    playing = true
    if (timer != null) {
      clearInterval(timer)
      timer = null
    }
    startEngine()
    scheduleAutoNext()
    emit()
  },
  pause() {
    playing = false
    stopEngine()
    if (autoNext) clearTimeout(autoNext)
    emit()
  },
  toggle() {
    if (playing) this.pause()
    else this.play()
  },
  next() {
    this.play(current + 1)
  },
  prev() {
    this.play(current - 1)
  },
  subscribe(f: () => void) {
    listeners.add(f)
    return () => {
      listeners.delete(f)
    }
  },
}
