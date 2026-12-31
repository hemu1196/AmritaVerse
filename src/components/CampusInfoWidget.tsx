import { useEffect, useState } from 'react';
import type { LiveWeather } from '../services/weather';
import { IconBus, IconSun, IconX } from './Icons';

interface CampusInfoWidgetProps {
  weather: LiveWeather | null;
  buildingsCount: number;
  roadsCount: number;
  placesCount: number;
  environmentLabel: string;
  isReal: boolean;
  osmSource?: 'live' | 'cache' | 'snapshot';
}

function formatIstTime(): string {
  try {
    return new Intl.DateTimeFormat('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
      timeZone: 'Asia/Kolkata',
    }).format(new Date());
  } catch {
    return '--:--';
  }
}

export default function CampusInfoWidget({
  weather,
  buildingsCount,
  roadsCount,
  placesCount,
  environmentLabel,
  isReal,
  osmSource,
}: CampusInfoWidgetProps) {
  const [open, setOpen] = useState(true);
  const [istTime, setIstTime] = useState(formatIstTime);

  const weatherSub = weather
    ? `${weather.label} · ${weather.source === 'cache' ? 'Cached' : 'Live'}`
    : 'Weather offline';
  const osmTag = osmSource === 'cache'
    ? 'OSM · Cached'
    : osmSource === 'snapshot'
      ? 'OSM · Snapshot'
      : 'OSM · Live';

  useEffect(() => {
    const id = setInterval(() => setIstTime(formatIstTime()), 30000);
    return () => clearInterval(id);
  }, []);

  if (!open) {
    return (
      <button
        type="button"
        className="campus-widget-pill"
        onClick={() => setOpen(true)}
        aria-label="Open campus status widget"
      >
        <IconSun size={14} />
        <span>{weather ? `${weather.tempC}°C` : 'Info'}</span>
      </button>
    );
  }

  return (
    <aside className="campus-widget" aria-label="Campus status and weather">
      <div className="campus-widget-head">
        <strong>Campus Status</strong>
        <button
          type="button"
          className="campus-widget-close"
          onClick={() => setOpen(false)}
          aria-label="Collapse campus status widget"
        >
          <IconX size={14} />
        </button>
      </div>
      <div className="campus-widget-grid">
        <div className="cw-tile">
          <span className="cw-ico"><IconSun size={16} /></span>
          <strong className="cw-val">{weather ? `${weather.tempC}°C` : '--'}</strong>
          <small className="cw-lbl">{weatherSub}</small>
        </div>
        <div className="cw-tile">
          <strong className="cw-val">{istTime}</strong>
          <small className="cw-lbl">Coimbatore IST</small>
        </div>
        <div className="cw-tile">
          <span className="cw-ico"><IconBus size={16} /></span>
          <strong className="cw-val">Demo</strong>
          <small className="cw-lbl">Shuttle · Sim</small>
        </div>
      </div>
      <p className="campus-widget-meta">
        {isReal
          ? `${buildingsCount} buildings · ${roadsCount} roads · ${placesCount} places (${osmTag})`
          : 'Schematic fallback (offline)'}
        {' · '}
        <span>{environmentLabel}</span>
      </p>
    </aside>
  );
}
