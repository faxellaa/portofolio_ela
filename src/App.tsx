import { PrefsProvider } from './lib/prefs'
import { Navbar } from './components/Navbar'
import { Hero } from './components/Hero'
import { ToolsBar } from './components/ToolsBar'
import { Works } from './components/Works'
import { About, Contact, Footer, Services } from './components/Sections'

function Background() {
  return (
    <div className="bg" aria-hidden="true">
      <span className="blob blob-blue b-1" />
      <span className="blob blob-yellow b-2" />
      <span className="blob blob-blue b-3" />
      <span className="blob blob-yellow b-4" />
    </div>
  )
}

export default function App() {
  return (
    <PrefsProvider>
      <Background />
      <Navbar />
      <main>
        <Hero />
        <ToolsBar />
        <Works />
        <Services />
        <About />
        <Contact />
      </main>
      <Footer />
    </PrefsProvider>
  )
}
