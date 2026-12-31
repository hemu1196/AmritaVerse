export type MobileTab = 'explore' | 'routes' | 'tours' | 'ai';

interface MobileBottomNavProps {
  activeTab: MobileTab;
  onSelect: (tab: MobileTab) => void;
}

const ITEMS: { id: MobileTab; label: string; icon: string }[] = [
  { id: 'explore', label: 'Explore', icon: '⌕' },
  { id: 'routes', label: 'Routes', icon: '⤳' },
  { id: 'tours', label: 'Tours', icon: '◎' },
  { id: 'ai', label: 'AI', icon: '✦' },
];

export default function MobileBottomNav({ activeTab, onSelect }: MobileBottomNavProps) {
  return (
    <nav className="mobile-bottom-nav" aria-label="Primary campus navigation">
      {ITEMS.map((item) => (
        <button
          key={item.id}
          type="button"
          className={activeTab === item.id ? 'active' : ''}
          aria-pressed={activeTab === item.id}
          onClick={() => onSelect(item.id)}
        >
          <span className="nav-ico" aria-hidden="true">{item.icon}</span>
          <span>{item.label}</span>
        </button>
      ))}
    </nav>
  );
}
