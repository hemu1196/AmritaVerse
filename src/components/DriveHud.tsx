import {
  DRIVE_CAM_LABELS, VEHICLE_ORDER, VEHICLE_SPECS,
  type DriveCameraMode, type DriveGear, type VehicleInput, type VehicleType,
} from '../simulation/vehicleSim';
import { IconNorthNeedle } from './Icons';

interface DriveHudProps {
  speedKmh: number;
  gear: DriveGear;
  steerAngleDeg: number;
  batteryPct: number;
  isElectric: boolean;
  vehicleType: VehicleType;
  driveCamMode: DriveCameraMode;
  compassDeg: number;
  paused: boolean;
  autoFollow: boolean;
  hasRoute: boolean;
  destinationName: string | null;
  distanceKm: number;
  onSelectVehicle: (type: VehicleType) => void;
  onSelectGear: (gear: DriveGear) => void;
  onCycleCam: () => void;
  onDriveInput: (patch: Partial<VehicleInput>) => void;
  onToggleAutoFollow: () => void;
  onTogglePause: () => void;
  onReset: () => void;
  onExit: () => void;
}

const GEARS: DriveGear[] = ['P', 'R', 'N', 'D'];

export default function DriveHud({
  speedKmh,
  gear,
  steerAngleDeg,
  batteryPct,
  isElectric,
  vehicleType,
  driveCamMode,
  compassDeg,
  paused,
  autoFollow,
  hasRoute,
  destinationName,
  distanceKm,
  onSelectVehicle,
  onSelectGear,
  onCycleCam,
  onDriveInput,
  onToggleAutoFollow,
  onTogglePause,
  onReset,
  onExit,
}: DriveHudProps) {
  const maxKmh = VEHICLE_SPECS[vehicleType].maxSpeedKmh;
  const speedRatio = Math.min(1, speedKmh / Math.max(1, maxKmh));

  const bindHold = (down: Partial<VehicleInput>, up: Partial<VehicleInput>) => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault();
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      onDriveInput(down);
    },
    onPointerUp: () => onDriveInput(up),
    onPointerCancel: () => onDriveInput(up),
    onPointerLeave: () => onDriveInput(up),
  });

  return (
    <div className="sim-hud drive-hud" aria-label="Drive mode HUD">
      {/* Top-Left: Vehicle picker & destination */}
      <div className="hud-card hud-tl">
        <span className="hud-eyebrow">Driving Simulation</span>
        <select
          className="hud-select"
          value={vehicleType}
          aria-label="Select vehicle"
          onChange={(e) => onSelectVehicle(e.target.value as VehicleType)}
        >
          {VEHICLE_ORDER.map((id) => (
            <option key={id} value={id}>
              {VEHICLE_SPECS[id].label}{VEHICLE_SPECS[id].isElectric ? ' (EV)' : ''}
            </option>
          ))}
        </select>
        <small>{destinationName ? `To: ${destinationName}` : `Campus cap ${maxKmh} km/h`} · {distanceKm.toFixed(2)} km</small>
      </div>

      {/* Top-Right: Compass, Camera & Auto-follow */}
      <div className="hud-card hud-tr">
        <div className="hud-compass" title={`Heading ${Math.round(compassDeg)}°`}>
          <span style={{ display: 'inline-flex', transform: `rotate(${-compassDeg}deg)` }}>
            <IconNorthNeedle size={14} />
          </span>
          <span>{Math.round(compassDeg)}°</span>
        </div>
        <button type="button" className="hud-pill" onClick={onCycleCam} aria-label="Switch drive camera">
          {DRIVE_CAM_LABELS[driveCamMode]}
        </button>
        {hasRoute && (
          <button
            type="button"
            className={`hud-pill${autoFollow ? ' active' : ''}`}
            onClick={onToggleAutoFollow}
          >
            {autoFollow ? 'Auto: ON' : 'Auto Route'}
          </button>
        )}
      </div>

      {/* Bottom-Left: Continuous press-and-hold Steering */}
      <div className="drive-steer-pad" role="group" aria-label="Touch steering">
        <button
          type="button"
          className="pedal steer-btn"
          aria-label="Steer left"
          {...bindHold({ steer: -1 }, { steer: 0 })}
        >
          ◄
        </button>
        <button
          type="button"
          className="pedal steer-btn"
          aria-label="Steer right"
          {...bindHold({ steer: 1 }, { steer: 0 })}
        >
          ►
        </button>
      </div>

      {/* Bottom-Center: Digital Speedometer + Gears + EV Battery */}
      <div className="drive-cluster" aria-live="off">
        <div className="speed-gauge">
          <strong className="speed-val">{Math.round(speedKmh)}</strong>
          <span className="speed-unit">km/h</span>
          <div className="speed-bar"><span style={{ width: `${speedRatio * 100}%` }} /></div>
        </div>
        <div className="gear-strip" role="group" aria-label="Gear selector">
          {GEARS.map((g) => (
            <button
              key={g}
              type="button"
              className={gear === g ? 'gear active' : 'gear'}
              onClick={() => onSelectGear(g)}
            >
              {g}
            </button>
          ))}
        </div>
        <div className="drive-meta">
          {isElectric ? (
            <span className="ev-badge">⚡ {batteryPct}%</span>
          ) : (
            <span className="fuel-badge">Steer {steerAngleDeg}°</span>
          )}
          <button type="button" className="mini-btn" onClick={onTogglePause}>{paused ? 'Resume' : 'Pause'}</button>
          <button type="button" className="mini-btn" onClick={onReset}>Reset</button>
          <button type="button" className="mini-btn primary" onClick={onExit}>Exit</button>
        </div>
      </div>

      {/* Bottom-Right: Continuous press-and-hold Gas / Brake / Reverse */}
      <div className="drive-pedals" role="group" aria-label="Accelerator and brake pedals">
        <button
          type="button"
          className="pedal rev-btn"
          aria-label="Reverse"
          {...bindHold({ reverseHeld: true, throttle: 0 }, { reverseHeld: false })}
        >
          REV
        </button>
        <button
          type="button"
          className="pedal brake-btn"
          aria-label="Brake"
          {...bindHold({ brake: 1, throttle: 0 }, { brake: 0 })}
        >
          BRK
        </button>
        <button
          type="button"
          className="pedal gas-btn"
          aria-label="Accelerate"
          {...bindHold({ throttle: 1, brake: 0 }, { throttle: 0 })}
        >
          GAS
        </button>
      </div>
    </div>
  );
}
