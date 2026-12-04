import { describe, expect, it } from 'vitest';
import { toSentiment } from './toSentiment.ts';

const aspect = {
  pros: [{ theme: 'Intense survival thriller atmosphere' }, { theme: 'Strong visuals and sound design.' }],
  cons: [{ theme: 'Repetitive plot elements' }],
};

describe('toSentiment', () => {
  it('should read each pro and con as a sentence, without the VIP text for a free viewer', () => {
    expect(toSentiment({ sentiment: { overall: 'mixed' }, aspect })).toEqual({
      verdict: 'mixed',
      pros: ['Intense survival thriller atmosphere.', 'Strong visuals and sound design.'],
      cons: ['Repetitive plot elements.'],
      analysis: null,
      highlight: null,
    });
  });

  it("should keep a VIP's analysis and linked highlight", () => {
    const view = toSentiment({
      sentiment: { overall: 'positive' },
      aspect,
      analysis: 'A tense ride.',
      highlight: '[Austin Abrams](https://app.trakt.tv/people/austin-abrams) leads.',
    });
    expect(view?.analysis).toEqual([{ text: 'A tense ride.' }]);
    expect(view?.highlight).toEqual([{ text: 'Austin Abrams', href: '/people/austin-abrams' }, { text: ' leads.' }]);
  });

  it('should have nothing to show without pros, cons or text', () => {
    expect(
      toSentiment({ sentiment: { overall: 'mixed' }, aspect: { pros: [{ theme: ' ' }], cons: [] }, analysis: ' ' }),
    ).toBeNull();
  });
});
