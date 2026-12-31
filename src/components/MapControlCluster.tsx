import { IconHome, IconMinus, IconNorthNeedle, IconPlus } from './Icons';

interface MapControlClusterProps {
  compass: number;
  ortho: boolean;
  inclination: number;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onReset: () => void;
  onCompass: () => void;
  onToggleOrtho: () => void;
  onInclination: (val: number) => void;
}

export default function MapControlCluster({
  compass,
  ortho,
  inclination,
  onZoomIn,
  onZoomOut,
  onReset,
  onCompass,
  onToggleOrtho,
  onInclination,
}: MapControlClusterProps) {
  return (
    <div className="map-controls" aria-label="Map camera controls">
      <button type="button" aria-label="Zoom in" title="Zoom in" onClick={onZoomIn}>
        <IconPlus size={18} />
      </button>
      <button type="button" aria-label="Zoom out" title="Zoom out" onClick={onZoomOut}>
        <IconMinus size={18} />
      </button>
      <button type="button" aria-label="Reset view (home)" title="Home — miniature overview" onClick={onReset}>
        <IconHome size={18} />
      </button>
      <button
        type="button"
        className="compass"
        aria-label={`Compass ${Math.round(compass)} degrees`}
        title="Compass — reset north-up miniature"
        onClick={onCompass}
      >
        <span style={{ transform: `rotate(${-compass}deg)` }}><IconNorthNeedle size={13} /></span>
        <small>N</small>
      </button>
      <button
        type="button"
        aria-pressed={ortho}
        className={`ortho-btn${ortho ? ' active' : ''}`}
        title="Orthographic miniature overview"
        onClick={onToggleOrtho}
      >
        Ortho
      </button>
      <label className="inclination" title="Camera inclination">
        <span>Tilt</span>
        <input
          type="range"
          min={0.3}
          max={1.38}
          step={0.02}
          value={inclination}
          aria-label="Camera inclination"
          onChange={(e) => onInclination(Number(e.target.value))}
        />
      </label>
    </div>
  );
}
