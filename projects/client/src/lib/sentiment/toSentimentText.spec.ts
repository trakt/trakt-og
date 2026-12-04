import { describe, expect, it } from 'vitest';
import { toSentimentText } from './toSentimentText.ts';

describe('toSentimentText', () => {
  it("should link Trakt people and titles to og's own pages", () => {
    expect(
      toSentimentText(
        '[Austin Abrams](https://app.trakt.tv/people/austin-abrams) leads. Director [Brian Duffield](https://trakt.tv/people/brian-duffield) builds it.',
      ),
    ).toEqual([
      { text: 'Austin Abrams', href: '/people/austin-abrams' },
      { text: ' leads. Director ' },
      { text: 'Brian Duffield', href: '/people/brian-duffield' },
      { text: ' builds it.' },
    ]);
  });

  it("should take the 's after a link into it", () => {
    expect(
      toSentimentText(
        "[Arnold Schwarzenegger](https://app.trakt.tv/people/arnold-schwarzenegger)'s Santa and [Adam Shankman](https://app.trakt.tv/people/adam-shankman)’s",
      ),
    ).toEqual([
      { text: "Arnold Schwarzenegger's", href: '/people/arnold-schwarzenegger' },
      { text: ' Santa and ' },
      { text: 'Adam Shankman’s', href: '/people/adam-shankman' },
    ]);
  });

  it('should leave an apostrophe that starts another word outside the link', () => {
    expect(toSentimentText("[Cher](https://app.trakt.tv/people/cher)'small role")).toEqual([
      { text: 'Cher', href: '/people/cher' },
      { text: "'small role" },
    ]);
  });

  it('should keep plain text as one run', () => {
    expect(toSentimentText('A tense ride.')).toEqual([{ text: 'A tense ride.' }]);
  });

  it('should keep only the text of a link that leaves Trakt or points past a page', () => {
    expect(
      toSentimentText(
        '[IMDb](https://imdb.com/title/tt1) and [Cast](https://app.trakt.tv/movies/whalefall-2026/people)',
      ),
    ).toEqual([{ text: 'IMDb' }, { text: ' and ' }, { text: 'Cast' }]);
  });
});
