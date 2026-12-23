// Tambah karya baru cukup dengan menambah satu objek di daftar ini.
// Gambar disimpan di folder public/images/web (hasil kompres, jpg lebih ringan dari png).
// Satu kartu = satu jenis karya, isinya boleh beberapa desain.

export type Category = 'apparel' | 'event' | 'publication' | 'social' | 'digital' | 'app'

export type Work = {
  id: string
  title: string
  category: Category
  year: string
  images?: string[] // gambar pertama jadi sampul; sisanya tampil saat kartu dibuka
  stack?: boolean // sampul menumpuk beberapa gambar panjang (banner, gelang)
  bg: string // warna latar saat gambar dimuat atau untuk gambar transparan
  fit?: 'cover' | 'contain'
  position?: string
  link?: string
  desc: { id: string; en: string }
}

export const works: Work[] = [
  {
    id: 'island-notch',
    title: 'Island Notch',
    category: 'app',
    year: '2026',
    images: ['/images/web/app-islandnotch.jpg'],
    bg: '#E9DDF7',
    desc: {
      id: 'Aplikasi macOS yang mengubah notch MacBook jadi Dynamic Island: lirik lagu dari Spotify, YouTube & Apple Music, plus info panggilan. Logo dan desainnya juga aku buat sendiri.',
      en: "A macOS app that turns the MacBook notch into a Dynamic Island: live lyrics from Spotify, YouTube & Apple Music, plus call alerts. I designed the logo and UI myself.",
    },
  },
  {
    id: 'gaulin',
    title: 'Gaulin',
    category: 'app',
    year: '2026',
    images: ['/images/web/app-gaulin.jpg'],
    bg: '#B7D2FA',
    desc: {
      id: 'Teman belajar English berbentuk hewan peliharaan lucu yang ngobrol pakai bahasa gaul campur English, lewat chat & voice note. Ada 5 level, koreksi grammar yang santai, dan penerjemah bahasa gaul.',
      en: 'An English-learning buddy: a cute pet that chats in Indonesian slang mixed with English, by text and voice. Five levels, casual grammar fixes, and a slang translator.',
    },
  },
  {
    id: 'ftc-tee',
    title: 'First Time in Campus Tee',
    category: 'apparel',
    year: '2024',
    images: ['/images/web/ftc-navy.jpg', '/images/web/ftc-white.jpg'],
    bg: '#7E9FD3',
    desc: { id: 'Lettering bubble untuk kaos mahasiswa baru, dalam dua warna.', en: 'Bubble lettering for the freshman tee, in two colorways.' },
  },
  {
    id: 'lanyard',
    title: 'Lanyard Designs',
    category: 'apparel',
    year: '2025',
    images: [1, 2, 3, 4, 5, 6].map((n) => `/images/web/lanyard-${n}.jpg`),
    bg: '#3A8ECB',
    position: 'center 20%',
    desc: { id: 'Enam desain lanyard untuk magang Humas dan KKN, lengkap dengan ukuran cetak.', en: 'Six lanyard designs for the PR internship and community service, with print sizing.' },
  },
  {
    id: 'gelang-konser',
    title: 'Inauguration Night Wristbands',
    category: 'event',
    year: '2024',
    images: ['/images/web/gelang-1.jpg', '/images/web/gelang-2.jpg', '/images/web/gelang-3.jpg'],
    stack: true,
    bg: '#5B2A86',
    desc: { id: 'Tiga varian tema gelang untuk konser penutupan FTC.', en: 'Three wristband theme variants for the FTC closing concert.' },
  },
  {
    id: 'fikih',
    title: 'Fikih Praktis Book Cover',
    category: 'publication',
    year: '2025',
    images: ['/images/web/fikih-mockup.jpg', '/images/web/fikih-depan.jpg', '/images/web/fikih-belakang.jpg', '/images/web/fikih-punggung.jpg'],
    bg: '#DCE8E0',
    desc: { id: 'Cover depan, belakang, punggung, dan mockup buku untuk Madina Institute.', en: 'Front, back, spine, and book mockup for Madina Institute.' },
  },
  {
    id: 'feed-instagram',
    title: 'Instagram Feed',
    category: 'social',
    year: '2024',
    images: ['/images/web/feed-sukses.jpg', '/images/web/feed-hariayah-1.jpg', '/images/web/feed-hariayah-2.jpg', '/images/web/feed-korma.jpg', '/images/web/feed-livereport.jpg'],
    bg: '#FFFFFF',
    position: 'top',
    desc: { id: 'Konten media sosial BEM FTS dan FTC: ucapan, poster peringatan, dan template live report.', en: 'Social content for the student board and FTC: congratulations, commemorative posters, and a live report template.' },
  },
  {
    id: 'workshirt',
    title: 'Workshirt TI 23',
    category: 'apparel',
    year: '2025',
    images: ['/images/web/workshirt.jpg'],
    bg: '#4B2D73',
    position: 'top',
    desc: { id: 'Poster pre-order lengkap dengan tabel ukuran dua potongan.', en: 'Pre-order poster with size charts for two cuts.' },
  },
  {
    id: 'funrun',
    title: 'Atlas Fun Run',
    category: 'event',
    year: '2025',
    images: ['/images/web/funrun-backdrop.jpg', '/images/web/funrun-finish.jpg'],
    stack: true,
    bg: '#2A7FE0',
    desc: { id: 'Backdrop sponsor dan gapura finish selebar 7,2 m.', en: 'Sponsor backdrop and a 7.2 m finish arch.' },
  },
  {
    id: 'pdh',
    title: 'Informatics Association Uniform',
    category: 'apparel',
    year: '2025',
    images: ['/images/web/pdh-1.jpg', '/images/web/pdh-size.jpg'],
    bg: '#FFFFFF',
    fit: 'contain',
    desc: { id: 'Desain seragam dengan panduan letak emblem dan tabel ukuran.', en: 'Uniform design with emblem placement and size chart.' },
  },
  {
    id: 'header-event',
    title: 'Campus Event Headers',
    category: 'event',
    year: '2025',
    images: ['/images/web/header-itsport.jpg', '/images/web/header-nitro.jpg', '/images/web/header-rakerwil.jpg'],
    stack: true,
    bg: '#160F3A',
    desc: { id: 'Banner ilustrasi 3D bertema teknologi untuk IT Sport, Nitro, dan Rakerwil.', en: '3D-illustrated tech banners for IT Sport, Nitro, and Rakerwil.' },
  },
  {
    id: 'web-smp',
    title: 'SMP Muhammadiyah Kembaran Website',
    category: 'digital',
    year: '2026',
    bg: '#A9D6F5',
    images: ['/images/web/web-smp.jpg'],
    link: 'https://smpmk.online/',
    desc: { id: 'Website profil sekolah, dirancang dan dibangun sendiri.', en: 'A school profile website, designed and built end to end.' },
  },
]
