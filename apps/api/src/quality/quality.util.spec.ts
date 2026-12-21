import { countFlips, flakinessScore, percent, splitCriteria, weightedScore } from './quality.util';

describe('quality maths', () => {
  it('splits acceptance criteria and strips list markers and checkboxes', () => {
    expect(splitCriteria('- one\n2) two\n\n[x] three\n* four\n  ')).toEqual([
      'one',
      'two',
      'three',
      'four',
    ]);
  });

  it('returns null instead of dividing by zero', () => {
    expect(percent(1, 0)).toBeNull();
    expect(percent(1, 3)).toBe(33);
  });

  it('counts pass/fail flips and ignores runs that did not finish', () => {
    expect(countFlips(['passed', 'failed', 'stopped', 'passed', 'passed'])).toBe(2);
    expect(flakinessScore(['passed', 'passed', 'passed'])).toBe(0);
    expect(flakinessScore(['passed', 'failed', 'passed'])).toBe(100);
    expect(flakinessScore(['failed'])).toBe(0);
  });

  it('weights only the parts that have data', () => {
    expect(
      weightedScore([
        { value: 100, weight: 0.5 },
        { value: null, weight: 0.3 },
        { value: 50, weight: 0.5 },
      ]),
    ).toBe(75);
    expect(weightedScore([{ value: null, weight: 1 }])).toBeNull();
  });
});
