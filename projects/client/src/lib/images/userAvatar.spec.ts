import { describe, expect, it } from 'vitest';
import { avatarOf, userAvatar } from './userAvatar.ts';

describe('util: userAvatar', () => {
  it("should build a member's avatar from their Trakt id", () => {
    expect(userAvatar(1337)).toBe('https://media.trakt.tv/users/1337/avatar.webp');
  });
});

describe('util: avatarOf', () => {
  it("should use the API's avatar URL with its upload stamp", () => {
    const url = 'https://media.trakt.tv/users/123/avatar.webp?v=1730000000';
    expect(avatarOf({ ids: { trakt: 123 }, images: { avatar: { full: url } } })).toBe(url);
  });

  it('should keep a Gravatar URL', () => {
    const url = 'https://secure.gravatar.com/avatar/abc?d=https%3A%2F%2Fmedia.trakt.tv%2Fplaceholder.png';
    expect(avatarOf({ ids: { trakt: 123 }, images: { avatar: { full: url } } })).toBe(url);
  });

  it('should add https to a bare host', () => {
    expect(avatarOf({ ids: {}, images: { avatar: { full: 'media.trakt.tv/users/1/avatar.webp?v=2' } } })).toBe(
      'https://media.trakt.tv/users/1/avatar.webp?v=2',
    );
  });

  it('should build it from the id when the API sent no avatar', () => {
    expect(avatarOf({ ids: { trakt: 123 } })).toBe(userAvatar(123));
    expect(avatarOf({ ids: { trakt: 123 }, images: null })).toBe(userAvatar(123));
    expect(avatarOf({ ids: { trakt: 123 }, images: { avatar: { full: ' ' } } })).toBe(userAvatar(123));
  });

  it('should be undefined with neither an avatar nor an id', () => {
    expect(avatarOf({ ids: { trakt: null } })).toBeUndefined();
  });
});
