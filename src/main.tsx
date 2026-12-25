import { StrictMode, Suspense, lazy } from 'react'
import { createRoot } from 'react-dom/client'
import { usePath } from './router'
import { installCactusCursor } from './cactusCursor'
import './cactusCursor.css'

installCactusCursor()

// Versi lama (liquid glass) masih ada di App.tsx.
// Untuk kembali: ganti isi Root dengan <App /> dan import './index.css' + App dari './App.tsx'.
const DeskApp = lazy(() => import('./desk/DeskApp.tsx'))
const ProjectsPage = lazy(() => import('./proyek/ProjectsPage.tsx'))

function Root() {
  const path = usePath()
  return <Suspense fallback={null}>{path.startsWith('/projects') || path.startsWith('/proyek') ? <ProjectsPage /> : <DeskApp />}</Suspense>
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Root />
  </StrictMode>,
)
