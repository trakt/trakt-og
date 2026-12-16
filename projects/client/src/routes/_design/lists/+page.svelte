<script lang="ts">
import { mediaImage } from '#lib/images/mediaImage.ts';
import OfficialListHeader from '#lib/components/lists/OfficialListHeader.svelte';
import EmptyState from '#lib/components/empty/EmptyState.svelte';
import WatchNowChips from '#lib/components/watchnow/WatchNowChips.svelte';
import DemoButton from '#lib/design/DemoButton.svelte';
import Specimen from '#lib/design/Specimen.svelte';
import Variant from '#lib/design/Variant.svelte';
import ListTransfer from '#lib/components/lists/ListTransfer.svelte';
import clone from '#lib/icons/regular/clone.svg?raw';
import postersIcon from '#lib/icons/regular/rectangle-vertical-history.svg?raw';
import fileExport from '#lib/icons/regular/file-export.svg?raw';
import { toBuiltInListView } from '#lib/lists/toBuiltInListView.ts';
import MediaList from '#lib/components/lists/MediaList.svelte';
import BuiltInListDialog from '#lib/components/lists/BuiltInListDialog.svelte';
import NewListDialog from '#lib/components/lists/NewListDialog.svelte';
import SmartListDialog from '#lib/components/lists/SmartListDialog.svelte';
import ListNotice from '#lib/components/lists/ListNotice.svelte';
import { PLACEHOLDER_AVATAR } from '#lib/users/placeholderAvatar.ts';
import ListOwnerTag from '#lib/components/lists/ListOwnerTag.svelte';
import ListTag from '#lib/components/lists/ListTag.svelte';
import ListTitleRow from '#lib/components/lists/ListTitleRow.svelte';
import ShareButton from '#lib/components/share/ShareButton.svelte';
import Icon from '#lib/icons/Icon.svelte';
import barsProgress from '#lib/icons/regular/bars-progress.svg?raw';
import filtersIcon from '#lib/icons/regular/filters.svg?raw';
import pencilIcon from '#lib/icons/regular/pen.svg?raw';
import thumbtackOutline from '#lib/icons/regular/thumbtack.svg?raw';
import thumbtack from '#lib/icons/solid/thumbtack.svg?raw';
import ListItemEdit from '#lib/components/lists/ListItemEdit.svelte';
import ListReorderControls from '#lib/components/lists/ListReorderControls.svelte';
import RankInput from '#lib/components/lists/RankInput.svelte';
import ListRow from '#lib/components/media/ListRow.svelte';
import DragGhost from '#lib/components/lists/DragGhost.svelte';
import { createDragReorder } from '#lib/lists/createDragReorder.svelte.ts';
import { moveItem } from '#lib/utils/moveItem.ts';
import { flip } from 'svelte/animate';
import { prefersReducedMotion } from 'svelte/motion';
import NotesDialog from '#lib/components/notes/NotesDialog.svelte';
import PosterGrid from '#lib/components/media/PosterGrid.svelte';
import SectionToolbar from '#lib/components/toolbar/SectionToolbar.svelte';
import ListItemPoster from '#lib/lists/ListItemPoster.svelte';
import { findListSort, listItemSorts, watchlistPickSorts } from '#lib/lists/listItemSorts.ts';
import { cleanupReasonText } from '#lib/lists/cleanupReasonText.ts';
import Dropdown from '#lib/components/dropdown/Dropdown.svelte';
import SortLabel from '#lib/components/sort/SortLabel.svelte';
import SortMenu from '#lib/components/sort/SortMenu.svelte';
import ListManageBar from '#lib/lists/ListManageBar.svelte';
import ListStats from '#lib/lists/ListStats.svelte';
import type { ListItemCard } from '#lib/lists/toListItemCard.ts';
import type { ListStatsItem } from '#lib/lists/toListStats.ts';
import type { OverlayState } from '#lib/overlay/createOverlay.svelte.ts';

const datePreferences = { order: 'mdy', hour24: false, timeZone: 'UTC', weekStartDay: 0 } as const;
const BLANK = ' ';
const cover = mediaImage({ type: 'show', id: 99080, slot: 'fanart', size: 'full' });

// Near the 500-character limit, taller than the poster, so it scrolls.
const longNotes = [
  'Still the best haunted-house movie set in space. Watched it again on the 4K disc and it looks like it was shot last year.',
  "The pacing is the point: almost an hour before the chestburster, and every minute of the slow build pays off. Ripley isn't the lead until the last act, which still surprises people. Skip the director's cut, the theatrical version is tighter. Pair it with Aliens for a double feature, then stop there.",
].join('\n\n');

const card = (key: number, title: string, slug: string, extra: Partial<ListItemCard> = {}): ListItemCard => {
  const href = `/movies/${slug}`;
  return {
    key,
    type: 'movie',
    id: key,
    href,
    title,
    sortFacts: { title, listedAt: '2026-11-01T00:00:00.000Z' },
    rank: key,
    listRuntime: 120,
    rating: 8.1,
    lines: [{ text: BLANK, href }, { text: BLANK, href }],
    noteTitle: { title },
    ...extra,
  };
};
const heat = card(3, 'Heat', 'heat-1995', {
  notes: "Watch the **director's cut** :fire:",
  lines: [{ rating: 8.19, votes: 12_400, href: '/movies/heat-1995' }, { text: BLANK, href: '/movies/heat-1995' }],
});
const alien = card(4, 'Alien', 'alien-1979', { notes: longNotes });
const aliens = card(5, 'Aliens', 'aliens-1986');
// Clean Up's reasons box under the title; Alien keeps its notes pill beside them.
const withReasons = (item: ListItemCard, ...reasons: Parameters<typeof cleanupReasonText>[0][]): ListItemCard => ({
  ...item,
  cleanupReasons: reasons.map(cleanupReasonText),
});
const flagged = [
  withReasons(alien, { type: 'age', years: 6 }, { type: 'taste' }),
  withReasons(heat, { type: 'rating', rating: 5.2 }),
  aliens,
];
// The site sorts read the real movies' scores, so these carry their real Trakt ids.
const scored = [heat, alien, aliens].map((item, i) => ({ ...item, id: [789, 295, 553][i] ?? item.id }));

let notesOpen = $state(false);
let notesDraft = $state('');
let notesItem = $state<ListItemCard>(alien);
const editNotes = (item: ListItemCard) => {
  notesItem = item;
  notesDraft = item.notes ?? '';
  notesOpen = true;
};

const duration = $derived(prefersReducedMotion.current ? 0 : 300);
const ranked = <T extends { readonly rank: number }>(rows: readonly T[]) => rows.map((row, i) => ({ ...row, rank: i + 1 }));
const moveTo = <T extends { readonly rank: number }>(rows: readonly T[], from: number, rank: number) =>
  ranked(moveItem(rows, from, Math.max(0, Math.min(rows.length - 1, rank - 1))));

let managed = $state.raw<readonly ListItemCard[]>(ranked([heat, alien, aliens]));
const move = (item: ListItemCard, next: number) =>
  (managed = moveTo(managed, managed.findIndex(({ key }) => key === item.key), next));
const managedDrag = createDragReorder({
  items: () => managed,
  key: (item) => item.key,
  selector: '[data-demo-item]',
  canDrag: () => true,
  drop: move,
});

let indexRows = $state.raw(
  ranked(['All-Time Favorites', 'Sci-Fi Club', 'Rainy Sundays'].map((name) => ({ key: name, name, rank: 0 }))),
);
const moveRow = (row: { key: string }, next: number) =>
  (indexRows = moveTo(indexRows, indexRows.findIndex(({ key }) => key === row.key), next));
const rowDrag = createDragReorder({
  items: () => indexRows,
  key: (row) => row.key,
  selector: '[data-demo-row]',
  canDrag: () => true,
  drop: moveRow,
});

let open = $state(false);
let demoSort = $state('imdb_votes');
let builtInOpen = $state(false);
let builtInPicks = $state(false);
const transferSource = toBuiltInListView({
  kind: 'watchlist',
  profile: { slug: 'og_tester', isPrivate: false },
  id: 13,
  itemCount: 12,
  commentCount: 0,
  sort: { by: 'rank', how: 'asc' },
});

// A signed-in viewer's stats bar, against a made-up library: 2 of 10 watched, 5 collected, then all of a 3-item list.
const items: ListStatsItem[] = Array.from({ length: 10 }, (_, i) => ({ type: 'movie', id: i + 1 }));
const library = (_: string, id: number): OverlayState => ({ watched: id <= 2, collected: id <= 5 });
const everything = (): OverlayState => ({ watched: true, collected: true });
const never = new Promise<null>(() => {});
const likeTarget = { id: 23, ownerSlug: 'og_tester', viewer: 'og_viewer' };
let mode = $state<'add' | 'edit' | 'unavailable'>('add');
let smartOpen = $state(false);
let noticeBusy = $state(false);
let smartMode = $state<'save' | 'limit' | 'edit'>('save');
const smartChips = [
  { id: 'genres', values: [{ text: 'Drama', without: false }, { text: 'Animation', without: true }] },
  { id: 'networks', values: [{ text: 'HBO', without: false }] },
  { id: 'ratings', values: [{ text: '75 - 100%', without: false }], site: 'trakt' as const },
];
const initial = {
  name: 'Sci-Fi Club',
  description: 'Picks for the monthly club.',
  privacy: 'public',
  allow_comments: true,
  display_numbers: true,
  sort_by: 'rank',
  sort_how: 'asc',
  collaborators: ['teodoro_2'],
};
const following = [{ slug: 'teodoro_2', name: 'Elsy Murphy (@teodoro_2)' }];
</script>

{#snippet edit(item: ListItemCard)}
  <RankInput name={item.title} rank={item.rank} onmove={(next) => move(item, next)} />
  <ListItemEdit name={item.title} rank={item.rank} total={managed.length} notes={Boolean(item.notes)} draggable
  changeRank={false} onmove={(next) => move(item, next)} ondrag={(event) => managedDrag.start(item, event)} onchangerank={() => {}} onremove={() => {}}
  onnotes={() => editNotes(item)} />
{/snippet}

{#snippet none()}{/snippet}

<!-- The OG references are screenshots on og-shots, outside the app. -->
<!-- eslint-disable svelte/no-navigation-without-resolve -->
<Specimen title="List picker"
  note="The summary's list button (once listed, it reads On 3 lists over the names on one line, lists them in a tooltip on its left only when they don't fit, and its pencil tile manages them; both tooltips hide while the picker is open), then the new list and edit list dialogs, and a watchlist's edit dialog. A VIP's watchlist offers For You and Clean Up as its default sort, which have one order, so the direction is off. Collaborator routes are Official-only, so another app's client ID edits without them.">
  <p>
    Local OG references: <a href="https://og-shots.trakt.tv/135/2d64380a-rails-add.png">Add list</a>,
    <a href="https://og-shots.trakt.tv/135/68548be2-rails-edit.png">Edit list</a> and
    <a href="https://og-shots.trakt.tv/135/5e5d9cba-rails-delete.png">Delete confirmation</a>.
  </p>
  <div class="sample">
    <MediaList target={{ type: 'movie', id: 1, title: 'Fight Club' }} variant="summary" />
  </div>
  <div class="buttons">
    <DemoButton onclick={() => { mode = 'add'; open = true; }}>Preview add</DemoButton>
    <DemoButton onclick={() => { mode = 'edit'; open = true; }}>Preview edit</DemoButton>
    <DemoButton onclick={() => { mode = 'unavailable'; open = true; }}>Preview edit, no collaborators</DemoButton>
    <DemoButton onclick={() => { builtInPicks = false; builtInOpen = true; }}>Preview watchlist edit</DemoButton>
    <DemoButton onclick={() => { builtInPicks = true; builtInOpen = true; }}>Preview VIP watchlist edit</DemoButton>
  </div>
</Specimen>

<Specimen title="Smart list editor"
  note="Save on a chart's Applied Filters or Filters panel keeps the filters as a smart list: a name, who sees it, and the filters it saves. At the limit, Save is off. Editing from the Lists page changes only the name and privacy.">
  <div class="buttons">
    <DemoButton onclick={() => { smartMode = 'save'; smartOpen = true; }}>Preview save</DemoButton>
    <DemoButton onclick={() => { smartMode = 'limit'; smartOpen = true; }}>Preview save at the limit</DemoButton>
    <DemoButton onclick={() => { smartMode = 'edit'; smartOpen = true; }}>Preview edit</DemoButton>
  </div>
</Specimen>

<Specimen title="List tags"
  note="How the viewer knows the owner (Friend, Following), then the list's status, tinted in its color: on a list row across from its name, and on a list page beside its title. Link, Featured and Me explain themselves in a tooltip. Featured marks the owner's top public list on their Lists page: the one their profile's Featured List box shows. Last, the owner's tag on someone else's pinned list, their avatar in the icon's place.">
  <div class="buttons">
    <ListTag relation="friend" /><ListTag relation="following" />
    {#each ['Private', 'Following', 'Official List', 'Smart', 'Link', 'Featured', 'Me'] as tag (tag)}<ListTag {tag} />{/each}
    <ListOwnerTag username="sean" avatar={PLACEHOLDER_AVATAR} />
  </div>
</Specimen>

<Specimen title="List title row" bleed
  note="A list page's title row, on a list and a smart list alike: the name and its tags, then the viewer's icons and outline buttons. Under 992px the buttons keep only their icons. A list with no description gets a rule in the description band's color under it. Pin, after Share, puts the list on the dashboard; pinned, it fills orange and reads Pinned.">
  <div class="states">
    <Variant label="The owner's list, no description">
      <ListTitleRow id="demo-list-title" name="Heist Night" href="/users/og_tester/lists/heist-night" ruled>
        {#snippet tags()}<span class="tag"><ListTag tag="Private" /></span>{/snippet}
        {#snippet actions()}
          <button type="button" class="action edit" aria-label="Edit"><Icon svg={pencilIcon} /></button>
          <span class="share"><ShareButton url="https://og.trakt.tv/users/og_tester/lists/heist-night" title="Heist Night" large={false} /></span>
          <button type="button" class="action pin" aria-label="Pin to dashboard" aria-pressed="false"><Icon svg={thumbtackOutline} /><span class="action-text">Pin</span></button>
          <a class="action progress" href="/users/og_tester/progress"><Icon svg={barsProgress} /><span class="action-text">Progress</span></a>
        {/snippet}
      </ListTitleRow>
    </Variant>
    <Variant label="The owner's smart list">
      <ListTitleRow id="demo-smart-title" name="HBO Dramas" href="/users/og_tester/smart-lists/hbo-dramas">
        {#snippet tags()}
          <span class="tag"><ListTag tag="Smart" /></span>
          <span class="tag"><ListTag tag="Private" /></span>
        {/snippet}
        {#snippet actions()}
          <button type="button" class="action edit" aria-label="Edit"><Icon svg={pencilIcon} /></button>
          <span class="share"><ShareButton url="https://og.trakt.tv/users/og_tester/smart-lists/hbo-dramas" title="HBO Dramas" large={false} /></span>
          <button type="button" class="action pin active" aria-label="Pin to dashboard" aria-pressed="true"><Icon svg={thumbtack} /><span class="action-text">Pinned</span></button>
          <a class="action" href="/shows/trending"><Icon svg={filtersIcon} /><span class="action-text">Open on Trending</span></a>
        {/snippet}
      </ListTitleRow>
    </Variant>
  </div>
</Specimen>

<Specimen title="List notice"
  note="A one-off offer over a list. Try the action: it shows Working… while busy.">
  <div class="states">
    <Variant label="A list an app stopped syncing, on its own page: it stays until converted">
      <div class="padded">
        <ListNotice action="Make it a smart list" busy={noticeBusy} onaction={() => (noticeBusy = !noticeBusy)}>
          Synced from <strong>Sonarr</strong>, which no longer updates Trakt lists. As a smart list it keeps 92% of its
          titles today and adds new ones that match on its own.
        </ListNotice>
      </div>
    </Variant>
  </div>
</Specimen>

<Specimen title="Official list header" bleed
  note="The cover over an official Trakt list, on its first item's fanart: Trakt with its Official label, then Worldwide and Joined 2010 like a profile's pills. The title row below carries the Official List tag.">

  <OfficialListHeader image={cover} />
</Specimen>

<Specimen title="Notes on posters"
  note="The owner's open notes bring a bar over the quick icons with manage mode's round edit and delete icons (delete asks first), and an Add Note pill shows when hovering a poster without notes. Long notes scroll.">
  <Variant label="Owner">
    <PosterGrid>
      {#each [heat, alien, aliens] as item (item.key)}
        <ListItemPoster {item} rank={item.rank} {datePreferences} oneditnotes={editNotes} ondeletenotes={() => {}} />
      {/each}
    </PosterGrid>
  </Variant>
  <Variant label="Visitor">
    <PosterGrid>
      {#each [heat, alien, aliens] as item (item.key)}
        <ListItemPoster {item} rank={item.rank} {datePreferences} />
      {/each}
    </PosterGrid>
  </Variant>
</Specimen>

<Specimen title="Sort menu"
  note="On a VIP's own watchlist, For You and Clean Up head the menu with a VIP label, and hovering one shows what it does in a tooltip on its left. A non-VIP owner sees them too, linking to VIP in a new tab. Then the everyday sorts, then a row per site and one for My Data that open their sorts beside them: on hover, on a tap, or with Enter or the right arrow (the left arrow comes back). The row holding the picked sort turns red, and the trigger shows a site's sort as its logo and short name.">
  <Dropdown joined section="Sort">
    {#snippet trigger()}<SortLabel sort={findListSort(demoSort)} />{/snippet}
    <SortMenu sorts={[...watchlistPickSorts, ...listItemSorts]} current={demoSort} onpick={(sort) => (demoSort = sort.by)} />
  </Dropdown>
</Specimen>

<Specimen title="Sorted by Clean Up"
  note="A VIP's own watchlist sorted by Clean Up: up to two reasons each title may be worth dropping sit in a box under its title, and a title with none has no box. For You orders the list without a line.">
  <PosterGrid>
    {#each flagged as item (item.key)}
      <ListItemPoster {item} sortBy="cleanup" rank={item.rank} {datePreferences} />
    {/each}
  </PosterGrid>
</Specimen>

<Specimen title="Sorted by a site"
  note="An IMDb, TMDB, Rotten Tomatoes or Metacritic sort writes the line under the title like the Trakt rating line, with the site's logo for the heart: the score, then its votes where the site gives any. Each poster reads its scores as it nears the screen, shimmering until then, and stays blank without one.">
  {#each listItemSorts.filter(({ site, by }) => site && site !== 'trakt' && !by.endsWith('_votes')) as { by: sortBy, label } (sortBy)}
    <Variant {label}>
      <PosterGrid>
        {#each scored as item (item.key)}
          <ListItemPoster {item} {sortBy} rank={item.rank} {datePreferences} />
        {/each}
      </PosterGrid>
    </Variant>
  {/each}
</Specimen>

<Specimen title="Sorted by My Data"
  note="My Rating, My Plays, My Watched Date and My Library Date write the line under the title from the signed-in viewer's own history, collection and ratings. A poster without any stays blank, and signed out every line is blank.">
  {#each listItemSorts.filter(({ group }) => group === 'mine') as { by: sortBy, label } (sortBy)}
    <Variant {label}>
      <PosterGrid>
        {#each [heat, alien, aliens] as item (item.key)}
          <ListItemPoster {item} {sortBy} rank={item.rank} {datePreferences} />
        {/each}
      </PosterGrid>
    </Variant>
  {/each}
</Specimen>

<Specimen title="Manage mode" bleed
  note="Rank inputs and the edit tiles on each poster, then what the title row shows in place of its icons: the count, reset, copy, move and delete. Drag a poster by its arrows: a copy lifts and follows the pointer, the others slide to make room, and its place stays faded until the poster lands. Esc puts it back.">

  <div class="padded managing">
    <div {@attach managedDrag.attach}>
      <PosterGrid>
        {#each managedDrag.items as item (item.key)}
          <div data-demo-item class={{ dragging: managedDrag.dragging === item.key }} animate:flip={{ duration }}>
            <ListItemPoster {item} {datePreferences} {edit} oneditnotes={editNotes} />
          </div>
        {/each}
      </PosterGrid>
    </div>
    {#if managedDrag.ghost}
      <DragGhost ghost={managedDrag.ghost} {duration} onlanded={managedDrag.landed}
        poster={managedDrag.ghost.item.image} />
    {/if}
  </div>
  <div class="padded">
  <ListManageBar count={12} busy={false} onreset={() => {}} ondelete={() => {}}>
    {#snippet transfers()}
      <ListTransfer source={{ ...transferSource, kind: 'personal', name: 'All-Time Favorites' }}
        query={{ types: [], genres: [], page: 1, limit: 120 }} sort={{ by: 'rank', how: 'asc' }} count={12} svg={clone} />
      <ListTransfer source={{ ...transferSource, kind: 'personal', name: 'All-Time Favorites' }}
        query={{ types: [], genres: [], page: 1, limit: 120 }} sort={{ by: 'rank', how: 'asc' }} count={12}
        svg={fileExport} move />
    {/snippet}
  </ListManageBar>
  </div>
</Specimen>

<Specimen title="Lists index reorder"
  note="The arrows and drag handle on the owner's lists index rows. Drag a row by its handle: a copy lifts and follows the pointer while the other rows slide to make room, and Esc puts it back.">
  <div {@attach rowDrag.attach}>
    {#each rowDrag.items as row (row.key)}
      <div data-demo-row class={{ dragging: rowDrag.dragging === row.key }} animate:flip={{ duration }}>
        {@render indexRow(row)}
      </div>
    {/each}
  </div>
  {#if rowDrag.ghost}
    <DragGhost ghost={rowDrag.ghost} {duration} onlanded={rowDrag.landed}>{@render indexRow(rowDrag.ghost.item)}</DragGhost>
  {/if}
</Specimen>

{#snippet indexRow(row: { key: string; name: string; rank: number })}
  <ListRow href="/users/og_tester/lists/all-time-favorites" name={row.name}
    owner={{ name: 'OG Tester', href: '/users/og_tester' }} posters={[{}, {}, {}, {}, {}]} itemCount={12}
    likeCount={3} likeTarget={{ id: 23, ownerSlug: 'og_tester', viewer: 'og_tester' }}>
    {#snippet reorderControls()}
      <ListReorderControls name={row.name} rank={row.rank} total={indexRows.length}
        onmove={(next) => moveRow(row, next)} ondrag={(event) => rowDrag.start(row, event)} />
    {/snippet}
  </ListRow>
{/snippet}

<Specimen title="List stats bar" bleed
  note="Watched and Collected show to any signed-in viewer, on personal and official lists alike. Signed out, the likes are a count with nothing to click.">
  <div class="states">
    <Variant label="Signed in, 2 of 10 watched, 5 collected">
      <SectionToolbar filters={none}>
        {#snippet stats()}
          <ListStats itemCount={10} stats={{ count: 10, runtime: 3844, items }} progress stateOf={library} likeCount={0}
            {likeTarget} comments={{ count: 0, href: '/users/og_tester/lists/heist-night/comments' }} />
        {/snippet}
      </SectionToolbar>
    </Variant>
    <Variant label="Official list, signed in">
      <SectionToolbar filters={none}>
        {#snippet stats()}
          <ListStats itemCount={10} stats={{ count: 10, runtime: 3844, items }} progress stateOf={library}
            likeCount={1_204} likeTarget={{ ...likeTarget, ownerSlug: undefined }}
            comments={{ count: 12, href: '/lists/official/heist-collection/comments' }} />
        {/snippet}
      </SectionToolbar>
    </Variant>
    <Variant label="Signed out">
      <SectionToolbar filters={none}>
        {#snippet stats()}
          <ListStats itemCount={10} stats={{ count: 10, runtime: 3844, items }} likeCount={1_204}
            likeTarget={{ ...likeTarget, viewer: null }}
            comments={{ count: 12, href: '/users/og_tester/lists/heist-night/comments' }} />
        {/snippet}
      </SectionToolbar>
    </Variant>
    <Variant label="Filtered to movies">
      <SectionToolbar filters={none}>
        {#snippet stats()}
          <ListStats itemCount={10} stats={{ count: 10, runtime: 3844, items }} progress stateOf={library}
            likeCount={1_204} {likeTarget} itemType="movie"
            comments={{ count: 12, href: '/users/og_tester/lists/heist-night/comments' }} />
        {/snippet}
      </SectionToolbar>
    </Variant>
    <Variant label="All of a 3-item list">
      <SectionToolbar filters={none}>
        {#snippet stats()}
          <ListStats itemCount={3} stats={{ count: 3, runtime: 481, items: items.slice(0, 3) }} progress
            stateOf={everything} likeCount={1_204} {likeTarget}
            comments={{ count: 12, href: '/users/og_tester/lists/heist-night/comments' }} />
        {/snippet}
      </SectionToolbar>
    </Variant>
    <Variant label="Stats still loading">
      <SectionToolbar filters={none}>
        {#snippet stats()}
          <ListStats itemCount={1_523} stats={never} progress stateOf={library} likeCount={3} {likeTarget} />
        {/snippet}
      </SectionToolbar>
    </Variant>
    <Variant label="Folded behind a chip under 992px wide (resize to see it)">
      <SectionToolbar filters={none} statsChip={{ svg: postersIcon, value: '10', label: 'Items' }}>
        {#snippet stats()}
          <ListStats itemCount={10} stats={{ count: 10, runtime: 3844, items }} progress stateOf={library} likeCount={0}
            {likeTarget} comments={{ count: 0, href: '/users/og_tester/lists/heist-night/comments' }} />
        {/snippet}
      </SectionToolbar>
    </Variant>
    <Variant label="Signed out">
      <SectionToolbar filters={none}>
        {#snippet stats()}
          <ListStats itemCount={57} stats={{ count: 57, runtime: 6012 }} likeCount={3}
            likeTarget={{ ...likeTarget, viewer: null }} />
        {/snippet}
      </SectionToolbar>
    </Variant>
  </div>
</Specimen>

<Specimen title="Applied streaming filters" bleed>
  <WatchNowChips tiles={[
    { kind: 'bundle', id: 'subscriptions', name: 'Streaming Subscriptions', country: 'US' },
    { kind: 'service', id: 'netflix', source: { name: 'Netflix', color: '#e50914' } },
  ]} />
</Specimen>

<Specimen title="Item's lists, empty"
  note="A title's lists page with nothing for the picked type is filtered out, with a link back to all lists.">
  <EmptyState action={{ href: '/movies/holes-2003/lists/all', text: 'See all lists' }} />
</Specimen>

<NotesDialog bind:open={notesOpen} bind:draft={notesDraft} item={notesItem.noteTitle} privacy="public"
  onsave={() => notesOpen = false} />
<BuiltInListDialog bind:open={builtInOpen} kind="watchlist" picks={builtInPicks} count={12} busy={false}
  description={undefined} sortBy={builtInPicks ? 'cleanup' : 'rank'} sortHow={builtInPicks ? 'desc' : 'asc'}
  onsave={() => builtInOpen = false} />
{#if smartOpen}
  <SmartListDialog bind:open={smartOpen} editing={smartMode === 'edit'} source="Trending shows" chips={smartChips}
    fanart={cover} atLimit={smartMode === 'limit'}
    initial={smartMode === 'edit' ? { name: 'HBO Dramas', privacy: 'public' } : undefined}
    onsave={() => (smartOpen = false)} />
{/if}
{#if open}
  {#if mode === 'add'}
    <NewListDialog bind:open title="Add to new list" {following} onsave={() => open = false} />
  {:else}
    <NewListDialog bind:open {following} initial={mode === 'unavailable' ? { ...initial, collaborators: [] } : initial}
  editing count={12}
  collaboratorsUnavailable={mode === 'unavailable'}
  onsave={() => open = false} />
  {/if}
{/if}

<style>
.sample {
  max-inline-size: var(--list-picker-width);
  margin-block: var(--gutter);
}

.padded {
  padding-inline: var(--design-canvas-padding);
}

/* The list page dims the quick icons while managing. */
.managing :global(.quick-icons > *) {
  opacity: var(--opacity-list-manage-quick-icons);
}

/* The list pages' dragged item's place: faded, and a lists index row keeps OG's red drop outline. */
.dragging {
  opacity: var(--list-reorder-drag-opacity);
}

[data-demo-row].dragging {
  opacity: 1;
  outline: var(--list-reorder-rank-border) solid var(--brand-primary);

  & > :global(*) {
    opacity: var(--list-reorder-drag-opacity);
  }
}

.states {
  display: grid;
  gap: var(--gutter);
  padding-block-start: var(--gutter);

  & :global(figcaption) {
    padding-inline: var(--design-canvas-padding);
  }
}

.buttons {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-sm-inline);
}
</style>
