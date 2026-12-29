import { describe, expect, it } from 'vitest';
import { createQualityController } from './quality';

describe('auto quality controller', () => {
  it('holds tier while FPS is healthy', () => {
    const c = createQualityController('high');
    for (let i = 0; i < 10; i++) expect(c.sample(55)).toBeNull();
    expect(c.tier).toBe('high');
  });
  it('drops one tier after sustained low FPS, then again', () => {
    const c = createQualityController('high', { lowSamplesToDrop: 3 });
    expect(c.sample(18)).toBeNull();
    expect(c.sample(17)).toBeNull();
    expect(c.sample(16)).toBe('medium');
    expect(c.sample(15)).toBeNull();
    expect(c.sample(15)).toBeNull();
    expect(c.sample(15)).toBe('low');
  });
  it('a healthy sample resets the low streak', () => {
    const c = createQualityController('medium', { lowSamplesToDrop: 3 });
    c.sample(10); c.sample(10); c.sample(60);
    expect(c.sample(10)).toBeNull();
    expect(c.sample(10)).toBeNull();
    expect(c.tier).toBe('medium');
  });
  it('never drops below low and ignores invalid samples', () => {
    const c = createQualityController('low', { lowSamplesToDrop: 1 });
    expect(c.sample(5)).toBeNull();
    expect(c.sample(0)).toBeNull();
    expect(c.sample(Number.NaN)).toBeNull();
    expect(c.tier).toBe('low');
  });
});
