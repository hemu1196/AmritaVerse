import { useEffect, useState } from 'react';

export const ONBOARDING_STORAGE_KEY = 'av-onboarding-done';

export interface OnboardingLesson {
  id: string;
  title: string;
  body: string;
  selector?: string;
}

export const ONBOARDING_LESSONS: readonly OnboardingLesson[] = [
  { id: 'aerial', title: 'Aerial Camera Movement', body: 'Drag to orbit 360°, scroll or pinch to zoom, and use the directional pad to fly smoothly over campus.', selector: '.map-controls' },
  { id: 'view', title: 'Switch 2D & 3D Maps', body: 'Toggle between the 3D campus world and the crisp top-down 2D OpenStreetMap overview.', selector: '[aria-label="View"]' },
  { id: 'select', title: 'Select Any Building', body: 'Open Search or click any building on campus to inspect details, verified source info, and distance.', selector: '.panel-toggle' },
  { id: 'walk', title: 'Enter Walk Mode', body: 'Switch to Walk to spawn your animated student avatar with a backpack and explore campus paths.', selector: '[aria-label="Camera mode"]' },
  { id: 'walk-cam', title: 'Running & Walk Cameras', body: 'In Walk mode, hold Shift to run and press C to cycle 1st-person, over-the-shoulder, and 3rd-person orbit views.', selector: '[aria-label="Camera mode"]' },
  { id: 'drive', title: 'Enter Drive Mode', body: 'Switch to Drive to pick an EV sedan, shuttle, hatchback, van, bicycle, or e-scooter on campus roads.', selector: '[aria-label="Camera mode"]' },
  { id: 'drive-ctrl', title: 'Acceleration & Steering', body: 'Use W/S/A/D or continuous press-and-hold touch pedals, P/R/N/D gears, Space parking brake, and C camera switch.', selector: '[aria-label="Camera mode"]' },
  { id: 'navigate', title: 'Navigate to a Destination', body: 'Use Search → Route planner or Campus Missions to draw a route and follow it on foot or with Auto Route.', selector: '.panel-toggle' },
  { id: 'env', title: 'Environment & Lighting', body: 'Switch between Morning, Afternoon, Evening, and Rainy scenes with dynamic sunlight, rain, and wet roads.', selector: '.env-picker' },
  { id: 'ai-tours', title: 'AI Guide & Campus Tours', body: 'Ask the AI Assistant to fly to AB-3, switch to Walk/Rainy mode, or start guided tours from the Menu.', selector: '.desktop-only-ai' },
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
