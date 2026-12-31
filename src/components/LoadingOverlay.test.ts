import { describe, expect, it } from 'vitest';
import { loadingStage } from './LoadingOverlay';

describe('loadingStage — honest progress labels', () => {
  it('maps real percentage bands to the five documented stages', () => {
    expect(loadingStage(0)).toBe('Loading campus data...');
    expect(loadingStage(24)).toBe('Loading campus data...');
    expect(loadingStage(30)).toBe('Preparing terrain...');
    expect(loadingStage(60)).toBe('Loading architectural models...');
    expect(loadingStage(85)).toBe('Initializing navigation...');
    expect(loadingStage(100)).toBe('Campus ready.');
  });
});
