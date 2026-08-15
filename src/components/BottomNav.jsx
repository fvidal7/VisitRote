export const TABS = [
  { id: 'mapa', emoji: '🗺️', label: 'Mapa' },
  { id: 'lista', emoji: '🔎', label: 'Explorar' },
  { id: 'diario', emoji: '📖', label: 'Diário' },
  { id: 'trofeus', emoji: '🏆', label: 'Troféus' },
  { id: 'nos', emoji: '💑', label: 'Nós' },
]

export default function BottomNav({ tab, onChange }) {
  return (
    <nav className="bottom-nav">
      {TABS.map((t) => (
        <button
          key={t.id}
          className={tab === t.id ? 'nav-btn active' : 'nav-btn'}
          aria-label={t.label}
          aria-current={tab === t.id ? 'page' : undefined}
          onClick={() => onChange(t.id)}
        >
          <span className="nav-emoji">{t.emoji}</span>
          <span className="nav-label">{t.label}</span>
        </button>
      ))}
    </nav>
  )
}
