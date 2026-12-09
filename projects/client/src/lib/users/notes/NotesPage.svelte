<script lang="ts">
import { trackDrilldowns } from '#lib/analytics/trackDrilldowns.ts';
import SeoHead from '#lib/seo/SeoHead.svelte';
import { toNotesSeo } from '#lib/users/notes/toNotesSeo.ts';
import { SvelteURLSearchParams } from 'svelte/reactivity';
import { page } from '$app/state';
import Container from '#lib/components/container/Container.svelte';
import Dropdown from '#lib/components/dropdown/Dropdown.svelte';
import SortDirection from '#lib/components/dropdown/SortDirection.svelte';
import EmptyState from '#lib/components/empty/EmptyState.svelte';
import { type ComponentProps, tick } from 'svelte';
import { removeNote } from '#lib/components/notes/removeNote.ts';
import NoteManage from '#lib/components/notes/NoteManage.svelte';
import NotesDialog from '#lib/components/notes/NotesDialog.svelte';
import { toast } from '#lib/components/toast/toast.svelte.ts';
import type { NoteView } from '#lib/users/notes/NoteView.ts';
import { createNoteOverlay } from '#lib/users/notes/createNoteOverlay.svelte.ts';
import NoteRow from '#lib/components/notes/NoteRow.svelte';
import Pagination from '#lib/components/pagination/Pagination.svelte';
import SectionToolbar from '#lib/components/toolbar/SectionToolbar.svelte';
import SubnavCount from '#lib/components/toolbar/SubnavCount.svelte';
import CappedCount from '#lib/components/toolbar/CappedCount.svelte';
import type { HeaderUser } from '#lib/components/header/HeaderUser.ts';
import { mediaTypeIconShift, mediaTypeIcons } from '#lib/icons/mediaTypeIcons.ts';
import postersIcon from '#lib/icons/regular/rectangle-vertical-history.svg?raw';
import userGroup from '#lib/icons/regular/user-group.svg?raw';
import heart from '#lib/icons/solid/heart.svg?raw';
import historyIcon from '#lib/icons/solid/clock-rotate-left.svg?raw';
import collection from '#lib/icons/trakt/collection-thick.svg?raw';
import type { DatePreferences } from '#lib/settings/DatePreferences.ts';
import type { ProfileUser } from '#lib/users/ProfileUser.ts';
import type { loadNotes } from '#lib/users/notes/loadNotes.ts';
import { noteTypes } from '#lib/users/notes/noteTypes.ts';
import { viewerFetch } from '../../auth/viewerFetch.ts';
import { ownsNote } from '#lib/users/notes/ownsNote.ts';
import type { ViewerSettings } from '#lib/settings/ViewerSettings.ts';

type Props = {
  data: Awaited<ReturnType<typeof loadNotes>> & {
    profile: ProfileUser;
    datePreferences: DatePreferences;
    isSelf: boolean;
    settings: ViewerSettings | null;
    user: HeaderUser | null;
  };
};
const { data }: Props = $props();
const edits = createNoteOverlay();
let editing = $state<NoteView | null>(null);
let open = $state(false);
let draft = $state('');
let section = $state<HTMLElement>();
const notes = $derived(data.notes.flatMap((note) => {
  const current = edits.state(note);
  return current ? [current] : [];
}));
const removed = $derived(data.notes.length - notes.length);
$effect(() => {
  // Clear optimistic edits and discard late writes when loader data or owner context changes.
  void data.notes;
  void data.isSelf;
  edits.clear();
  open = false;
  editing = null;
});
function edit(note: NoteView) {
  editing = note;
  draft = note.text;
  open = true;
}
async function refocus() {
  await tick();
  const active = document.activeElement;
  if (active && active !== document.body && active.checkVisibility() && !active.closest('[inert]')) return;
  const next = section?.querySelector<HTMLElement>('[data-note-row]:not([inert]) .note-manage button');
  (next ?? section)?.focus({ preventScroll: true });
}
async function save(note: NoteView, text: string) {
  if (!data.isSelf) return;
  open = false;
  const result = await edits.save({
    note,
    text,
    fetch: viewerFetch(),
    datePreferences: data.datePreferences,
    now: new Date().toISOString(),
  });
  if (result && !result.ok) toast.error(result.message);
  if (result?.ok && text.trim()) toast.success('Notes saved!');
  if (result && !text.trim()) void refocus();
}
const seo = $derived(toNotesSeo({ profile: data.profile, type: data.type }));
const title = $derived(seo.title);
type NoteType = keyof typeof noteTypes;
// The count takes the filtered type's icon and meaning color; All takes the poster stack.
const TRAKT_SHIFT = 'var(--quick-icon-trakt-shift)';
type TypeStat = Pick<ComponentProps<typeof SubnavCount>, 'svg' | 'tone' | 'iconShift' | 'iconScale'>;
const typeStats: Record<NoteType, TypeStat> = {
  all: { svg: postersIcon },
  movies: { svg: mediaTypeIcons.movie },
  shows: { svg: mediaTypeIcons.show, iconShift: mediaTypeIconShift('show') },
  seasons: { svg: mediaTypeIcons.season },
  episodes: { svg: mediaTypeIcons.episode },
  people: { svg: userGroup },
  history: { svg: historyIcon, tone: 'watched' },
  collection: { svg: collection, tone: 'collected', iconShift: TRAKT_SHIFT },
  ratings: { svg: heart, tone: 'rated' },
};
// The type menu's sections: All alone, the media items, then the profile's own activities.
const noteGroups = $derived<readonly { header?: string; types: readonly NoteType[] }[]>([
  { types: ['all'] },
  { header: 'Media', types: ['movies', 'shows', 'seasons', 'episodes', 'people'] },
  { header: 'Activities', types: ['history', 'collection', 'ratings'] },
]);
const filterHref = (type: string) => {
  const query = new SvelteURLSearchParams(page.url.search);
  query.delete('page');
  const search = query.size ? `?${query}` : '';
  return `/users/${data.profile.slug}/notes${type === 'all' ? '' : `/${type}`}${search}`;
};
</script>

<!-- Filter URLs keep the canonical profile slug and the current page size. -->
<!-- eslint-disable svelte/no-navigation-without-resolve -->
<SeoHead {...seo} />

<SectionToolbar>
  {#snippet filters()}
    <!-- The API ignores the type on someone else's notes read without a token. -->
    {#if data.depth === null}
    <Dropdown section="Notes">
      {#snippet trigger()}{noteTypes[data.type]}{/snippet}
      {#each noteGroups as { header, types }, i (header ?? 'all')}
        {#if i > 0}<hr />{/if}
        <ul>
          {#if header}<li class="header" role="presentation">{header}</li>{/if}
          {#each types as type (type)}
            <li><a href={filterHref(type)} aria-current={data.type === type ? 'page' : undefined}>{noteTypes[type]}</a></li>
          {/each}
        </ul>
      {/each}
    </Dropdown>
    {/if}
  {/snippet}
  {#snippet stats()}
    {#if data.depth !== null}
      <CappedCount {...typeStats[data.type]} depth={data.depth} signedIn={data.user !== null} />
    {:else}
      <SubnavCount {...typeStats[data.type]} count={Math.max(0, data.itemCount - removed)} noun="note" tooltip="Notes" />
    {/if}
  {/snippet}
  {#snippet summary()}
    <span class="sort">
      <Dropdown joined section="Sort">
        {#snippet trigger()}Added Date{/snippet}
        <ul><li><a href={page.url.pathname + page.url.search} aria-current="page">Added Date</a></li></ul>
      </Dropdown>
      <SortDirection joined descending disabled />
    </span>
  {/snippet}
</SectionToolbar>
<section class="notes" aria-label={title} bind:this={section} tabindex="-1"
  {@attach trackDrilldowns({ source: 'notes' })}>
  <Container>
    {#if data.page.type === 'paginated'}<Pagination meta={data.page} label="Notes pages" />{/if}
    {#each notes as note (note.id)}
      <div data-note-row out:removeNote onoutroend={refocus}>
      <NoteRow {note} datePreferences={data.datePreferences}>
        {#snippet manage()}
          {#if ownsNote(data.settings?.user.ids.trakt, note.author)}
            <NoteManage busy={edits.busy(note.id)} onedit={() => edit(note)} ondelete={() => save(note, '')} />
          {/if}
        {/snippet}
      </NoteRow>
      </div>
    {:else}<EmptyState />{/each}
    {#if data.page.type === 'paginated'}<Pagination meta={data.page} label="Notes pages" />{/if}
  </Container>
</section>
{#if editing && data.isSelf}
  <NotesDialog bind:open bind:draft item={editing.item} privacy={editing.privacy}
  onsave={(text) => { if (editing) void save(editing, text); }}
  ondelete={() => { if (editing) void save(editing, ''); }} />
{/if}

<style>
.sort {
  display: flex;
  align-items: center;
}

.notes {
  padding-block: var(--note-padding);
}
.notes :global(nav) {
  margin-block: var(--space-panel);
}
/* The top pagination sits right under the section's own padding, like History's. */
.notes :global(nav:first-child) {
  margin-block-start: 0;
}
</style>
