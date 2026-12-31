/**
 * Live Coimbatore weather via Open-Meteo (free, zero API key, CORS-enabled).
 * Caches successful readings for 15 minutes in localStorage and returns null
 * when offline with no recent cache so the UI honestly shows "Weather offline".
 */
export interface LiveWeather {
  tempC: number;
  label: string;
  fetchedAt: string;
  source?: 'live' | 'cache';
}

const WEATHER_CACHE_KEY = 'amritaverse-weather-v1';
const WEATHER_CACHE_TTL_MS = 15 * 60 * 1000;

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

function readWeatherCache(): LiveWeather | null {
  try {
    const raw = globalThis.localStorage?.getItem(WEATHER_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { at?: number; weather?: LiveWeather };
    if (
      typeof parsed.at === 'number' &&
      Date.now() - parsed.at < WEATHER_CACHE_TTL_MS &&
      parsed.weather &&
      typeof parsed.weather.tempC === 'number' &&
      Number.isFinite(parsed.weather.tempC)
    ) {
      return { ...parsed.weather, source: 'cache' };
    }
  } catch { /* ignore cache read failures */ }
  return null;
}

export async function fetchCoimbatoreWeather(
  fetchImpl: typeof fetch = fetch,
  timeoutMs = 5_000,
): Promise<LiveWeather | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const url =
      'https://api.open-meteo.com/v1/forecast?latitude=10.9036&longitude=76.8997&current=temperature_2m,weather_code&timezone=Asia%2FKolkata';
    const res = await fetchImpl(url, { signal: controller.signal });
    if (!res.ok) return readWeatherCache();
    const data = (await res.json()) as {
      current?: { temperature_2m?: number; weather_code?: number; time?: string };
    };
    const temp = data.current?.temperature_2m;
    const code = data.current?.weather_code;
    if (typeof temp !== 'number' || !Number.isFinite(temp) || temp < -10 || temp > 60) {
      return readWeatherCache();
    }
    const weather: LiveWeather = {
      tempC: Math.round(temp),
      label: typeof code === 'number' ? weatherLabel(code) : 'Fair',
      fetchedAt: data.current?.time ?? new Date().toISOString(),
      source: 'live',
    };
    try {
      globalThis.localStorage?.setItem(WEATHER_CACHE_KEY, JSON.stringify({ at: Date.now(), weather }));
    } catch { /* quota — ignore */ }
    return weather;
  } catch {
    return readWeatherCache();
  } finally {
    clearTimeout(timer);
  }
}
