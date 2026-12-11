import { isRedirect, type RequestEvent } from '@sveltejs/kit';
import { describe, expect, it, vi } from 'vitest';
import { POST } from './+server.ts';

async function post(fields: Record<string, string>, origin = 'http://localhost') {
  const cookies = { set: vi.fn(), delete: vi.fn() };
  const request = new Request(`${origin}/api/locale`, { method: 'POST', body: new URLSearchParams(fields) });
  try {
    await POST({ request, cookies, url: new URL(request.url) } as unknown as RequestEvent);
  } catch (thrown) {
    if (isRedirect(thrown)) return { cookies, status: thrown.status, location: thrown.location };
    throw thrown;
  }
  return { cookies };
}

describe('POST /api/locale', () => {
  it('should keep a language og has for 400 days and go back to the page', async () => {
    const { cookies, status, location } = await post({ locale: 'de-DE', back: '/shows/trending?page=2' });

    expect(cookies.set).toHaveBeenCalledWith('og-locale', 'de-DE', {
      path: '/',
      httpOnly: false,
      sameSite: 'lax',
      secure: false,
      maxAge: 400 * 86_400,
    });
    expect({ status, location }).toEqual({ status: 303, location: '/shows/trending?page=2&og-locale=de-DE' });
  });

  it('should mark the cookie secure on https', async () => {
    const { cookies } = await post({ locale: 'ja-JP', back: '/' }, 'https://og.trakt.tv');

    expect(cookies.set).toHaveBeenCalledWith('og-locale', 'ja-JP', expect.objectContaining({ secure: true }));
  });

  it.each([
    ['Auto', 'auto'],
    ["a language og doesn't have", 'ko-KR'],
  ])('should clear the cookie for %s', async (_, locale) => {
    const { cookies } = await post({ locale, back: '/' });

    expect(cookies.set).not.toHaveBeenCalled();
    expect((await post({ locale, back: '/shows' })).location).toBe('/shows?og-locale=auto');
    expect(cookies.delete).toHaveBeenCalledWith('og-locale', {
      path: '/',
      httpOnly: false,
      sameSite: 'lax',
      secure: false,
    });
  });

  it.each([
    ['another site', '//evil.example/x'],
    ['a backslash trick', '/\\evil.example'],
    ['a full URL', 'https://evil.example'],
    ['nothing', ''],
  ])('should go home in place of %s', async (_, back) => {
    expect((await post({ locale: 'fr-FR', back })).location).toBe('/?og-locale=fr-FR');
  });
});
