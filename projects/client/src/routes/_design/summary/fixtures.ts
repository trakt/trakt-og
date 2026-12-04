import { toExternalRatings } from '../../../lib/components/summary/toExternalRatings.ts';
import { episodeType } from '../../../lib/components/media/episodeTags.ts';
import { mediaImage } from '../../../lib/images/mediaImage.ts';
import type { Sentiment } from '../../../lib/sentiment/Sentiment.ts';

/** Real items with their real art and counts, so the summary, episode and action demos look like their pages. */
export const noWayHome = {
  type: 'movie',
  id: 474180,
  title: 'Spider-Man: No Way Home',
  fullTitle: 'Spider-Man: No Way Home (2021)',
  year: 2021,
  href: '/movies/spider-man-no-way-home-2021',
  certification: 'PG-13',
  runtime: 148,
  rating: 8.49,
  votes: 61_140,
  favorited: 4_444,
  tagline: 'Enter the Multiverse.',
  overview:
    'Peter Parker is unmasked and no longer able to separate his normal life from the high-stakes of being a super-hero. When he asks for help from Doctor Strange the stakes become even more dangerous, forcing him to discover what it truly means to be Spider-Man.',
  collection: { title: 'Spider-Man (MCU) Collection', href: '/lists/official/spider-man-mcu-collection' },
  credits: { duringCredits: true, afterCredits: true },
  poster: mediaImage({ type: 'movie', id: 474180, slot: 'poster', size: 'medium' }),
  posterThumb: mediaImage({ type: 'movie', id: 474180, slot: 'poster', size: 'thumb' }),
  fanart: mediaImage({ type: 'movie', id: 474180, slot: 'fanart', size: 'full' }),
  fanartThumb: mediaImage({ type: 'movie', id: 474180, slot: 'fanart', size: 'thumb' }),
  tmdb: 'https://www.themoviedb.org/movie/634649',
  external: toExternalRatings({
    ratings: {
      imdb: { rating: 8.2, votes: 998_068, link: 'https://www.imdb.com/title/tt10872600' },
      tmdb: { rating: 7.9, votes: 23_393, link: 'https://www.themoviedb.org/movie/634649' },
      rotten_tomatoes: {
        rating: 93,
        state: 'fresh',
        user_rating: 97,
        user_state: 'upright',
        link: 'https://www.rottentomatoes.com/m/spider_man_no_way_home',
      },
      metascore: { rating: 71, link: 'https://www.imdb.com/title/tt10872600/criticreviews' },
      letterboxd: { rating: 3.83, votes: 3_058_598, link: 'https://letterboxd.com/film/spider-man-no-way-home' },
    },
  }),
} as const;

export const breakingBad = {
  type: 'show',
  id: 1388,
  title: 'Breaking Bad',
  year: 2008,
  href: '/shows/breaking-bad',
  certification: 'TV-MA',
  runtime: 50,
  airedEpisodes: 62,
  rating: 9.32,
  poster: mediaImage({ type: 'show', id: 1388, slot: 'poster', size: 'medium' }),
  posterThumb: mediaImage({ type: 'show', id: 1388, slot: 'poster', size: 'thumb' }),
  fanart: mediaImage({ type: 'show', id: 1388, slot: 'fanart', size: 'full' }),
  fanartThumb: mediaImage({ type: 'show', id: 1388, slot: 'fanart', size: 'thumb' }),
} as const;

export const seasonOne = {
  type: 'season',
  id: 3950,
  title: 'Season 1',
  fullTitle: 'Breaking Bad Season 1',
  href: '/shows/breaking-bad/seasons/1',
  airedEpisodes: 7,
  rating: 8.5,
  season: { show: breakingBad.id, number: 1 },
  poster: mediaImage({ type: 'season', id: 3950, slot: 'poster', size: 'thumb' }),
} as const;

export const pilot = {
  type: 'episode',
  id: 73482,
  title: 'Pilot',
  number: '1x01',
  fullTitle: 'Breaking Bad 1x01',
  year: 2008,
  href: '/shows/breaking-bad/seasons/1/episodes/1',
  runtime: 59,
  rating: 8.37,
  votes: 5_008,
  season: { show: breakingBad.id, number: 1, episode: 1 },
  screenshot: mediaImage({ type: 'episode', id: 73482, slot: 'screenshot', size: 'full' }),
  screenshotThumb: mediaImage({ type: 'episode', id: 73482, slot: 'screenshot', size: 'thumb' }),
  episodeType: episodeType({ season: 1, number: 1 }),
  parents: [
    { title: breakingBad.title, href: breakingBad.href },
    { title: seasonOne.title, href: seasonOne.href },
  ],
  stats: { watchers: 394_680, plays: 469_257, lists: 868 },
  comments: 30,
  external: toExternalRatings({
    ratings: {
      imdb: { rating: 9, votes: 79_585, link: 'https://www.imdb.com/title/tt0959621' },
      tmdb: { rating: 8.5, votes: 569, link: 'https://www.themoviedb.org/tv/1396/season/1/episode/1' },
    },
  }),
} as const;

/** Breaking Bad's first four episodes, for screenshot cards. */
export const seasonOneEpisodes = [
  { episode: 1, id: 73482, title: 'Pilot', rating: 8.37 },
  {
    episode: 2,
    id: 73483,
    title: "Cat's in the Bag...",
    rating: 8.12,
  },
  {
    episode: 3,
    id: 73484,
    title: "...And the Bag's in the River",
    rating: 8.06,
  },
  {
    episode: 4,
    id: 73485,
    title: 'Cancer Man',
    rating: 7.93,
  },
].map(({ episode, ...item }) => ({
  ...item,
  type: 'episode' as const,
  number: `1x0${episode}`,
  href: `${breakingBad.href}/seasons/1/episodes/${episode}`,
  season: { show: breakingBad.id, number: 1, episode },
  screenshot: mediaImage({ type: 'episode', id: item.id, slot: 'screenshot', size: 'thumb' }),
}));

/** Whalefall's real sentiment as a VIP gets it, its people linked; a free viewer gets it without the analysis and highlight. */
export const whalefallSentiment: Sentiment = {
  verdict: 'mixed',
  pros: [
    'Intense survival thriller atmosphere.',
    'Strong visuals and sound design.',
    'Compelling lead performance.',
    'Unique high-concept premise.',
  ],
  cons: ['Underdeveloped father-son emotional arc.', 'Inconsistent visual effects.', 'Repetitive plot elements.'],
  analysis: [
    {
      text: 'Whalefall delivers a highly tense and visceral survival experience within its unique premise, immersing viewers in a claustrophobic and visually striking environment. While the film excels at building suspense and tension, the emotional core concerning the father-son relationship is often criticized for feeling underdeveloped and clichéd, preventing a fully cohesive narrative impact.',
    },
  ],
  highlight: [
    { text: 'Austin Abrams', href: '/people/austin-abrams' },
    {
      text: ' delivers a physically demanding and emotionally resonant performance, anchoring the film with his portrayal of a diver trapped in a perilous situation. Director ',
    },
    { text: 'Brian Duffield', href: '/people/brian-duffield' },
    { text: ' effectively crafts a suspenseful atmosphere using practical sets and sound design.' },
  ],
};
