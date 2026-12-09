<script lang="ts">
import { resolve } from '$app/paths';
import { page } from '$app/state';
import { ogRepoUrls } from '#lib/about/ogRepoUrls.ts';
import { chartFilters } from '#lib/charts/chartFilters.ts';
import LinkButton from '#lib/components/button/LinkButton.svelte';
import Icon from '#lib/icons/Icon.svelte';
import spaceStationMoon from '#lib/icons/solid/space-station-moon.svg?raw';
import Container from '#lib/components/container/Container.svelte';
import Dropdown from '#lib/components/dropdown/Dropdown.svelte';
import EmptyNote from '#lib/components/empty/EmptyNote.svelte';
import LoadFailed from '#lib/components/empty/LoadFailed.svelte';
import EmptyState from '#lib/components/empty/EmptyState.svelte';
import NoResults from '#lib/components/empty/NoResults.svelte';
import AdvancedFiltersToggle from '#lib/components/filters/AdvancedFiltersToggle.svelte';
import { type AdvancedFilters, emptyFilters } from '#lib/components/filters/advancedFilters.ts';
import FadeHideItems from '#lib/components/filters/FadeHideItems.svelte';
import DividersToggle from '#lib/components/filters/DividersToggle.svelte';
import FadeHideMenu from '#lib/components/filters/FadeHideMenu.svelte';
import { type FadeHide, type FadeHideOption, fadeHideOptions, matchesFadeHide } from '#lib/components/filters/fadeHide.ts';
import { filterChips } from '#lib/components/filters/filterChips.ts';
import FilterMenu from '#lib/components/filters/FilterMenu.svelte';
import FilterChips from '#lib/components/filters/FilterChips.svelte';
import FiltersPanel from '#lib/components/filters/FiltersPanel.svelte';
import { filterTags } from '#lib/components/filters/filterTags.ts';
import ParentalGuideFilter from '#lib/components/filters/ParentalGuideFilter.svelte';
import type { ParentalLimits } from '#lib/components/filters/parentalGuide.ts';
import { parentalPresets } from '#lib/components/filters/parentalPreset.ts';
import { withoutFilterTag } from '#lib/components/filters/withoutFilterTag.ts';
import TermsFilter from '#lib/components/filters/TermsFilter.svelte';
import GlassAction from '#lib/components/glass-action/GlassAction.svelte';
import LoadingOverlay from '#lib/components/loading/LoadingOverlay.svelte';
import PosterCard from '#lib/components/media/PosterCard.svelte';
import PosterGrid from '#lib/components/media/PosterGrid.svelte';
import { quickIconFill } from '#lib/components/media/quickIconFill.ts';
import Pagination from '#lib/components/pagination/Pagination.svelte';
import RatingPopover from '#lib/components/rating/RatingPopover.svelte';
import { RATING_LABELS } from '#lib/components/rating/ratingPrompt.ts';
import { watchedFirst } from '#lib/components/rating/watchedFirst.ts';
import RailGroup from '#lib/components/sidebar/RailGroup.svelte';
import ToggleChips from '#lib/components/toggle-chips/ToggleChips.svelte';
import SectionToolbar from '#lib/components/toolbar/SectionToolbar.svelte';
import SubnavCount from '#lib/components/toolbar/SubnavCount.svelte';
import CappedCount from '#lib/components/toolbar/CappedCount.svelte';
import DemoButton from '#lib/design/DemoButton.svelte';
import DemoToggle from '#lib/design/DemoToggle.svelte';
import Specimen from '#lib/design/Specimen.svelte';
import Variant from '#lib/design/Variant.svelte';
import tvRetro from '#lib/icons/regular/tv-retro.svg?raw';
import heartOutline from '#lib/icons/regular/heart.svg?raw';
import heart from '#lib/icons/solid/heart.svg?raw';
import { creditHideOptions } from '#lib/people/creditHideOptions.ts';
import { traktUrls } from '#lib/traktUrls.ts';
import { mediaImage } from '#lib/images/mediaImage.ts';
import { samples } from './fixtures.ts';

const { data } = $props();

const chipOptions = [
  { id: 'community', label: 'Community', swatch: 'var(--color-quality-community)' },
  { id: 'you', label: 'You', swatch: 'var(--color-quality-you)' },
  { id: 'imdb', label: 'IMDb', swatch: 'var(--color-quality-imdb)' },
  { id: 'tmdb', label: 'TMDB', swatch: 'var(--color-quality-tmdb)', count: 3 },
];
let chipOne = $state('community');
let chipMany = $state<readonly string[]>(['community', 'you']);
let chipBusy = $state(false);

const shows = $derived(
  data.trending.map(({ show }) => ({
    id: show.ids.trakt,
    href: `/shows/${show.ids.slug}`,
    title: show.title,
    image: mediaImage({ type: 'show', id: show.ids.trakt, slot: 'poster', size: 'thumb' }),
    rating: show.rating ?? undefined,
  })),
);

// Sidebar tools: the eye and the funnel, which opens a trending chart's filters panel.
const panelId = $props.id();
const config = chartFilters({ type: 'shows', chart: 'trending', period: 'weekly', now: new Date() });
let collapsed = $state(false);
let savable = $state(true);
let calendarSave = $state(false);
let panelOpen = $state(false);
let nightShading = $state(false);
let tour = $state(true);
let funnel = $state<HTMLButtonElement>();
let filters = $state<AdvancedFilters>(emptyFilters);
let chartFadeHide = $state<FadeHide>({ fade: [], hide: [] });
const filterCount = $derived(
  filterChips({ filters, sources: new Map(), country: 'us', favorites: [] }).length,
);
function closePanel() {
  panelOpen = false;
  funnel?.focus();
}

// The parental guide as the panel shows it: off, on a preset and on a custom mix.
let parentalOff = $state<ParentalLimits>({});
let parentalKids = $state<ParentalLimits>(parentalPresets.kids);
let parentalCustom = $state<ParentalLimits>({ nudity: 0, violence: 2, frightening: 3 });

// Applied filters as the sidebar lists them, every kind of chip once.
let chipFilters = $state<AdvancedFilters>({
  ...emptyFilters,
  genres: { values: ['drama', 'comedy'], mode: 'any', excluded: ['crime'] },
  certifications: { values: ['tv-ma'], mode: 'none' },
  imdb_ratings: [7, 10],
  letterboxd_ratings: [3.5, 5],
  mal_ratings: [8, 10],
  parental: { nudity: 0, violence: 1 },
});

// The toolbar over a grid: terms and the eye fade or hide cards by the viewer's state.
let terms = $state('');
let dividersShown = $state(true);
let fadeHide = $state<FadeHide>({ fade: ['watched'], hide: [] });
let tooLong = $state(false);
let libraryFailed = $state(false);
const LIBRARY_HIDES: readonly FadeHideOption[] = ['collected', 'collecting', 'uncollected'];
const shownFadeHide = $derived(
  tooLong
    ? { ...fadeHide, hide: [] }
    : libraryFailed
      ? { ...fadeHide, hide: fadeHide.hide.filter((id) => !LIBRARY_HIDES.includes(id)) }
      : fadeHide,
);
const hideDisabled = (id: FadeHideOption) =>
  tooLong
    ? 'This is too large to use this filter'
    : libraryFailed && LIBRARY_HIDES.includes(id)
      ? "Couldn't load your library"
      : undefined;
const cards = $derived(
  samples.flatMap((sample, index) => {
    const show = shows.at(index);
    if (!show) return [];
    const fill = quickIconFill({
      state: sample.state,
      airedEpisodes: sample.state.watchedEpisodes === 1 ? 2 : 99,
      datePreferences: data.datePreferences,
    });
    const matches = (ids: readonly FadeHideOption[]) => ids.some((id) => matchesFadeHide(id, sample.state, fill));
    return [{ ...sample, show, fill, faded: matches(shownFadeHide.fade), hidden: matches(shownFadeHide.hide) }];
  }).filter((card) => !card.hidden && card.show.title.toLowerCase().includes(terms.trim().toLowerCase())),
);
let media = $state('All');

let soloTerms = $state('');

// A person's credits menu: the same options under Fade and Hide, with the release ones in their own group.
type CreditOption = (typeof creditHideOptions)[number]['id'];
let credits = $state<{ fade: CreditOption[]; hide: CreditOption[] }>({ fade: ['watched'], hide: ['self'] });
const creditsCount = $derived(credits.fade.length + credits.hide.length);
// A Fade-only menu, like History, Library and Ratings.
let fadeOnly = $state<FadeHide>({ fade: ['rated'], hide: [] });

const pagination = $derived({ current: Number(page.url.searchParams.get('page') ?? 6), total: 40 });

let rated = $state<number | null>(9);
let unrated = $state<number | null>(null);
const rateHint = (value: number | null) =>
  value ? `Your rating\n${value} · ${RATING_LABELS[value]}` : 'Rate this movie\nWhat did you think?';
const locked = watchedFirst({ watched: false }, 'rate');

let overlayVisible = $state(false);
function showOverlay() {
  overlayVisible = true;
  setTimeout(() => (overlayVisible = false), 2000);
}
</script>

{#snippet tools()}
  <FadeHideMenu value={chartFadeHide} options={fadeHideOptions} cookie="design-shows"
  onchange={(next) => (chartFadeHide = next)} />
  <AdvancedFiltersToggle bind:open={panelOpen} bind:button={funnel} controls="{panelId}-filters"
  active={filterCount > 0} count={filterCount} />
{/snippet}

{#snippet mediaFilter()}
  <Dropdown section="Media">
    {#snippet trigger()}{media}{/snippet}
    <ul>
      {#each ['All', 'Shows', 'Movies'] as option (option)}
        <li><button type="button" aria-current={option === media} onclick={() => (media = option)}>{option}</button></li>
      {/each}
    </ul>
  </Dropdown>
{/snippet}
{#snippet toolbarStats()}
  <SubnavCount svg={tvRetro} count={cards.length} noun="show" tooltip="Shows" />
  <SubnavCount svg={heart} count={12} noun="rating" tooltip="Ratings" tone="rated" />
{/snippet}
{#snippet cappedSignedOut()}
  <CappedCount depth={25} svg={tvRetro} signedIn={false} />
{/snippet}
{#snippet cappedSignedIn()}
  <CappedCount depth={25} svg={tvRetro} signedIn />
{/snippet}
{#snippet filterIcons()}
  <span class="filter-icons">
  <TermsFilter bind:terms />
  <FadeHideMenu value={shownFadeHide} options={fadeHideOptions} cookie="design-list"
    {hideDisabled}
    onchange={(next) => (fadeHide = next)} />
</span>
{/snippet}

{#snippet summaryRate({ value }: { value: number | null })}
  <GlassAction presentational glass icon={value ? heart : heartOutline}
  color={value ? `var(--rating-${value})` : undefined}>{value ?? 'Rate'}</GlassAction>
{/snippet}

<Specimen title="Sidebar tools" bleed
  note="A chart or calendar sidebar's eye and funnel, right of the page title, or stacked in the collapsed rail. The eye is only there signed in. The funnel (or the a key) opens the filters panel, or signs a signed-out visitor in first; the streaming services shimmer until they load, and Networks and Studios search as you type (a studio's chip shows its name once the browser has looked it up). On a chart a smart list can come from, a signed-in member also gets Save before Reset; a calendar's Save keeps them as a saved filter.">
  <div class="knob">
    <DemoToggle bind:checked={collapsed}>Collapsed rail</DemoToggle>
    <DemoToggle bind:checked={savable}>Save</DemoToggle>
    <DemoToggle bind:checked={calendarSave}>On a calendar</DemoToggle>
  </div>
  <div class="frame">
    {#if collapsed}
      <div class="rail"><RailGroup tools>{@render tools()}</RailGroup></div>
    {:else}
      <div class="sidebar"><div class="tools">{@render tools()}</div></div>
    {/if}
    {#if panelOpen}
      <FiltersPanel id="{panelId}-filters" open={panelOpen} {config} {filters} country="us" favorites={[]}
        onchange={(next) => (filters = next)} onclose={closePanel} onsave={savable ? () => {} : undefined}
        saveAs={calendarSave ? 'filters' : 'smart-list'} />
    {/if}
  </div>
</Specimen>

<Specimen title="Parental guide" row
  note="The filters panel's last section, on its background and at its width. A cell sets the most a row allows, and pressing it again clears the row. Kids and Teens fill every row, and editing a row turns the preset off.">
  <Variant label="Off">
    <div class="filter-panel"><ParentalGuideFilter value={parentalOff} onchange={(next) => (parentalOff = next)} /></div>
  </Variant>
  <Variant label="Kids">
    <div class="filter-panel"><ParentalGuideFilter value={parentalKids} onchange={(next) => (parentalKids = next)} /></div>
  </Variant>
  <Variant label="Custom">
    <div class="filter-panel">
      <ParentalGuideFilter value={parentalCustom} onchange={(next) => (parentalCustom = next)} />
    </div>
  </Variant>
</Specimen>

<Specimen title="Applied filter chips"
  note="A chart or calendar sidebar's Applied Filters, one chip per filter: values comma-separated with left-out ones struck through, a chip that only leaves values out in grey, a rating range led by its site's logo. Long lists end in an ellipsis; hover for the whole list. Remove one to see the rest stay.">
  <div class="chip-sidebar">
    <FilterChips chips={filterTags(chipFilters)} onremove={(id) => (chipFilters = withoutFilterTag(chipFilters, id))} />
  </div>
</Specimen>

<Specimen title="Toolbar filters" bleed
  note="A list toolbar's terms box and eye over its grid, with its count in the middle: the icon and number only, the noun in its tooltip. Watched starts faded; try Hide, or type part of a title. A list too long to read whole turns Hide off, and each Hide icon's tooltip says why. When the viewer's library fails to load, only its Hide icons go off, until a later check loads it.">
  <div class="knob">
    <DemoToggle bind:checked={tooLong}>List too long</DemoToggle>
    <DemoToggle bind:checked={libraryFailed}>Library failed to load</DemoToggle>
  </div>
  <SectionToolbar filters={mediaFilter} stats={toolbarStats} summary={filterIcons} />
  <section class="grid">
    <Container>
      <PosterGrid columns={6}>
        {#each cards as card (card.show.id)}
          <PosterCard href={card.show.href} title={card.show.title} image={card.show.image} subtitles={[card.label]}
            userRating={card.state.rating} faded={card.faded} icons={{ fill: card.fill, rating: card.show.rating }} />
        {/each}
      </PosterGrid>
    </Container>
  </section>
</Specimen>

<Specimen title="Capped list count" bleed
  note="Someone else's list when the API sent only its newest items (X-Visitor-Depth): the count says 25 most recent, and the sorts and filters the API ignores are gone. Signed out, the red Sign In (a LinkButton link that starts sign-in on click) shows the rest.">
  <Variant label="Signed out">
    <SectionToolbar filters={mediaFilter} stats={cappedSignedOut} />
  </Variant>
  <Variant label="Signed in">
    <SectionToolbar filters={mediaFilter} stats={cappedSignedIn} />
  </Variant>
</Specimen>

<Specimen title="Toggle chips" row
  note="A row of chips in the dropdown trigger's look, the picked ones washed red. One picks a single chip, like Discover's Movies and Shows; Several lets any number stay on, like the Quality chart's lines. A busy chip is waiting on a load.">
  <Variant label="One">
    <ToggleChips label="Line" options={chipOptions} bind:selected={chipOne} />
  </Variant>
  <Variant label="Several">
    <div class="chips-demo">
      <ToggleChips label="Lines" multiple options={chipOptions.map((option) => ({ ...option, busy: chipBusy && option.id === 'imdb' }))}
        bind:selected={chipMany} />
      <DemoToggle bind:checked={chipBusy}>IMDb busy</DemoToggle>
    </div>
  </Variant>
</Specimen>

<Specimen title="Terms filter" note="Opens a small panel; Apply or Enter filters to the term, and T opens it from anywhere.">
  <div class="toolbar">
    <TermsFilter bind:terms={soloTerms} />
  </div>
</Specimen>

<Specimen title="Toggle dividers"
  note="Shows or hides a page's dividers, red and slashed through while they're hidden, and remembers it in a cookie. History, Library and Ratings share the day dividers' cookie; list pages keep their own for the sort dividers, and show the icon only on a sort that divides.">
  <div class="toolbar">
    <DividersToggle bind:shown={dividersShown} cookie="design-dividers" label="Sort dividers" />
  </div>
</Specimen>

<Specimen title="Credits filter menu"
  note="A person's credits toolbar: one list, each row ending in a Fade icon and a Hide icon, named once in the Show All row. A row fades or hides, never both: try Hide on Watched. The menu stays open while you pick. Rules divide the groups, with release and Self last.">
  <div class="toolbar">
    <FilterMenu active={creditsCount > 0} count={creditsCount}>
      <FadeHideItems value={credits} fadeOptions={creditHideOptions} onchange={(next) => (credits = next)} />
    </FilterMenu>
  </div>
</Specimen>

<Specimen title="Fade-only filter menu"
  note="History, Library and Ratings fade but don't hide: each row keeps the Fade icon, still named in the Show All row, and a click anywhere on the row toggles it.">
  <div class="toolbar">
    <FilterMenu active={fadeOnly.fade.length > 0} count={fadeOnly.fade.length}>
      <FadeHideItems value={fadeOnly} fadeOptions={fadeHideOptions} hideOptions={[]} onchange={(next) => (fadeOnly = next)} />
    </FilterMenu>
  </div>
</Specimen>

<Specimen title="Link buttons" row
  note="The links open another site in a new tab, as the about page and the error pages use them. Click the toggles: off is an empty box, on a checked box tinted red, as the live page's options.">
  <Variant label="Primary, an ask card">
    <div class="ground panel">
      <LinkButton href={ogRepoUrls.newBug}>Report a bug</LinkButton>
    </div>
  </Variant>
  <Variant label="Developer, the API band">
    <div class="ground panel">
      <LinkButton href={traktUrls.developer} variant="developer">Developer portal</LinkButton>
    </div>
  </Variant>
  <Variant label="Outline, the commits">
    <div class="ground home">
      <LinkButton href={ogRepoUrls.commits} variant="outline">Full commit history on GitHub</LinkButton>
    </div>
  </Variant>
  <Variant label="Tinted, an error page">
    <div class="ground error" style:--link-button-tint="var(--color-error-scene-matrix-accent)">
      <LinkButton href={traktUrls.status} variant="tinted" arrow={false}>
        <Icon svg={spaceStationMoon} /> Status
      </LinkButton>
    </div>
  </Variant>
  <Variant label="Toggles, the live page">
    <div class="ground home toggles">
      <LinkButton variant="outline" pressed={nightShading} onclick={() => (nightShading = !nightShading)}>
        Night shading
      </LinkButton>
      <LinkButton variant="outline" pressed={tour} onclick={() => (tour = !tour)}>Tour when idle</LinkButton>
    </div>
  </Variant>
</Specimen>

<Specimen title="Pagination" bleed
  note="Page 6 of 40, with ellipses between the ends and the pages around the current one. Each link reloads this page on its number.">
  <section class="pages">
    <Container>
      <Pagination meta={pagination} label="Ratings pages" />
    </Container>
  </section>
</Specimen>

<Specimen title="Rating on a summary" row
  note="The ratings strip's Rate button. Arrow keys preview a heart; Enter or Space saves it.">
  <Variant label="Rated">
    <div class="stats-bar">
      <RatingPopover label="Rate Fight Club" value={rated} variant="summary" hint={rateHint}
        onrate={(n) => (rated = n)} trigger={summaryRate} />
    </div>
  </Variant>
  <Variant label="Not rated">
    <div class="stats-bar">
      <RatingPopover label="Rate Fight Club" value={unrated} variant="summary" hint={rateHint}
        onrate={(n) => (unrated = n)} trigger={summaryRate} />
    </div>
  </Variant>
  <Variant label="Locked until watched">
    <div class="stats-bar">
      <RatingPopover label="Rate Fight Club" value={null} variant="summary" {locked} onrate={() => {}}
        trigger={summaryRate} />
    </div>
  </Variant>
  <Variant label="Saving">
    <div class="stats-bar">
      <RatingPopover label="Rate Fight Club" value={rated} variant="summary" busy hint={rateHint} onrate={() => {}}
        trigger={summaryRate} />
    </div>
  </Variant>
</Specimen>

<Specimen title="Rating on a poster"
  note="The percentage on a card's quick-icon bar opens the same meter, with your own rating for this show. Signed out, it starts sign-in.">
  {@const show = shows.at(0)}
  {#if show}
    <div class="poster">
      <PosterGrid columns={6}>
        <PosterCard href={show.href} title={show.title} image={show.image}
          icons={{ fill: quickIconFill({ state: {} }), rating: show.rating,
            ratingTarget: { type: 'show', id: show.id, title: show.title } }} />
      </PosterGrid>
    </div>
  {/if}
</Specimen>

<Specimen title="Empty states"
  note="One part per reason a section is empty; see the design system rules. A dashboard panel's not started is its film prompt (the dashboard page shows each).">
  <Variant label="Nothing there: someone else's, or none to show">
    <div class="ground surface">
      <EmptyState />
    </div>
  </Variant>
  <Variant label="Not started, off the dashboard: your own, with a way to start">
    <div class="ground surface">
      <EmptyState action={{ href: resolve('/movies/[chart=chart]/[[period]]', { chart: 'trending' }), text: 'Find a movie' }} />
    </div>
  </Variant>
  <Variant label="Didn't load">
    <div class="ground surface">
      <LoadFailed what="Up Next" onretry={() => new Promise((done) => setTimeout(done, 1500))} />
    </div>
  </Variant>
  <Variant label="Didn't load, rate limited: the API answered 429">
    <div class="ground surface">
      <LoadFailed what="Up Next" error={{ message: 'Rate limited', rateLimited: true }}
        onretry={() => new Promise((done) => setTimeout(done, 1500))} />
    </div>
  </Variant>
  <Variant label="Didn't load, with a way out: a list whose saved filters break its read">
    <div class="ground surface">
      <LoadFailed what="This list with these filters" action={{ onclick: () => {}, text: 'Clear filters' }} />
    </div>
  </Variant>
  <Variant label="Didn't load, in a chart's frame">
    <div class="ground frame-page">
      <LoadFailed what="Trending" inFrame onretry={() => new Promise((done) => setTimeout(done, 1500))} />
    </div>
  </Variant>
  <Variant label="Filtered out">
    <div class="ground surface">
      <EmptyState action={{ onclick: () => {}, text: 'Clear filters' }} />
    </div>
  </Variant>
  <Variant label="Filtered out on the charts and search frames: OG's hooded figure">
    <div class="ground frame-page">
      <NoResults action={{ onclick: () => {}, text: 'Clear filters' }} />
    </div>
  </Variant>
  <Variant label="Inline: a menu, picker or dialog">
    <div class="ground surface">
      <EmptyNote>No matching lists.</EmptyNote>
    </div>
  </Variant>
</Specimen>

<Specimen title="Page loader" row note="The loader veils the whole window, as while a list saves.">
  <DemoButton onclick={showOverlay}>Show the page loader for 2s</DemoButton>
</Specimen>

<LoadingOverlay visible={overlayVisible} />

<style>
.filter-panel {
  inline-size: var(--sidebar-panel-width);
  padding: var(--sidebar-padding);
  background-color: var(--color-filter-panel-bg);
  color: var(--color-frame-ink);
}

.chip-sidebar {
  inline-size: var(--sidebar-width);
  padding: var(--sidebar-padding);
  background-color: var(--color-sidebar-bg);
}

.knob {
  padding: var(--design-canvas-padding);
}

.chips-demo {
  display: grid;
  justify-items: start;
  gap: var(--space-sm-block);
}

.frame {
  display: flex;
  align-items: start;
  background-color: var(--color-frame-page);
  color: var(--color-frame-ink);
}

.sidebar,
.rail {
  align-self: stretch;
  border-inline-end: 1px solid var(--color-frame-line);
  background-color: var(--color-sidebar-bg);
}

.sidebar {
  inline-size: var(--sidebar-width);
  padding: var(--sidebar-padding-top) var(--sidebar-padding) var(--sidebar-padding);
}

.tools {
  display: flex;
  justify-content: end;
  gap: var(--space-tools);
}

.rail {
  inline-size: var(--sidebar-rail-width);
  padding-block: var(--sidebar-padding-top);
}

.filter-icons {
  display: flex;
  align-items: center;
  gap: var(--list-filter-icon-gap);
}

.grid,
.pages {
  display: flow-root;
  padding-block: var(--space-panel);
}

.toolbar {
  display: flex;
  padding: var(--toolbar-padding) var(--gutter);
  background: var(--color-toolbar-bg);
}

.ground {
  padding: var(--gutter);
}

.toggles {
  display: flex;
  gap: var(--space-sm-inline);
}

.panel {
  background: var(--color-panel-gray);
}

.home {
  background: var(--color-home-bg);
  color: var(--color-home-text);
}

.error {
  background: var(--color-error-scene-matrix);
  color: var(--color-error-scene-text);
}

.surface {
  background-color: var(--color-surface);
}

.frame-page {
  background-color: var(--color-frame-page);
}

.stats-bar {
  display: flex;
  padding: var(--space-lg-block) var(--gutter);
  background-color: var(--color-stats-bar);
  color-scheme: dark;
  color: var(--color-text-inverse);
}

.poster {
  max-inline-size: var(--container-lg);
}
</style>
