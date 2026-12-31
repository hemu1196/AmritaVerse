interface LoadingOverlayProps {
  progress: number;
}

function stageLabel(pct: number): string {
  if (pct < 30) return 'Loading campus data (OpenStreetMap / snapshot)…';
  if (pct < 65) return 'Initializing terrain, roads & perimeter…';
  if (pct < 88) return 'Loading architectural & GLB models…';
  return 'Preparing interactive controls…';
}

export default function LoadingOverlay({ progress }: LoadingOverlayProps) {
  const pct = Math.max(0, Math.min(100, Math.round(progress)));
  return (
    <div
      className="v6-loading"
      role="status"
      aria-live="polite"
      aria-label={`Loading AmritaVerse campus, ${pct} percent`}
    >
      <div className="v6-loading-card">
        <div className="v6-loading-badge">AmritaVerse AI · v6.1</div>
        <h1>Loading Campus World</h1>
        <p>{stageLabel(pct)}</p>
        <div className="v6-loading-track">
          <div className="v6-loading-fill" style={{ width: `${pct}%` }} />
        </div>
        <span className="v6-loading-pct">{pct}%</span>
        <p className="v6-loading-note">OSM footprints &amp; roads · heights partly estimated (not survey data)</p>
      </div>
    </div>
  );
}
