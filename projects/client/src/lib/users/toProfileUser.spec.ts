import { describe, expect, it } from 'vitest';
import { toProfileUser } from './toProfileUser.ts';

const sean = {
  username: 'sean',
  private: false,
  deleted: false,
  name: 'Sean Rudford',
  vip: true,
  vip_ep: true,
  director: false,
  ids: { slug: 'sean', trakt: 2 },
  location: 'California',
  vip_og: true,
  vip_years: 17,
  vip_cover_image: 'https://media.trakt.tv/images/shows/000/001/693/fanarts/full/0c025fb6d2.jpg',
  about: '  Huge tv nerd\n',
  joined_at: '2010-09-25T17:49:25.000Z',
};

describe('toProfileUser', () => {
  it('should map a public profile', () => {
    expect(toProfileUser(sean)).toEqual({
      slug: 'sean',
      username: 'sean',
      displayName: 'Sean Rudford',
      firstName: 'Sean',
      avatarUrl: 'https://media.trakt.tv/users/2/avatar.webp',
      isPrivate: false,
      isLocked: false,
      vip: { kind: 'vip', tag: { text: 'OG', title: 'Original VIP Member' }, years: 17 },
      location: 'California',
      coverUrl: `${sean.vip_cover_image}.webp`,
      about: 'Huge tv nerd',
      joinedAt: '2010-09-25T17:49:25.000Z',
    });
  });

  it("should prefer the API's avatar URL, but not on a locked profile", () => {
    const images = { avatar: { full: 'https://secure.gravatar.com/avatar/abc' } };
    expect(toProfileUser({ ...sean, images }).avatarUrl).toBe(images.avatar.full);
    const locked = { username: 'morbo', private: true, ids: { slug: 'morbo', trakt: 706 }, images };
    expect(toProfileUser(locked).avatarUrl).toContain('/placeholders/medium/zoidberg.png');
  });

  it('should fall back to the username and OG defaults', () => {
    const user = toProfileUser({
      ...sean,
      name: '',
      location: ' ',
      vip_cover_image: null,
    });

    expect(user.displayName).toBe('sean');
    expect(user.firstName).toBe('sean');
    expect(user.location).toBe('Omicron Persei 8');
    expect(user.coverUrl).toBeNull();
  });

  describe('for a private profile', () => {
    const locked = { username: 'morbo', private: true, deleted: false, ids: { slug: 'morbo', trakt: 706 } };

    it('should lock it when the API held the details back', () => {
      const user = toProfileUser(locked);

      expect(user.isLocked).toBe(true);
      expect(user.isPrivate).toBe(true);
      expect(user.displayName).toBe('morbo');
      expect(user.avatarUrl).toBe('https://media.trakt.tv/hotlink-ok/placeholders/medium/zoidberg.png');
      expect(user.vip).toBeNull();
    });

    it('should not lock it for the owner or an approved follower', () => {
      const user = toProfileUser({ ...sean, private: true });

      expect(user.isLocked).toBe(false);
      expect(user.isPrivate).toBe(true);
    });
  });
});
