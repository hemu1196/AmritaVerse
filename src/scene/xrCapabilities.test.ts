import { afterEach, describe, expect, it, vi } from 'vitest';
import { supportsImmersive } from './xrCapabilities';

describe('supportsImmersive (automated capability detection — not hardware tested)', () => {
  const origSecure = Object.getOwnPropertyDescriptor(globalThis, 'isSecureContext');
  const origXr = Object.getOwnPropertyDescriptor(navigator, 'xr');

  afterEach(() => {
    if (origSecure) Object.defineProperty(globalThis, 'isSecureContext', origSecure);
    if (origXr) Object.defineProperty(navigator, 'xr', origXr);
    else delete (navigator as { xr?: unknown }).xr;
  });

  it('returns false on insecure origins even if navigator.xr exists', async () => {
    Object.defineProperty(globalThis, 'isSecureContext', { value: false, configurable: true });
    Object.defineProperty(navigator, 'xr', {
      value: { isSessionSupported: vi.fn().mockResolvedValue(true) },
      configurable: true,
    });
    expect(await supportsImmersive('immersive-ar')).toBe(false);
    expect(await supportsImmersive('immersive-vr')).toBe(false);
  });

  it('returns false when navigator.xr is unavailable', async () => {
    Object.defineProperty(globalThis, 'isSecureContext', { value: true, configurable: true });
    delete (navigator as { xr?: unknown }).xr;
    expect(await supportsImmersive('immersive-ar')).toBe(false);
  });

  it('delegates to navigator.xr.isSessionSupported on secure origins', async () => {
    const spy = vi.fn(async (mode: string) => mode === 'immersive-vr');
    Object.defineProperty(globalThis, 'isSecureContext', { value: true, configurable: true });
    Object.defineProperty(navigator, 'xr', { value: { isSessionSupported: spy }, configurable: true });
    expect(await supportsImmersive('immersive-ar')).toBe(false);
    expect(await supportsImmersive('immersive-vr')).toBe(true);
    expect(spy).toHaveBeenCalledTimes(2);
  });

  it('fails closed when isSessionSupported throws', async () => {
    Object.defineProperty(globalThis, 'isSecureContext', { value: true, configurable: true });
    Object.defineProperty(navigator, 'xr', {
      value: { isSessionSupported: vi.fn().mockRejectedValue(new Error('SecurityError')) },
      configurable: true,
    });
    expect(await supportsImmersive('immersive-ar')).toBe(false);
  });
});
