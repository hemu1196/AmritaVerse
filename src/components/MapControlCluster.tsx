import { IconHome, IconMaximize, IconMinus, IconNorthNeedle, IconPlus } from './Icons';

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
  onFullscreen?: () => void;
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
  onFullscreen,
}: MapControlClusterProps) {
  return (
    <div className="map-controls" aria-label="Map camera controls">
      <button type="button" aria-label="Zoom in" title="Zoom in" onClick={onZoomIn}>
        <IconPlus size={17} />
      </button>
      <button type="button" aria-label="Zoom out" title="Zoom out" onClick={onZoomOut}>
        <IconMinus size={17} />
      </button>
      <button type="button" aria-label="Reset view (home)" title="Home — campus overview" onClick={onReset}>
        <IconHome size={17} />
      </button>
      <button
        type="button"
        className="compass"
        aria-label={`Compass ${Math.round(compass)} degrees`}
        title="Compass — reset north-up view"
        onClick={onCompass}
      >
        <span style={{ transform: `rotate(${-compass}deg)` }}><IconNorthNeedle size={13} /></span>
        <small>N</small>
      </button>
      <button
        type="button"
        aria-pressed={ortho}
        className={`ortho-btn${ortho ? ' active' : ''}`}
        title="Orthographic overview"
        onClick={onToggleOrtho}
      >
        Ortho
      </button>
      {onFullscreen && (
        <button
          type="button"
          className="fs-btn"
          aria-label="Toggle fullscreen"
          title="Fullscreen"
          onClick={onFullscreen}
        >
          <IconMaximize size={16} />
        </button>
      )}
      <label className="inclination" title="Camera tilt">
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
