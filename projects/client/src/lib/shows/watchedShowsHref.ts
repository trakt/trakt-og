/** Popular only ranks shows with hundreds of votes, so a network, studio, country or language filter there drops small shows. */
export const watchedShowsHref = (param: string, value: string | number) =>
  `/shows/watched/all?${param}=${encodeURIComponent(value)}`;
