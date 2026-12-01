/** An episode screenshot, by its path (`…/screenshot.webp`). */
export function isScreenshotUrl(url: string | undefined): boolean {
  return /\/screenshot\./.test(url ?? '');
}
