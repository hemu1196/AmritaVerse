import { describe, expect, it } from 'vitest';
import { askAssistant, detectLanguage, type AssistantPlace } from './assistant';

const places: AssistantPlace[] = [
  { id: 'ab1', name: 'Academic Block I', category: 'academic', aliases: ['AB1'] },
  { id: 'ab3', name: 'Academic Block III', category: 'academic', aliases: ['AB3'] },
  { id: 'lib', name: 'Central Library', category: 'library', aliases: ['Library'] },
  { id: 'gate', name: 'Main Gate', category: 'other' },
  { id: 'sports', name: 'Sports Ground', category: 'sports' },
  { id: 'gargi', name: 'Gargi Bhavanam', category: 'hostel' },
];
const ctx = { places, isReal: true, fromId: 'gate' };

describe('on-device campus assistant', () => {
  it('locates AB III by alias with a focus action and citation', () => {
    const r = askAssistant('Where is AB III?', ctx);
    expect(r.action).toEqual({ type: 'focus', placeId: 'ab3' });
    expect(r.citations.length).toBeGreaterThan(0);
    expect(r.text).toContain('Academic Block III');
  });
  it('routes to the library', () => {
    const r = askAssistant('How do I reach the library?', ctx);
    expect(r.action).toEqual({ type: 'route', fromId: 'gate', toId: 'lib' });
  });
  it('resolves explicit from/to origins', () => {
    const r = askAssistant('Route from Main Gate to Gargi Bhavanam', ctx);
    expect(r.action).toEqual({ type: 'route', fromId: 'gate', toId: 'gargi' });
  });
  it('starts tours, including themed ones', () => {
    expect(askAssistant('Start a virtual campus tour', ctx).action)
      .toEqual({ type: 'tour', tourId: 'guided' });
    expect(askAssistant('Start a parents tour', ctx).action)
      .toEqual({ type: 'tour', tourId: 'parents' });
  });
  it('answers verified facts with official citation', () => {
    const r = askAssistant('How big is the campus in acres?', ctx);
    expect(r.confidence).toBe('verified');
    expect(r.text).toContain('400 acres');
  });
  it('admits unknowns instead of inventing', () => {
    const r = askAssistant('What is the Wi-Fi password in AB3?', ctx);
    expect(r.confidence).toBe('unknown');
    expect(r.action).toEqual({ type: 'none' });
  });
  it('does not invent interior facilities', () => {
    const r = askAssistant("What facilities are inside Academic Block III?", ctx);
    expect(r.confidence).toBe('unknown');
    expect(r.text).toContain('not verified');
  });
  it('handles Telugu and Tamil', () => {
    expect(detectLanguage('AB3 ఎక్కడ ఉంది?')).toBe('te');
    expect(detectLanguage('நூலகத்திற்கு எப்படி செல்வது?')).toBe('ta');
    const te = askAssistant('AB3 ఎక్కడ ఉంది?', ctx);
    expect(te.language).toBe('te');
    expect(te.action).toEqual({ type: 'focus', placeId: 'ab3' });
    const ta = askAssistant('நூலகத்திற்கு எப்படி செல்வது?', ctx);
    expect(ta.language).toBe('ta');
    expect(ta.action).toMatchObject({ type: 'route', toId: 'lib' });
  });
});
