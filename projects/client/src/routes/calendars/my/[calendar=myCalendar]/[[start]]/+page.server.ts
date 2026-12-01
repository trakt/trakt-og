import { loadCalendar } from '../../../../../lib/calendars/loadCalendar.ts';

export const load = ({ fetch, parent, params, locals, cookies, url, request }) =>
  loadCalendar({
    fetch,
    parent,
    url,
    target: 'my',
    slug: params.calendar,
    start: params.start,
    token: locals.token,
    cookies,
    languages: request.headers.get('accept-language'),
    sidenavHidden: cookies.get('hide_sidenav') !== undefined,
  });
