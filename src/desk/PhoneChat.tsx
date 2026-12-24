import { useEffect, useRef, useState, type FormEvent } from 'react'
import { profile } from '../data/profile'
import { PHONE_PX } from './Phone'

type Msg = { id: number; from: 'ela' | 'me'; text: string; at: string }

const now = () => new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta' }).replace('.', ':')
const WA = profile.contacts.find((c) => c.label === 'WhatsApp')?.url ?? 'https://wa.me/6285157407771'
const TOPICS = ['A website', 'Graphic design', 'Just a question']

/**
 * Layar iPhone: chat ala WhatsApp. Pesan yang dikirim di sini langsung
 * dibuka di WhatsApp Ela (sudah terisi), tinggal tekan kirim.
 */
export function PhoneChat({ onExit }: { onExit: () => void }) {
  const [msgs, setMsgs] = useState<Msg[]>([])
  const [typing, setTyping] = useState(true)
  const [topic, setTopic] = useState('')
  const [text, setText] = useState('')
  const [waUrl, setWaUrl] = useState('')
  const box = useRef<HTMLDivElement>(null)
  const id = useRef(0)
  const add = (from: Msg['from'], t: string) => setMsgs((m) => [...m, { id: id.current++, from, text: t, at: now() }])
  const elaSays = (lines: string[], delay = 700) => {
    setTyping(true)
    lines.forEach((l, i) =>
      setTimeout(() => {
        add('ela', l)
        if (i === lines.length - 1) setTyping(false)
      }, delay * (i + 1)),
    )
  }

  const greeted = useRef(false)
  useEffect(() => {
    if (greeted.current) return
    greeted.current = true
    elaSays(["Hi! 👋 I'm Ela, a web developer & graphic designer.", 'What can I make for you? Pick one below or just type 😊'], 650)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  useEffect(() => {
    box.current?.scrollTo({ top: box.current.scrollHeight, behavior: 'smooth' })
  }, [msgs, typing])

  const pickTopic = (t: string) => {
    setTopic(t)
    add('me', t)
    elaSays([t === 'Just a question' ? 'Of course! Ask me anything.' : "Great! Tell me a bit about it: what it's for, the deadline, and your budget if you have one."])
  }

  const send = (e: FormEvent) => {
    e.preventDefault()
    const t = text.trim()
    if (!t) return
    add('me', t)
    setText('')
    const mine = [...msgs.filter((m) => m.from === 'me').map((m) => m.text), t]
    const body = `Hi Ela!${topic && topic !== 'Just a question' ? `\nI'd like to order: ${topic}` : ''}\n\n${mine.filter((m) => !TOPICS.includes(m)).join('\n')}`
    // dibuka langsung di tangan klik supaya tidak diblokir browser
    const url = `${WA}?text=${encodeURIComponent(body)}`
    setWaUrl(url)
    // Safari kadang menolak window.open dengan opsi "noopener" → buka tab biasa, putuskan opener,
    // dan kalau tetap diblokir, pindah langsung ke WhatsApp di tab ini
    const w = window.open(url, '_blank')
    if (w) w.opener = null
    elaSays(["Your message is ready in my WhatsApp ✅ just hit send there! If it didn't open, tap the green button below."], 900)
  }

  return (
    <div className="wa" style={{ width: PHONE_PX.w, height: PHONE_PX.h }}>
      <div className="wa-status">
        <span>{now()}</span>
        <i className="wa-notch" aria-hidden="true" />
        <span className="wa-sig" aria-hidden="true">
          {/* sinyal 4 batang, Wi-Fi, baterai dengan angka (gaya iOS) */}
          <svg viewBox="0 0 18 12" width="18" height="12">
            {[0, 1, 2, 3].map((i) => (
              <rect key={i} x={i * 4.6} y={9 - i * 2.8} width="3.2" height={3 + i * 2.8} rx="0.9" fill="currentColor" />
            ))}
          </svg>
          <svg viewBox="0 0 16 12" width="16" height="12">
            <path d="M8 11.2 5.6 8.7a3.4 3.4 0 0 1 4.8 0Z" fill="currentColor" />
            <path d="M3.4 6.5a6.6 6.6 0 0 1 9.2 0l-1.3 1.3a4.8 4.8 0 0 0-6.6 0Z" fill="currentColor" />
            <path d="M1.1 4.2a9.9 9.9 0 0 1 13.8 0l-1.3 1.3a8.1 8.1 0 0 0-11.2 0Z" fill="currentColor" />
          </svg>
          <b className="wa-batt"><i>54</i></b>
        </span>
      </div>
      <header className="wa-head">
        <button className="wa-back" onClick={onExit} aria-label="Back to the desk">‹</button>
        <img src="/images/web/ela.jpg" alt="" />
        <div>
          <b>Ela</b>
          <span>{typing ? 'typing…' : 'online'}</span>
        </div>
      </header>
      <div className="wa-body" ref={box} data-scroll>
        <p className="wa-day">Today</p>
        <p className="wa-lock">🔒 Messages are sent to Ela via WhatsApp.</p>
        {msgs.map((m) => (
          <div key={m.id} className={`wa-msg ${m.from}`}>
            <span>{m.text}</span>
            <time>{m.at}{m.from === 'me' && <i> ✓✓</i>}</time>
          </div>
        ))}
        {typing && (
          <div className="wa-msg ela wa-typing" aria-label="Ela is typing">
            <i /><i /><i />
          </div>
        )}
        {!topic && !typing && (
          <div className="wa-chips">
            {TOPICS.map((t) => (
              <button key={t} onClick={() => pickTopic(t)}>{t}</button>
            ))}
          </div>
        )}
      </div>
      {waUrl && (
        <a className="wa-go" href={waUrl} target="_blank" rel="noopener noreferrer">
          Open in WhatsApp ↗
        </a>
      )}
      <form className="wa-input" onSubmit={send}>
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Message" aria-label="Message to Ela" />
        <button type="submit" aria-label="Send to Ela on WhatsApp" disabled={!text.trim()}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 20.5 21 12 3 3.5l2.6 7.3L15 12l-9.4 1.2Z" /></svg>
        </button>
      </form>
      <i className="wa-home" aria-hidden="true" />
    </div>
  )
}
