interface LoadingOverlayProps {
  progress: number;
}

export default function LoadingOverlay({ progress }: LoadingOverlayProps) {
  const pct = Math.max(0, Math.min(100, Math.round(progress)));
  return (
    <div
      className="v6-loading"
      role="status"
      aria-live="polite"
      aria-label={`Loading real campus from OpenStreetMap, ${pct} percent`}
    >
      <div className="v6-loading-card">
        <div className="v6-loading-badge">AmritaVerse AI · v6.0</div>
        <h1>Loading Campus World</h1>
        <p>Fetching verified OpenStreetMap footprints, roads &amp; terrain…</p>
        <div className="v6-loading-track">
          <div className="v6-loading-fill" style={{ width: `${pct}%` }} />
        </div>
        <span className="v6-loading-pct">{pct}%</span>
      </div>
    </div>
  );
}
