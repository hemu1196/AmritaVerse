import { WALK_CAM_LABELS, type WalkCameraMode } from '../simulation/playerAvatar';
import { IconNorthNeedle } from './Icons';

interface WalkHudProps {
  destinationName: string | null;
  distanceM: number | null;
  etaText: string | null;
  compassDeg: number;
  walkCamMode: WalkCameraMode;
  sprint: boolean;
  paused: boolean;
  nearestBuilding: { id: string; name: string; distanceM: number } | null;
  onCycleCam: () => void;
  onToggleSprint: () => void;
  onInteract: (buildingId: string) => void;
  onTogglePause: () => void;
  onReset: () => void;
  onExit: () => void;
  onJump: () => void;
}

export default function WalkHud({
  destinationName,
  distanceM,
  etaText,
  compassDeg,
  walkCamMode,
  sprint,
  paused,
  nearestBuilding,
  onCycleCam,
  onToggleSprint,
  onInteract,
  onTogglePause,
  onReset,
  onExit,
  onJump,
}: WalkHudProps) {
  return (
    <div className="sim-hud walk-hud" aria-label="Walk mode HUD">
      {/* Top-Left: Destination & ETA */}
      <div className="hud-card hud-tl">
        <span className="hud-eyebrow">Walking Mode</span>
        <strong>{destinationName ?? 'Free campus exploration'}</strong>
        {distanceM !== null ? (
          <small>{distanceM >= 1000 ? `${(distanceM / 1000).toFixed(2)} km` : `${Math.round(distanceM)} m`}{etaText ? ` · ${etaText}` : ''}</small>
        ) : (
          <small>WASD / Joystick · Shift Run · C Camera</small>
        )}
      </div>

      {/* Top-Right: Compass + Camera perspective */}
      <div className="hud-card hud-tr">
        <div className="hud-compass" title={`Heading ${Math.round(compassDeg)}°`}>
          <span style={{ display: 'inline-flex', transform: `rotate(${-compassDeg}deg)` }}>
            <IconNorthNeedle size={14} />
          </span>
          <span>{Math.round(compassDeg)}°</span>
        </div>
        <button type="button" className="hud-pill" onClick={onCycleCam} aria-label="Switch walk camera">
          {WALK_CAM_LABELS[walkCamMode]}
        </button>
      </div>

      {/* Contextual building proximity prompt */}
      {nearestBuilding && (
        <button
          type="button"
          className="hud-interact-banner"
          onClick={() => onInteract(nearestBuilding.id)}
        >
          <span className="hud-key">E</span>
          <span>Inspect {nearestBuilding.name}</span>
          <small>{nearestBuilding.distanceM} m</small>
        </button>
      )}

      {/* Bottom-Right action cluster */}
      <div className="hud-br">
        <button
          type="button"
          className={`hud-btn${sprint ? ' active' : ''}`}
          aria-pressed={sprint}
          onClick={onToggleSprint}
        >
          {sprint ? 'Running' : 'Walk / Run'}
        </button>
        <button type="button" className="hud-btn" onClick={onJump}>Jump</button>
        <button type="button" className="hud-btn" onClick={onTogglePause}>
          {paused ? 'Resume' : 'Pause'}
        </button>
        <button type="button" className="hud-btn" onClick={onReset}>Reset</button>
        <button type="button" className="hud-btn primary" onClick={onExit}>Exit Walk</button>
      </div>
    </div>
  );
}
