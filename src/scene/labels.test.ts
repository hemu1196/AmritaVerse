import { describe, expect, it } from 'vitest';
import { compactLabel } from './labels';

describe('compactLabel — clutter-free royal-blue map pills', () => {
  it('shortens flagship academic blocks and landmarks cleanly', () => {
    expect(compactLabel('Academic Block 1 - School of Engineering')).toBe('AB-1');
    expect(compactLabel('Academic Block 2')).toBe('AB-2');
    expect(compactLabel('Academic Block 3 - International school of Law')).toBe('AB-3');
    expect(compactLabel('Central Library')).toBe('Library');
    expect(compactLabel('Main Canteen')).toBe('Canteen');
    expect(compactLabel('Amrita Playground')).toBe('Playground');
    expect(compactLabel('Amrita University Pool')).toBe('Pool');
    expect(compactLabel('Amrita School of Business')).toBe('ASB');
    expect(compactLabel('Corporate and Industry Relations')).toBe('CIR');
    expect(compactLabel('Saraswati Statue')).toBe('Saraswati');
    expect(compactLabel('Natarajar statue')).toBe('Natarajar');
  });

  it('strips repetitive Bhavanam suffixes on hostel pills', () => {
    expect(compactLabel('Maitheyi Bhavanam')).toBe('Maitheyi');
    expect(compactLabel('Agasthya Bhavanam')).toBe('Agasthya');
    expect(compactLabel('Vyasa Maharishi Bhavanam')).toBe('Vyasa');
  });

  it('caps unusually long unknown names cleanly', () => {
    const out = compactLabel('Extraordinary Interdisciplinary Research Facility Building');
    expect(out.length).toBeLessThanOrEqual(16);
  });
});
