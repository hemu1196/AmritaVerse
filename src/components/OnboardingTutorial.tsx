import { useEffect, useState } from 'react';

export const ONBOARDING_STORAGE_KEY = 'av-onboarding-done';

export interface OnboardingLesson {
  id: string;
  title: string;
  body: string;
  selector?: string;
}

export const ONBOARDING_LESSONS: readonly OnboardingLesson[] = [
  { id: 'welcome', title: 'Welcome to AmritaVerse', body: 'Explore Amrita Vishwa Vidyapeetham Coimbatore in interactive 3D with verified footprints, living scenery, and smart navigation.' },
  { id: 'orbit', title: 'Rotate, Zoom & Explore', body: 'Drag to orbit, scroll or pinch to zoom, and use the directional pad or arrow keys to move around campus.', selector: '.map-controls' },
  { id: 'view', title: 'Switch 2D & 3D Maps', body: 'Toggle cleanly between the 3D campus world and the interactive 2D geographic overview.', selector: '[aria-label="View"]' },
  { id: 'modes', title: 'Aerial, Walk & Drive', body: 'Fly overhead in Aerial mode, explore roads in first-person Walk mode, or cruise campus lanes in Drive mode.', selector: '[aria-label="Camera mode"]' },
  { id: 'search', title: 'Search Places & Hostels', body: 'Open Search to find academic blocks, hostels, canteens, sports grounds, and landmarks with instant camera focus.', selector: '.panel-toggle' },
  { id: 'select', title: 'Select Any Building', body: 'Click or tap any building to open its contextual info card, distance estimate, favorites, and directions.' },
  { id: 'routes', title: 'Plan Campus Routes', body: 'Pick a start and destination inside the Search drawer to highlight walking or driving routes along real roads.', selector: '.panel-toggle' },
  { id: 'env', title: 'Change Environment Modes', body: 'Switch between Morning, Afternoon, Evening, and Rainy scenes with dynamic sunlight, shadows, and rain.', selector: '.env-picker' },
  { id: 'ai', title: 'Ask the AI Campus Assistant', body: 'Ask questions like “Where is AB 3?” or “How do I reach Central Library?” in English, Telugu, or Tamil.', selector: '.desktop-only-ai' },
  { id: 'tours', title: 'Tours & AR/VR Preview', body: 'Open the menu for guided campus tours, photo comparison, fullscreen, and experimental WebXR AR/VR modes.', selector: '.more-menu-wrap button' },
];

export function isOnboardingDone(storage: Pick<Storage, 'getItem'> | undefined = globalThis.localStorage): boolean {
  try { return storage?.getItem(ONBOARDING_STORAGE_KEY) === '1'; } catch { return false; }
}

export function markOnboardingDone(storage: Pick<Storage, 'setItem'> | undefined = globalThis.localStorage): void {
  try { storage?.setItem(ONBOARDING_STORAGE_KEY, '1'); } catch { /* ignore */ }
}

interface Props {
  open: boolean;
  onFinish: () => void;
}

export default function OnboardingTutorial({ open, onFinish }: Props) {
  const [step, setStep] = useState(0);
  const [rect, setRect] = useState<{ left: number; top: number; width: number; height: number } | null>(null);

  useEffect(() => {
    if (!open) return;
    setStep(0);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const lesson = ONBOARDING_LESSONS[step];
    const el = lesson?.selector ? document.querySelector(lesson.selector) : null;
    if (el) {
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) {
        setRect({ left: r.left - 6, top: r.top - 6, width: r.width + 12, height: r.height + 12 });
        return;
      }
    }
    setRect(null);
  }, [open, step]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { markOnboardingDone(); onFinish(); }
      else if (e.key === 'ArrowRight') setStep((s) => Math.min(ONBOARDING_LESSONS.length - 1, s + 1));
      else if (e.key === 'ArrowLeft') setStep((s) => Math.max(0, s - 1));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onFinish]);

  if (!open) return null;
  const lesson = ONBOARDING_LESSONS[step];
  const isLast = step === ONBOARDING_LESSONS.length - 1;
  const finish = () => { markOnboardingDone(); onFinish(); };

  return (
    <div className="onb-backdrop" role="dialog" aria-modal="true" aria-label={`Onboarding lesson ${step + 1} of ${ONBOARDING_LESSONS.length}`}>
      {rect && (
        <div
          className="onb-spotlight"
          style={{ left: rect.left, top: rect.top, width: rect.width, height: rect.height }}
          aria-hidden="true"
        />
      )}
      <div className="onb-card">
        <div className="onb-progress">
          <span>{step + 1} / {ONBOARDING_LESSONS.length}</span>
          <div className="onb-bar">
            <span style={{ width: `${((step + 1) / ONBOARDING_LESSONS.length) * 100}%` }} />
          </div>
          <button type="button" className="onb-skip" onClick={finish}>Skip</button>
        </div>
        <h2>{lesson.title}</h2>
        <p>{lesson.body}</p>
        <div className="onb-actions">
          <button type="button" disabled={step === 0} onClick={() => setStep((s) => Math.max(0, s - 1))}>Back</button>
          {isLast ? (
            <button type="button" className="primary" onClick={finish}>Start Exploring</button>
          ) : (
            <button type="button" className="primary" onClick={() => setStep((s) => Math.min(ONBOARDING_LESSONS.length - 1, s + 1))}>Next</button>
          )}
        </div>
      </div>
    </div>
  );
}
