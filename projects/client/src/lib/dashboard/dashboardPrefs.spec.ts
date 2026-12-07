import { afterEach, describe, expect, it, vi } from 'vitest';
import { dashboardPrefs } from './dashboardPrefs.ts';

describe('dashboardPrefs', () => {
  afterEach(() => vi.unstubAllGlobals());

  it("should fall back to OG's defaults", () => {
    expect(dashboardPrefs.read(undefined, 'sean')).toEqual({
      on_deck_poster: 'show',
      upcoming_filter: 'shows-movies',
      upcoming_movies: 'all',
      upcoming_start_day: 'today',
      upcoming_poster: 'show',
      recommendations_type: 'media',
      recommendations_release: 'out_now',
      social_period: 'week',
      hide_on_deck: false,
      hide_upcoming: false,
      hide_list: false,
      hide_suggested_people: false,
      hide_stats: false,
      hide_recently_watched: false,
      hide_network: false,
      hide_watching_now: false,
      hide_hot_in_network: false,
      hide_recommendations: false,
      hide_greeting_stats: false,
      hide_recaps: false,
      order: [
        'upNext',
        'schedule',
        'watchlist',
        'lastThirtyDays',
        'recentlyWatched',
        'watchingNow',
        'hotInNetwork',
        'socialFeed',
        'recommendations',
      ],
      watchlist_sort: null,
      watchlist_hide: [],
      pins: [],
      hide_first_night: false,
    });
  });

  it("should read the member's own prefs", () => {
    const cookie = JSON.stringify({
      sean: { upcoming_filter: 'premieres', hide_list: true },
      justin: { hide_stats: true },
    });

    expect(dashboardPrefs.read(cookie, 'sean')).toMatchObject({ upcoming_filter: 'premieres', hide_list: true });
    expect(dashboardPrefs.read(cookie, 'sean').hide_stats).toBe(false);
  });

  it('should ignore unreadable cookies and values', () => {
    expect(dashboardPrefs.read('{nope', 'sean')).toEqual(dashboardPrefs.defaults);
    expect(dashboardPrefs.read('[1]', 'sean')).toEqual(dashboardPrefs.defaults);
    const cookie = JSON.stringify({
      sean: { upcoming_filter: 'everything', hide_list: 'yes', on_deck_poster: 'season' },
    });
    expect(dashboardPrefs.read(cookie, 'sean')).toEqual({ ...dashboardPrefs.defaults, on_deck_poster: 'season' });
  });

  it("should write only the changed fields, keeping other members' prefs", () => {
    const cookie = JSON.stringify({ justin: { hide_stats: true } });
    const next = dashboardPrefs.write(cookie, 'sean', { ...dashboardPrefs.defaults, upcoming_start_day: 'monday' });

    expect(JSON.parse(next)).toEqual({ justin: { hide_stats: true }, sean: { upcoming_start_day: 'monday' } });
  });

  it('should drop a member whose prefs are all back to the defaults', () => {
    const cookie = JSON.stringify({ sean: { hide_list: true } });

    expect(dashboardPrefs.write(cookie, 'sean', dashboardPrefs.defaults)).toBe('{}');
  });

  it('should read a saved order, dropping unknown and repeated panels and placing missing ones after their OG neighbor', () => {
    const cookie = JSON.stringify({ sean: { order: ['socialFeed', 'suggestedPeople', 'upNext', 'socialFeed'] } });

    expect(dashboardPrefs.read(cookie, 'sean').order).toEqual([
      'socialFeed',
      'recommendations',
      'upNext',
      'schedule',
      'watchlist',
      'lastThirtyDays',
      'recentlyWatched',
      'watchingNow',
      'hotInNetwork',
    ]);
    expect(dashboardPrefs.read('{"sean":{"order":"upNext"}}', 'sean').order).toEqual(dashboardPrefs.defaults.order);
  });

  it("should write the layout's order and hide switches, and only what moved from OG's", () => {
    const { order } = dashboardPrefs.defaults;
    const hidden = { ...dashboardPrefs.layoutOf(dashboardPrefs.defaults).hidden, watchlist: true };
    const moved = dashboardPrefs.withLayout(dashboardPrefs.defaults, {
      order: ['recommendations', ...order],
      hidden,
      pins: [],
    });

    expect(JSON.parse(dashboardPrefs.write(undefined, 'sean', moved))).toEqual({
      sean: { hide_list: true, order: ['recommendations', ...order.filter((panel) => panel !== 'recommendations')] },
    });
    const back = dashboardPrefs.withLayout(moved, { order, hidden: { ...hidden, watchlist: false }, pins: [] });
    expect(dashboardPrefs.write(undefined, 'sean', back)).toBe('{}');
  });

  it("should write the stats' and recaps' switches without touching the order", () => {
    const layout = dashboardPrefs.layoutOf(dashboardPrefs.defaults);
    const hidden = dashboardPrefs.withLayout(dashboardPrefs.defaults, {
      ...layout,
      hidden: { ...layout.hidden, stats: true, recaps: true },
    });

    expect(JSON.parse(dashboardPrefs.write(undefined, 'sean', hidden))).toEqual({
      sean: { hide_greeting_stats: true, hide_recaps: true },
    });
    expect(
      dashboardPrefs.layoutOf(dashboardPrefs.read(dashboardPrefs.write(undefined, 'sean', hidden), 'sean')).hidden,
    ).toMatchObject({ stats: true, recaps: true, upNext: false });
    expect(dashboardPrefs.isShown(dashboardPrefs.layoutOf(hidden), 'stats')).toBe(false);
  });

  describe('pinned lists', () => {
    const smart = { kind: 'smart', id: 'sci-fi', owner: 'sean', name: 'Sci-fi' } as const;
    const friend = { kind: 'personal', id: '12', owner: 'justin', name: 'Criterion', by: 'Justin' } as const;
    const layout = dashboardPrefs.layoutOf(dashboardPrefs.defaults);

    it('should pin a list first and keep it in the order', () => {
      const pinned = dashboardPrefs.pin(layout, smart);

      expect(pinned?.pins).toEqual([smart]);
      expect(pinned?.order.at(0)).toBe('pin:smart:sean:sci-fi');
    });

    it('should refresh a pinned list without moving or showing it', () => {
      const pinned = dashboardPrefs.pin(dashboardPrefs.pin(layout, friend) ?? layout, smart) ?? layout;
      const hidden = { ...pinned, pins: pinned.pins.map((pin) => ({ ...pin, hidden: pin.id === '12' })) };
      const renamed = dashboardPrefs.pin(hidden, { ...friend, name: 'Criterion Essentials' });

      expect(renamed?.order).toEqual(hidden.order);
      expect(renamed?.pins.at(1)).toEqual({ ...friend, name: 'Criterion Essentials', hidden: true });
      expect(renamed && dashboardPrefs.isShown(renamed, 'pin:personal:justin:12')).toBe(false);
    });

    it('should stop at five pins', () => {
      const full = [1, 2, 3, 4, 5].reduce(
        (next, id) => dashboardPrefs.pin(next, { ...friend, id: `${id}` }) ?? next,
        layout,
      );

      expect(full.pins).toHaveLength(5);
      expect(dashboardPrefs.pin(full, smart)).toBeNull();
    });

    it('should unpin a list from the pins and the order', () => {
      const pinned = dashboardPrefs.pin(layout, smart) ?? layout;

      expect(dashboardPrefs.unpin(pinned, 'pin:smart:sean:sci-fi')).toEqual(layout);
    });

    it('should round trip pins through the cookie and drop order entries for lists no longer pinned', () => {
      const pinned = dashboardPrefs.pin(layout, smart) ?? layout;
      const cookie = dashboardPrefs.write(
        undefined,
        'sean',
        dashboardPrefs.withLayout(dashboardPrefs.defaults, pinned),
      );
      const read = dashboardPrefs.read(cookie, 'sean');

      expect(read.pins).toEqual([smart]);
      expect(read.order).toEqual(pinned.order);
      expect(dashboardPrefs.read('{"sean":{"order":["pin:smart:x:y"]}}', 'sean').order).toEqual(
        dashboardPrefs.defaults.order,
      );
    });
  });

  it('should round trip the recommendations release and fall back to Out Now', () => {
    const next = dashboardPrefs.write(undefined, 'sean', {
      ...dashboardPrefs.defaults,
      recommendations_release: 'coming_soon',
    });

    expect(JSON.parse(next)).toEqual({ sean: { recommendations_release: 'coming_soon' } });
    expect(dashboardPrefs.read(next, 'sean').recommendations_release).toBe('coming_soon');
    expect(dashboardPrefs.read('{"sean":{"recommendations_release":"soon"}}', 'sean').recommendations_release).toBe(
      'out_now',
    );
  });

  it("should round trip the social feed's period and fall back to Week", () => {
    const next = dashboardPrefs.write(undefined, 'sean', { ...dashboardPrefs.defaults, social_period: 'today' });

    expect(JSON.parse(next)).toEqual({ sean: { social_period: 'today' } });
    expect(dashboardPrefs.read(next, 'sean').social_period).toBe('today');
    expect(dashboardPrefs.read('{"sean":{"social_period":"month"}}', 'sean').social_period).toBe('week');
  });

  it('should save to and load from the browser cookie', () => {
    const jar = { cookie: 'other=1' };
    vi.stubGlobal('document', jar);
    vi.stubGlobal('location', { protocol: 'https:' });

    dashboardPrefs.save('sean', { ...dashboardPrefs.defaults, hide_network: true });

    expect(jar.cookie).toBe(
      `og-dashboard=${encodeURIComponent(
        '{"sean":{"hide_network":true}}',
      )}; path=/; samesite=lax; max-age=34560000; secure`,
    );
    jar.cookie = `other=1; ${jar.cookie.split(';')[0]}`;
    expect(dashboardPrefs.load('sean').hide_network).toBe(true);
  });
});
