import { useVoz } from '../lib/voz'

export const TABS = [
  { id: 'mapa', emoji: '🗺️', label: 'Mapa' },
  { id: 'lista', emoji: '🔎', label: 'Explorar' },
  { id: 'diario', emoji: '📖', label: 'Diário' },
  { id: 'trofeus', emoji: '🏆', label: 'Conquistas' },
  { id: 'nos', emoji: '💑', label: 'Nós' },
]

export default function BottomNav({ tab, onChange }) {
  const dizer = useVoz()

  // "Nós" é a única aba que depende de quantas pessoas há — as outras
  // são o que são para qualquer um. A troca acontece aqui, e não no
  // TABS, porque TABS é constante de módulo e não enxerga contexto.
  const comVoz = (t) =>
    t.id === 'nos'
      ? { ...t, emoji: dizer('👤', '💑'), label: dizer('Perfil', 'Nós') }
      : t

  return (
    <nav className="bottom-nav">
      {TABS.map(comVoz).map((t) => (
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
