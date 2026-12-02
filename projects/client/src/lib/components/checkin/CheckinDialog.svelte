<!--
  The check-in modal, in the art dialogs' look: the whole episode screenshot (or the movie's fanart), like the cover
  image dialog, with the air or release date, the runtime (and an episode's premiere or finale) over the title and
  the year after it, then Cancel and Check In. The page behind blurs to the item's fanart, like OG. It opens on the dialog
  itself, so no ring lands on a button. An episode heads with its show, its number and
  title under it. An unwatched episode keeps the viewer's spoiler settings: the show's fanart for a hidden screenshot,
  a blurred title until clicked. OG's message is cut: only the gone X, Mastodon and Tumblr posts used it. Mounted once
  in the root layout; open it with `checkin.open` from `./checkin.svelte.ts`.
-->
<script lang="ts">
import { page } from '$app/state';
import { rawApiFetch } from '#lib/api/rawApiFetch.ts';
import Dialog from '#lib/components/dialog/Dialog.svelte';
import DialogArtEpisode from '#lib/components/dialog/DialogArtEpisode.svelte';
import DialogArtHeader from '#lib/components/dialog/DialogArtHeader.svelte';
import DialogForm from '#lib/components/dialog/DialogForm.svelte';
import type { CardTag } from '#lib/components/media/CardTag.ts';
import { toast } from '#lib/components/toast/toast.svelte.ts';
import { checkin } from '#lib/components/checkin/checkin.svelte.ts';
import { checkinMedia } from '#lib/components/checkin/checkinMedia.ts';
import { overlay } from '#lib/overlay/overlay.ts';
import { mediaSpoilers } from '#lib/settings/mediaSpoilers.ts';
import { airDateParts } from '#lib/shows/airDateParts.ts';
import { formatDate } from '#lib/utils/formatDate.ts';
import { formatRuntime } from '#lib/utils/formatRuntime.ts';
import { fetchViewerWatching } from '#lib/users/fetchViewerWatching.ts';
import { viewerWatching } from '#lib/users/viewerWatching.svelte.ts';
import { viewerFetch } from '../../auth/viewerFetch.ts';

const target = $derived(checkin.target);
let busy = $state(false);

$effect.pre(() => {
  if (target) busy = false;
});

const hideScreenshot = $derived(
  target?.type === 'episode' && page.data.user
    ? mediaSpoilers({
      spoilers: page.data.settings?.browsing?.spoilers,
      type: 'episode',
      watched: overlay.state('episode', target.id).watched,
    }).screenshot
    : false,
);
const art = $derived(target?.episode && !hideScreenshot ? target.episode.screenshot ?? target.fanart : target?.fanart);
/**
 * As the season's episode rows: an episode's air date in red with its time in a darker segment, its runtime, and its
 * premiere or finale unless the viewer hides those; a movie's release day in red (a bare date, so read in UTC to keep
 * its day), then its runtime.
 */
const tags = $derived.by((): readonly CardTag[] => {
  const preferences = { ...page.data.datePreferences, format: 'LL' } as const;
  const episode = target?.episode;
  const runtime: CardTag[] = target?.runtime ? [{ text: formatRuntime(target.runtime), kind: 'generic' }] : [];
  if (episode) {
    const airs = episode.firstAired && airDateParts(episode.firstAired, preferences);
    const type = page.data.settings?.browsing?.hide_episode_type_tags ? undefined : episode.type;
    return [
      ...(airs ? [{ text: airs.date, segments: airs.time ? [airs.time] : [] }] : []),
      ...runtime,
      ...(type ? [type] : []),
    ];
  }
  return [
    ...(target?.released
      ? [{ text: formatDate(target.released, { ...preferences, timeZone: 'UTC' }), tooltip: 'Release date' }]
      : []),
    ...runtime,
  ];
});

const request = (path: string, body?: unknown) =>
  rawApiFetch({
    fetch: viewerFetch(),
    path,
    init: body === undefined
      ? undefined
      : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) },
  });

async function submit() {
  if (!target || busy) return;
  busy = true;
  await checkinMedia({
    target,
    request,
    notify: toast,
    refreshWatching: () => viewerWatching.refresh({ load: fetchViewerWatching }),
  });
  checkin.close();
}
</script>

<Dialog open={target !== null || checkin.loading} title="Check in" size="md" variant="art" backdrop={target?.fanart}
  onclose={() => checkin.close()}>
  {#snippet header(id)}
    <DialogArtHeader {id} title={target?.topTitle ?? 'Check in'} year={target?.year} fanart={art} loading={!target}
      {tags} full>
      {#if target?.episode}
        <DialogArtEpisode id={target.id} number={target.episode.number} title={target.episode.title} />
      {/if}
    </DialogArtHeader>
  {/snippet}
  {#if target}
    <DialogForm save={busy ? 'Checking in...' : 'Check In'} verb="check in" {busy} confirm onsubmit={submit}
      oncancel={() => checkin.close()} />
  {/if}
</Dialog>
