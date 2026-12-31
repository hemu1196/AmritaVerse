import { IconCompass, IconRoute, IconSearch, IconSparkles } from './Icons';

export type MobileTab = 'explore' | 'routes' | 'tours' | 'ai';

interface MobileBottomNavProps {
  activeTab: MobileTab;
  onSelect: (tab: MobileTab) => void;
}

const ITEMS: { id: MobileTab; label: string; Icon: typeof IconSearch }[] = [
  { id: 'explore', label: 'Explore', Icon: IconSearch },
  { id: 'routes', label: 'Routes', Icon: IconRoute },
  { id: 'tours', label: 'Tours', Icon: IconCompass },
  { id: 'ai', label: 'AI', Icon: IconSparkles },
];

export default function MobileBottomNav({ activeTab, onSelect }: MobileBottomNavProps) {
  return (
    <nav className="mobile-bottom-nav" aria-label="Primary campus navigation">
      {ITEMS.map(({ id, label, Icon }) => (
        <button
          key={id}
          type="button"
          className={activeTab === id ? 'active' : ''}
          aria-pressed={activeTab === id}
          onClick={() => onSelect(id)}
        >
          <span className="nav-ico" aria-hidden="true"><Icon size={19} /></span>
          <span>{label}</span>
        </button>
      ))}
    </nav>
  );
}
