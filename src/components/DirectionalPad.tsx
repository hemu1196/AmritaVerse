import { IconNorthNeedle } from './Icons';

interface DirectionalPadProps {
  compass: number;
  onMove: (dx: number, dy: number) => void;
  onReset: () => void;
}

export default function DirectionalPad({ compass, onMove, onReset }: DirectionalPadProps) {
  const step = (dx: number, dy: number) => () => onMove(dx, dy);
  return (
    <div className="dpad" role="group" aria-label="Four-direction campus movement">
      <button type="button" className="dpad-up" aria-label="Move forward or up" onClick={step(0, -1)}>▲</button>
      <button type="button" className="dpad-left" aria-label="Move left" onClick={step(-1, 0)}>◄</button>
      <button
        type="button"
        className="dpad-center"
        aria-label={`Reset north orientation (${Math.round(compass)} degrees)`}
        title="Reset north orientation"
        onClick={onReset}
      >
        <span style={{ display: 'inline-flex', transform: `rotate(${-compass}deg)` }}>
          <IconNorthNeedle size={13} />
        </span>
      </button>
      <button type="button" className="dpad-right" aria-label="Move right" onClick={step(1, 0)}>►</button>
      <button type="button" className="dpad-down" aria-label="Move backward or down" onClick={step(0, 1)}>▼</button>
    </div>
  );
}
