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
  it('executes simulation mode and environment commands', () => {
    expect(askAssistant('Switch to Walk mode.', ctx).action).toEqual({ type: 'mode', mode: 'walk' });
    expect(askAssistant('Enter Drive mode', ctx).action).toEqual({ type: 'mode', mode: 'drive' });
    expect(askAssistant('Return to Aerial mode', ctx).action).toEqual({ type: 'mode', mode: 'aerial' });
    expect(askAssistant('Change to Rainy mode.', ctx).action).toEqual({ type: 'env', env: 'rain' });
    expect(askAssistant('Switch to Evening mode', ctx).action).toEqual({ type: 'env', env: 'golden' });
    expect(askAssistant('Show me nearby sports facilities.', ctx).action).toEqual({ type: 'list', category: 'sports' });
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

describe('verified real OSM building-name alias normalization', () => {
  const realOsmPlaces: AssistantPlace[] = [
    { id: 'w-ab1', name: 'Academic Block 1 - School of Engineering', category: 'academic', aliases: ['AB-1'] },
    { id: 'w-ab2', name: 'Academic Block 2', category: 'academic', aliases: ['AB-2'] },
    { id: 'w-ab3', name: 'Academic Block 3 - International school of Law', category: 'academic', aliases: ['AB-3'] },
    { id: 'w-lg', name: 'Amrita Library Garden', category: 'library', aliases: ['Amrita Library Garden'] },
    { id: 'w-lib', name: 'Central Library', category: 'library', aliases: ['Library'] },
    { id: 'w-asb', name: 'Amrita School of Business', category: 'academic', aliases: ['ASB'] },
    { id: 'w-cir', name: 'Corporate and Industry Relations', category: 'academic', aliases: ['CIR'] },
    { id: 'w-pool', name: 'Amrita University Pool', category: 'sports', aliases: ['Pool'] },
    { id: 'w-mai', name: 'Maitheyi Bhavanam', category: 'hostel', aliases: ['Maitheyi'] },
    { id: 'w-aga', name: 'Agasthya Bhavanam', category: 'hostel', aliases: ['Agasthya'] },
    { id: 'w-gau', name: 'Gauthama Bhavanam', category: 'hostel', aliases: ['Gauthama'] },
    { id: 'w-nat', name: 'Natarajar statue', category: 'other', aliases: ['Natarajar'] },
    { id: 'w-sar', name: 'Saraswati Statue', category: 'other', aliases: ['Saraswati'] },
    { id: 'w-mba', name: 'MBA Canteen', category: 'food', aliases: ['MBA Canteen'] },
    { id: 'w-itc', name: 'IT Canteen', category: 'food', aliases: ['IT Canteen'] },
    { id: 'w-mc', name: 'Main Canteen', category: 'food', aliases: ['Canteen'] },
  ];
  const realCtx = { places: realOsmPlaces, isReal: true, fromId: 'w-lib' };

  it.each([
    ['Where is AB1?', 'w-ab1'],
    ['Where is AB-1?', 'w-ab1'],
    ['Where is AB I?', 'w-ab1'],
    ['Where is AB-I?', 'w-ab1'],
    ['Where is Academic Block 1?', 'w-ab1'],
    ['Where is Academic Block I?', 'w-ab1'],
    ['Where is AB2?', 'w-ab2'],
    ['Where is AB-2?', 'w-ab2'],
    ['Where is AB II?', 'w-ab2'],
    ['Where is Academic Block 2?', 'w-ab2'],
    ['Where is Academic Block II?', 'w-ab2'],
    ['Where is AB3?', 'w-ab3'],
    ['Where is AB-3?', 'w-ab3'],
    ['Where is AB III?', 'w-ab3'],
    ['Where is AB-III?', 'w-ab3'],
    ['Where is Academic Block 3?', 'w-ab3'],
    ['Where is Academic Block III?', 'w-ab3'],
    ['Where is ASB?', 'w-asb'],
    ['Where is CIR?', 'w-cir'],
    ['Where is the swimming pool?', 'w-pool'],
    ['Where is Mythreyi Bhavanam?', 'w-mai'],
    ['Where is Maithreyi?', 'w-mai'],
    ['Where is Agastya?', 'w-aga'],
    ['Where is Gautama?', 'w-gau'],
    ['Where is Nataraja statue?', 'w-nat'],
    ['Where is Saraswathi statue?', 'w-sar'],
    ['Where is IT Canteen?', 'w-itc'],
    ['Where is MBA Canteen?', 'w-mba'],
    ['Where is the canteen?', 'w-mc'],
  ])('normalizes "%s" -> %s', (query, expectedId) => {
    const r = askAssistant(query, realCtx);
    expect(r.action).toEqual({ type: 'focus', placeId: expectedId });
    expect(r.confidence).toBe('directory');
    expect(r.citations.length).toBeGreaterThan(0);
  });

  it('prioritizes Central Library over Amrita Library Garden when asking for the library', () => {
    const r = askAssistant('How do I reach the library?', realCtx);
    expect(r.action).toMatchObject({ type: 'route', toId: 'w-lib' });
  });

  it('does not hallucinate a wrong academic block when AB IV / AB4 is absent', () => {
    for (const q of ['Where is AB4?', 'Where is AB-4?', 'Where is AB IV?', 'Where is Academic Block 4?']) {
      const r = askAssistant(q, realCtx);
      expect(r.confidence).toBe('unknown');
      expect(r.action).toEqual({ type: 'none' });
    }
  });

  it('resolves AB IV / AB4 when present in the directory', () => {
    const withAb4 = {
      ...realCtx,
      places: [...realOsmPlaces, { id: 'w-ab4', name: 'Academic Block 4', category: 'academic', aliases: ['AB-4'] }],
    };
    for (const q of ['Where is AB4?', 'Where is AB-4?', 'Where is AB IV?', 'Where is Academic Block IV?']) {
      expect(askAssistant(q, withAb4).action).toEqual({ type: 'focus', placeId: 'w-ab4' });
    }
  });
});
