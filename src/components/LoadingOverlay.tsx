export interface LoadingOverlayProps {
  progress: number;
  visible?: boolean;
}

export function loadingStage(progress: number): string {
  const pct = Math.max(0, Math.min(100, Math.round(progress)));
  if (pct >= 100) return 'Campus ready.';
  if (pct < 25) return 'Loading campus data...';
  if (pct < 50) return 'Preparing terrain...';
  if (pct < 78) return 'Loading architectural models...';
  return 'Initializing navigation...';
}

export default function LoadingOverlay({ progress, visible = true }: LoadingOverlayProps) {
  const pct = Math.max(0, Math.min(100, Math.round(progress)));
  const stage = loadingStage(pct);

  return (
    <div
      className={`av-loader${visible ? '' : ' av-loader--leaving'}`}
      role="status"
      aria-live="polite"
      aria-hidden={!visible}
      aria-label={`AmritaVerse loading — ${stage} ${pct} percent`}
    >
      {/* Blurred ambient photo fill for tall portrait devices (never stretches main photo) */}
      <img
        src="images/loading-hero-ambient.webp"
        alt=""
        aria-hidden="true"
        className="av-loader__ambient"
      />

      {/* Sharp, un-stretched hero campus photograph (AB-1 & Saraswati statue) */}
      <picture className="av-loader__picture">
        <source media="(max-aspect-ratio: 4/3)" srcSet="images/loading-hero-tablet.webp" type="image/webp" />
        <img
          src="images/loading-hero-wide.webp"
          alt="Amrita Vishwa Vidyapeetham Coimbatore Academic Block I and Saraswati statue"
          className="av-loader__photo"
        />
      </picture>

      {/* Subtle midnight-navy atmospheric gradient preserving the building & statue clarity */}
      <div className="av-loader__vignette" aria-hidden="true" />

      {/* Minimal top-left / top-center brand badge (subtle, never covers building) */}
      <header className="av-loader__top">
        <span className="av-loader__tagline">Explore. Navigate. Experience.</span>
      </header>

      {/* Lower cinematic content anchored in the dark asphalt foreground below the statue */}
      <main className="av-loader__content">
        <h1 className="av-loader__title">
          <span className="av-loader__title-white">Amrita</span>
          <span className="av-loader__title-blue">Verse</span>
        </h1>
        <p className="av-loader__subtitle">An Immersive 3D Campus Experience</p>
        <p className="av-loader__desc">
          Discover Amrita Coimbatore through interactive 3D exploration, intelligent navigation and virtual campus tours.
        </p>

        <div className="av-loader__progress">
          <div className="av-loader__meta">
            <span className="av-loader__stage">{stage}</span>
            <span className="av-loader__pct">{pct}%</span>
          </div>
          <div
            className="av-loader__track"
            role="progressbar"
            aria-valuenow={pct}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuetext={`${stage} ${pct}%`}
          >
            <div className="av-loader__fill" style={{ width: `${pct}%` }} />
          </div>
        </div>

        <footer className="av-loader__footer">
          An independent student project &middot; Developed by Hemachandra Pinjala.
        </footer>
      </main>
    </div>
  );
}
