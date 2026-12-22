// Data pribadi yang tampil di website. Ubah di sini saja.
import type { BrandKey } from './brandIcons'

export type ToolGroup = 'design' | 'video' | 'code'
export type Tool = { name: string; group: ToolGroup; icon?: BrandKey; logo?: string; app?: boolean }

export type Contact = {
  label: string
  value: string
  url: string
  icon?: BrandKey
}

export const profile = {
  name: 'Nur Laela Khusniarti',
  short: 'Ela',
  email: 'nurlaelak3@gmail.com',
  cvUrl: '/cv-nur-laela-khusniarti.pdf', // file ada di folder public

  contacts: [
    { label: 'Email', value: 'nurlaelak3@gmail.com', url: 'mailto:nurlaelak3@gmail.com', icon: 'gmail' },
    { label: 'WhatsApp', value: '+62 851-5740-7771', url: 'https://wa.me/6285157407771', icon: 'whatsapp' },
    { label: 'LinkedIn', value: 'Nur Laela Khusniarti', url: 'https://www.linkedin.com/in/nur-laela-khusniarti' },
    { label: 'GitHub', value: 'faxellaa', url: 'https://github.com/faxellaa', icon: 'github' },
    { label: 'Instagram', value: 'leeaaa.ay', url: 'https://instagram.com/leeaaa.ay', icon: 'instagram' },
    { label: 'TikTok', value: 'leeaaa.ay', url: 'https://www.tiktok.com/@leeaaa.ay', icon: 'tiktok' },
  ] satisfies Contact[],

  // icon: kunci dari src/data/brandIcons.ts
  // logo: file logo resmi di folder public/logos (svg/png). Kalau kosong, tampil inisial.
  tools: [
    { name: 'Figma', group: 'design', logo: '/logos/icon-figma.svg' },
    { name: 'CorelDRAW', group: 'design', logo: '/logos/icon-coreldraw.svg', app: true },
    { name: 'Canva', group: 'design', logo: '/logos/icon-canva.svg', app: true },
    { name: 'CapCut', group: 'video', logo: '/logos/icon-capcut.svg', app: true },
    { name: 'Alight Motion', group: 'video', logo: '/logos/icon-alightmotion.svg', app: true },
    { name: 'HTML', group: 'code', logo: '/logos/icon-html5.svg' },
    { name: 'CSS', group: 'code', logo: '/logos/icon-css3.svg' },
    { name: 'JavaScript', group: 'code', logo: '/logos/icon-javascript.svg' },
    { name: 'React', group: 'code', logo: '/logos/icon-react.svg' },
    { name: 'TypeScript', group: 'code', logo: '/logos/icon-typescript.svg' },
  ] satisfies Tool[],

  // end kosong = masih berjalan (tampil "sekarang" / "present")
  experience: [
    { role: 'Head of Communications', org: 'Student Executive Board, Faculty of Engineering & Science', start: '2025', end: '2026' },
    { role: 'Photo & Video Intern', org: 'UMP Public Relations & Protocol Bureau', start: '2025', end: '2026' },
    { role: 'Communications Staff', org: 'Student Executive Board, Faculty of Engineering & Science', start: '2024', end: '2025' },
    { role: 'Secretary', org: 'Informatics Engineering Student Association', start: '2024', end: '2025' },
    { role: 'Publication, Documentation & Decoration Staff', org: 'First Time in Campus (PKKMB) 2024', start: '2024' , end: '2024' },
  ] as { role: string; org: string; start: string; end?: string }[],
  education: { degree: "Bachelor's in Informatics Engineering", school: 'Universitas Muhammadiyah Purwokerto', start: '2023' },

  music: {
    title: 'Bye',
    artist: 'Ariana Grande',
    // ID video YouTube: bagian setelah "v=" di link youtube.com/watch?v=XXXXXXXXXXX
    youtubeId: 'PlaiDnJyabE',
  },
  // Catatan: musik di meja 3D (AirPods) ada di src/desk/music.ts — 5 lagu instrumental.
}
