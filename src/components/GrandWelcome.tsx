import { useState } from 'react';
import {
  IconBuilding, IconCompass, IconRoute, IconSparkles, IconSun,
} from './Icons';

export const WELCOME_STORAGE_KEY = 'av-welcome-done';

export type ExperienceId = 'aerial' | 'walk' | 'drive' | 'tours' | 'xr' | 'learning';

export interface ShowcaseFeature {
  id: string;
  label: string;
  short: string;
  status: 'live' | 'preview';
}

/** Verified capabilities currently implemented in AmritaVerse v12. */
export const SHOWCASE_FEATURES: readonly ShowcaseFeature[] = [
  { id: 'twin', label: '3D Campus Digital Twin', short: 'Authorized architecture & terrain', status: 'live' },
  { id: 'map2d', label: 'Interactive 2D Map', short: 'Real OSM streets & pins', status: 'live' },
  { id: 'aerial', label: 'Cinematic Aerial', short: '360° orbit & fly-to', status: 'live' },
  { id: 'walk', label: 'Student Walking Sim', short: 'Animated avatar & 3 cams', status: 'live' },
  { id: 'drive', label: 'Vehicle Driving Sim', short: '6 vehicles & real physics', status: 'live' },
  { id: 'ai', label: 'AI Campus Guide', short: 'On-device EN / TE / TA', status: 'live' },
  { id: 'ar', label: 'AR Exploration', short: 'WebXR tabletop preview', status: 'preview' },
  { id: 'vr', label: 'VR Viewpoints', short: 'Head-tracked preview', status: 'preview' },
  { id: 'tours', label: 'Interactive Tours', short: 'Arrival, guided & themed', status: 'live' },
  { id: 'missions', label: 'Missions & Badges', short: '6 campus quests & 4 badges', status: 'live' },
  { id: 'env', label: 'Weather & Lighting', short: 'Morning, Afternoon, Evening, Rainy', status: 'live' },
  { id: 'life', label: 'Living Campus', short: 'Simulated students & train', status: 'live' },
  { id: 'eco', label: 'Eco Transport', short: 'EV sedan, shuttle, e-scooter & bike', status: 'live' },
  { id: 'edu', label: 'Learning Hub', short: 'Photo compare & guided tutorial', status: 'live' },
];

export const EXPERIENCE_OPTIONS: readonly { id: ExperienceId; label: string; desc: string }[] = [
  { id: 'aerial', label: 'Aerial Explorer', desc: 'Fly 360° over campus' },
  { id: 'walk', label: 'Walk Campus', desc: 'Student avatar & paths' },
  { id: 'drive', label: 'Drive Campus', desc: '6 vehicles & pedals' },
  { id: 'tours', label: 'Guided Tours', desc: 'Curated landmark tour' },
  { id: 'xr', label: 'AR / VR', desc: 'WebXR device preview' },
  { id: 'learning', label: 'Learning Hub', desc: 'Interactive 10-step guide' },
];

export function isWelcomeDone(storage: Pick<Storage, 'getItem'> | undefined = globalThis.localStorage): boolean {
  try { return storage?.getItem(WELCOME_STORAGE_KEY) === '1'; } catch { return false; }
}

export function markWelcomeDone(storage: Pick<Storage, 'setItem'> | undefined = globalThis.localStorage): void {
  try { storage?.setItem(WELCOME_STORAGE_KEY, '1'); } catch { /* ignore */ }
}

interface GrandWelcomeProps {
  open: boolean;
  onBegin: () => void;
  onSkip: () => void;
  onSelectExperience: (id: ExperienceId) => void;
}

export default function GrandWelcome({ open, onBegin, onSkip, onSelectExperience }: GrandWelcomeProps) {
  const [showFeatures, setShowFeatures] = useState(false);
  if (!open) return null;

  const iconFor = (id: ExperienceId) => {
    if (id === 'aerial') return <IconCompass size={16} />;
    if (id === 'walk') return <IconRoute size={16} />;
    if (id === 'drive') return <IconSun size={16} />;
    if (id === 'tours') return <IconBuilding size={16} />;
    return <IconSparkles size={16} />;
  };

  return (
    <div className="gw-overlay" role="dialog" aria-modal="true" aria-label="Welcome to AmritaVerse">
      <img src="images/loading-hero-ambient.webp" alt="" aria-hidden="true" className="gw-ambient" />
      <picture className="gw-picture">
        <source media="(max-aspect-ratio: 4/3)" srcSet="images/loading-hero-tablet.webp" type="image/webp" />
        <img
          src="images/loading-hero-wide.webp"
          alt="Amrita Vishwa Vidyapeetham Coimbatore Academic Block I and Saraswati statue"
          className="gw-photo"
        />
      </picture>
      <div className="gw-vignette" aria-hidden="true" />

      <div className="gw-inner">
        <header className="gw-top">
          <span className="gw-brand-mark">
            <strong>Amrita</strong><span className="gw-accent">Verse</span>
          </span>
          <button type="button" className="gw-skip" onClick={() => { markWelcomeDone(); onSkip(); }}>
            Skip Introduction
          </button>
        </header>

        <main className="gw-main">
          {!showFeatures ? (
            <div className="gw-hero">
              <p className="gw-eyebrow">Explore Your Campus Beyond Reality</p>
              <h1>Welcome to AmritaVerse</h1>
              <p className="gw-sub">Your Campus. Your Journey.</p>
              <p className="gw-desc">
                Experience Amrita Vishwa Vidyapeetham, Coimbatore through an immersive 3D digital
                twin featuring interactive campus navigation, realistic simulations, intelligent
                assistance and immersive technology.
              </p>

              <div className="gw-cta-row">
                <button
                  type="button"
                  className="gw-primary"
                  onClick={() => { markWelcomeDone(); onBegin(); }}
                >
                  Begin Your Journey
                </button>
                <button
                  type="button"
                  className="gw-secondary"
                  onClick={() => setShowFeatures(true)}
                >
                  Explore Features
                </button>
              </div>

              <div className="gw-exp-strip" role="group" aria-label="Choose starting experience">
                {EXPERIENCE_OPTIONS.map((exp) => (
                  <button
                    key={exp.id}
                    type="button"
                    className="gw-exp-btn"
                    onClick={() => { markWelcomeDone(); onSelectExperience(exp.id); }}
                  >
                    <span className="gw-exp-ico">{iconFor(exp.id)}</span>
                    <span>
                      <strong>{exp.label}</strong>
                      <small>{exp.desc}</small>
                    </span>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="gw-showcase">
              <div className="gw-showcase-head">
                <div>
                  <p className="gw-eyebrow">Feature Showcase</p>
                  <h2>One Campus. Endless Experiences.</h2>
                </div>
                <button type="button" className="gw-secondary" onClick={() => setShowFeatures(false)}>
                  Back
                </button>
              </div>
              <div className="gw-feature-grid">
                {SHOWCASE_FEATURES.map((f) => (
                  <div key={f.id} className="gw-feature-card">
                    <strong>
                      {f.label}
                      {f.status === 'preview' && <span className="gw-preview-tag">Preview</span>}
                    </strong>
                    <small>{f.short}</small>
                  </div>
                ))}
              </div>
              <div className="gw-cta-row">
                <button
                  type="button"
                  className="gw-primary"
                  onClick={() => { markWelcomeDone(); onBegin(); }}
                >
                  Begin Your Journey
                </button>
              </div>
            </div>
          )}
        </main>

        <footer className="gw-footer">
          <span>
            Designed &amp; Developed by <strong>Hemachandra Pinjala</strong> · B.Tech Computer Science &amp; Engineering · Amrita Vishwa Vidyapeetham · 2024–2028
          </span>
          <small>Independent student project · Not an official university platform</small>
        </footer>
      </div>
    </div>
  );
}
