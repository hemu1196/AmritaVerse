export type ImmersiveMode = 'immersive-ar' | 'immersive-vr';
export async function supportsImmersive(mode: ImmersiveMode): Promise<boolean> {
  try { return !!(globalThis.isSecureContext && navigator.xr && await navigator.xr.isSessionSupported(mode)); }
  catch { return false; }
}

