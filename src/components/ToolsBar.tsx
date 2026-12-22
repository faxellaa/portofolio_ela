import type { CSSProperties } from 'react'
import { usePrefs } from '../lib/prefs'
import { profile, type Tool } from '../data/profile'
import { brandIcons } from '../data/brandIcons'
import { Reveal } from './Reveal'

function ToolLogo({ tool }: { tool: Tool }) {
  if (tool.logo) return <img className="tool-img" src={tool.logo} alt="" loading="lazy" />
  if (tool.icon) {
    return (
      <svg className="tool-svg" viewBox="0 0 24 24" aria-hidden="true">
        <path d={brandIcons[tool.icon].path} />
      </svg>
    )
  }
  return <span className="tool-initial" aria-hidden="true">{tool.name.charAt(0)}</span>
}

function brandColor(tool: Tool) {
  const hex = tool.icon ? brandIcons[tool.icon].hex : undefined
  return hex && hex !== '#000000' ? hex : 'var(--ink)'
}

export function ToolsBar() {
  const { t } = usePrefs()
  return (
    <section className="container tools-section" aria-labelledby="tools-title">
      <Reveal className="tools glass">
        <div className="tools-head">
          <h2 id="tools-title" className="serif tools-label">{t.tools}</h2>
          <p className="muted small">{t.toolsSub}</p>
        </div>
        <ul className="tool-grid">
          {profile.tools.map((tool, i) => (
            <li
              key={tool.name}
              className={`tool ${tool.app ? 'is-app' : ''}`}
              style={{ '--brand': brandColor(tool), animationDelay: `${i * 50}ms` } as CSSProperties}
            >
              <span className="tool-icon"><ToolLogo tool={tool} /></span>
              <span className="tool-name">{tool.name}</span>
              <span className="tool-group">{t.toolGroups[tool.group]}</span>
            </li>
          ))}
        </ul>
      </Reveal>
    </section>
  )
}
