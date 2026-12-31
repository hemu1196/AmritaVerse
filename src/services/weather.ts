/**
 * Live Coimbatore weather via Open-Meteo (free, zero API key, CORS-enabled).
 * Returns null when offline or unreachable so the UI honestly shows "Unavailable".
 */
export interface LiveWeather {
  tempC: number;
  label: string;
  fetchedAt: string;
}

const WMO_LABELS: Record<number, string> = {
  0: 'Clear',
  1: 'Mostly clear',
  2: 'Partly cloudy',
  3: 'Overcast',
  45: 'Fog',
  48: 'Rime fog',
  51: 'Light drizzle',
  53: 'Drizzle',
  55: 'Heavy drizzle',
  61: 'Light rain',
  63: 'Rain',
  65: 'Heavy rain',
  80: 'Showers',
  81: 'Rain showers',
  82: 'Heavy showers',
  95: 'Thunderstorm',
};

export function weatherLabel(code: number): string {
  return WMO_LABELS[code] ?? 'Fair';
}

export async function fetchCoimbatoreWeather(): Promise<LiveWeather | null> {
  try {
    const url =
      'https://api.open-meteo.com/v1/forecast?latitude=10.9036&longitude=76.8997&current=temperature_2m,weather_code&timezone=Asia%2FKolkata';
    const res = await fetch(url, { signal: AbortSignal.timeout(5000) });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      current?: { temperature_2m?: number; weather_code?: number; time?: string };
    };
    const temp = data.current?.temperature_2m;
    const code = data.current?.weather_code;
    if (typeof temp !== 'number' || !Number.isFinite(temp)) return null;
    return {
      tempC: Math.round(temp),
      label: typeof code === 'number' ? weatherLabel(code) : 'Fair',
      fetchedAt: data.current?.time ?? new Date().toISOString(),
    };
  } catch {
    return null;
  }
}
