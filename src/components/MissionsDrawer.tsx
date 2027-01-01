import { ACHIEVEMENTS, CAMPUS_MISSIONS, unlockedAchievements } from '../data/missions';

interface MissionsDrawerProps {
  open: boolean;
  completedIds: string[];
  usedGreenVehicle: boolean;
  onClose: () => void;
  onLocateMission: (missionId: string) => void;
  onReset: () => void;
}

export default function MissionsDrawer({
  open,
  completedIds,
  usedGreenVehicle,
  onClose,
  onLocateMission,
  onReset,
}: MissionsDrawerProps) {
  if (!open) return null;
  const badges = unlockedAchievements(completedIds, usedGreenVehicle);
  const pct = Math.round((completedIds.length / CAMPUS_MISSIONS.length) * 100);

  return (
    <section className="missions-drawer card" role="dialog" aria-label="Campus exploration missions">
      <div className="tour-head">
        <strong>Campus Missions</strong>
        <span>{completedIds.length} / {CAMPUS_MISSIONS.length} ({pct}%)</span>
        <button type="button" onClick={onClose} aria-label="Close missions">×</button>
      </div>
      <div className="onb-bar" style={{ margin: '0.35rem 0 0.65rem' }}>
        <span style={{ width: `${pct}%` }} />
      </div>
      <ul className="missions-list">
        {CAMPUS_MISSIONS.map((m) => {
          const done = completedIds.includes(m.id);
          return (
            <li key={m.id} className={done ? 'mission-item done' : 'mission-item'}>
              <div>
                <strong>{done ? '✓ ' : ''}{m.title}</strong>
                <small>{m.hint}</small>
              </div>
              <button type="button" onClick={() => onLocateMission(m.id)}>
                {done ? 'View' : 'Go'}
              </button>
            </li>
          );
        })}
      </ul>
      <div className="missions-badges">
        <h3>Achievements ({badges.length}/{ACHIEVEMENTS.length})</h3>
        <div className="chips">
          {ACHIEVEMENTS.map((a) => (
            <span
              key={a.id}
              className={`chip${badges.includes(a.id) ? ' active' : ''}`}
              title={a.requirement}
            >
              {badges.includes(a.id) ? '★ ' : ''}{a.title}
            </span>
          ))}
        </div>
      </div>
      <div className="row wrap">
        <button type="button" onClick={onReset}>Reset progress</button>
        <button type="button" className="primary" onClick={onClose}>Done</button>
      </div>
    </section>
  );
}
