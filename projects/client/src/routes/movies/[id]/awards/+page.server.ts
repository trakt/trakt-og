import { loadAwardsPage } from '../../../../lib/awards/loadAwardsPage.ts';

export const load = ({ fetch, parent, params }) =>
  loadAwardsPage({ fetch, parent, item: { type: 'movie', id: params.id } });
