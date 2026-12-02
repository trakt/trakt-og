<!--
  Asks before making an item's art the viewer's profile cover, in the report dialog's look: the whole art that becomes
  the cover as the header, so it's easy to check, then Cancel and Set as cover image. An episode heads with its show,
  its number and title under it, like check in. It opens holding focus itself, so no ring lands on Cancel; ⌘↵ sets it.
    <CoverDialog bind:open={covering} item={{ type: 'show', id, title, fanart }} onset={() => (isCover = true)} />
-->
<script lang="ts">
import { AnalyticsEvent } from '#lib/analytics/AnalyticsEvent.ts';
import { useTrack } from '#lib/analytics/useTrack.ts';
import Dialog from '#lib/components/dialog/Dialog.svelte';
import DialogArtEpisode from '#lib/components/dialog/DialogArtEpisode.svelte';
import DialogArtHeader from '#lib/components/dialog/DialogArtHeader.svelte';
import DialogForm from '#lib/components/dialog/DialogForm.svelte';
import DialogNotice from '#lib/components/dialog/DialogNotice.svelte';
import type { CardTag } from '#lib/components/media/CardTag.ts';
import { toast } from '#lib/components/toast/toast.svelte.ts';
import { markSettingsChanged } from '#lib/settings/markSettingsChanged.ts';
import { type CoverEpisode, type CoverType, setCoverImage } from './coverImage.ts';
import { viewerFetch } from '../../auth/viewerFetch.ts';

interface Props {
  open: boolean;
  item: {
    readonly type: CoverType;
    readonly id: number;
    readonly title: string;
    readonly year?: number | null;
    readonly fanart?: string;
    readonly episode?: CoverEpisode;
  };
  onset: () => void;
}
let { open = $bindable(), item, onset }: Props = $props();
const TYPES: Readonly<Record<CoverType, string>> = { movie: 'Movie', show: 'Show', episode: 'Episode' };
const tags = $derived<readonly CardTag[]>([{ text: TYPES[item.type], color: 'var(--color-dialog-art-media-tag)' }]);
let error = $state('');
let busy = $state(false);

$effect(() => {
  if (open) error = '';
});

async function submit() {
  busy = true;
  error = '';
  useTrack(AnalyticsEvent.CoverImage).track({ type: item.type });
  const result = await setCoverImage({
    fetch: viewerFetch(),
    type: item.type,
    id: item.id,
  });
  busy = false;
  if (!result.ok) {
    error = result.message;
    toast.error(result.message);
    return;
  }
  markSettingsChanged();
  open = false;
  onset();
  toast.success(result.message);
}
</script>

{#snippet notice()}<DialogNotice tone="danger" role="alert">{error}</DialogNotice>{/snippet}

<Dialog bind:open title="Set as cover image" size="md" variant="art" focusSelf>
  {#snippet header(titleId)}
    <DialogArtHeader id={titleId} title={item.episode?.show ?? item.title} year={item.year} fanart={item.fanart} {tags}
      full>
      {#if item.episode}
        <DialogArtEpisode id={item.id} number={item.episode.number} title={item.episode.title} />
      {/if}
    </DialogArtHeader>
  {/snippet}

  <DialogForm save={busy ? 'Saving…' : 'Set as cover image'} verb="save" {busy} confirm onsubmit={submit}
    oncancel={() => (open = false)} children={error ? notice : undefined} />
</Dialog>
