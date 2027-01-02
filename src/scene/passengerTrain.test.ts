import { describe, expect, it } from 'vitest';
import { advanceTrain, trainCarDistance, longestRailPath, buildPassengerTrain } from './passengerTrain';
describe('passenger train', () => {
  it('moves at a distance-based speed and clamps large steps', () => {
    expect(advanceTrain(10,.05,1000)).toBeCloseTo(10.95);
    expect(advanceTrain(10,10,1000)).toBeCloseTo(11.9);
  });
  it('keeps coach spacing and hides cars outside the mapped path', () => {
    expect(trainCarDistance(100,2,500)).toBe(58);
    expect(trainCarDistance(10,1,500)).toBeNull();
    expect(trainCarDistance(510,0,500)).toBeNull();
    expect(trainCarDistance(510,1,500)).toBe(489);
  });
  it('selects physical track length without reordering rail points', () => {
    const path=[{x:100,z:0},{x:0,z:1}];
    expect(longestRailPath([{points:[{x:0,z:0},{x:1,z:0},{x:2,z:0}]},{points:path}])).toBe(path);
  });
  it('creates five separately positioned vehicles with wheels and headlight', () => {
    const t=buildPassengerTrain();expect(t.cars.length).toBe(5);expect(t.wheels.length).toBe(20);expect(t.headlight).toBeDefined();
  });
});
