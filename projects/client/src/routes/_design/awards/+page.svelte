<script lang="ts">
import { duneAwardRows, onlyMurdersAwardRows, severanceAwardRows } from '#lib/awards/awardFixtures.ts';
import AwardTiles from '#lib/awards/AwardTiles.svelte';
import AwardCeremony from '#lib/awards/AwardCeremony.svelte';
import { toAwardPill } from '#lib/awards/toAwardPill.ts';
import { toAwards } from '#lib/awards/toAwards.ts';
import { toAwardTiles } from '#lib/awards/toAwardTiles.ts';
import { toAwardCeremonies } from '#lib/awards/toAwardCeremonies.ts';
import Container from '#lib/components/container/Container.svelte';
import FanartHeader from '#lib/components/media/FanartHeader.svelte';
import SectionNav from '#lib/components/summary/SectionNav.svelte';
import SummaryTitle from '#lib/components/summary/SummaryTitle.svelte';
import Specimen from '#lib/design/Specimen.svelte';
import Variant from '#lib/design/Variant.svelte';
import chartSimple from '#lib/icons/regular/chart-simple.svg?raw';
import { mediaImage } from '#lib/images/mediaImage.ts';
import StatsSection from '#lib/stats/StatsSection.svelte';
import type { Snippet } from 'svelte';
import { noWayHome } from '../summary/fixtures.ts';

const dune = {
  title: 'Dune: Part Two',
  year: 2024,
  certification: 'PG-13',
  href: '/movies/dune-part-two-2024',
  fanart: mediaImage({ type: 'movie', id: 537449, slot: 'fanart', size: 'full' }),
  awards: toAwards(duneAwardRows),
};
const severance = {
  title: 'Severance',
  year: 2022,
  certification: 'TV-MA',
  href: '/shows/severance',
  fanart: mediaImage({ type: 'show', id: 154997, slot: 'fanart', size: 'full' }),
  awards: toAwards(severanceAwardRows),
};
const pill = (awards: Parameters<typeof toAwardPill>[0], href: string) => {
  const headline = toAwardPill(awards);
  return headline ? { ...headline, href: `${href}/awards` } : undefined;
};
const noWayHomeAwards = {
  count: null,
  text: 'Oscar nominee',
  won: false,
  wins: 0,
  nominations: 1,
  href: `${noWayHome.href}/awards`,
};
const onlyMurders = toAwards(onlyMurdersAwardRows);
const duneCeremonies = toAwardCeremonies(dune.awards, 'mdy');
const onlyMurdersCeremonies = toAwardCeremonies(onlyMurders, 'mdy');
const sidebar = [
  { label: 'Overview', href: '#overview' },
  ...duneCeremonies.map(({ slug, name, count }) => ({ label: name, href: `#${slug}`, count })),
];
</script>

{#snippet column(content: Snippet)}
  <Container><div class="column">{@render content()}</div></Container>
{/snippet}

<Specimen title="Tag bar" bleed
  note="A movie's or show's headline award joins its tag bar after the collection and before Post Credits: bronze with gold type for a win, gunmetal for nominations only. Hover it for the totals when they say more than the part (not on a lone nomination); click it for the awards page. Directors only, as on trakt-web: everyone else gets no pill, and the page 404s.">
  <Variant label="Win">
    <FanartHeader image={dune.fanart}>
      <SummaryTitle title={dune.title} year={dune.year} certification={dune.certification}
        awards={pill(dune.awards, dune.href)} />
    </FanartHeader>
  </Variant>
  <Variant label="Nomination, with a collection and Post Credits">
    <FanartHeader image={noWayHome.fanart}>
      <SummaryTitle title={noWayHome.title} year={noWayHome.year} certification={noWayHome.certification}
        links={[noWayHome.collection]} awards={noWayHomeAwards} credits={noWayHome.credits} />
    </FanartHeader>
  </Variant>
  <Variant label="Show, nominations only">
    <FanartHeader image={severance.fanart}>
      <SummaryTitle title={severance.title} year={severance.year} certification={severance.certification}
        awards={pill(severance.awards, severance.href)} />
    </FanartHeader>
  </Variant>
</Specimen>

{#snippet moviePage()}
  <StatsSection id="overview" title="Awards" icon={chartSimple}><AwardTiles tiles={toAwardTiles(dune.awards)} /></StatsSection>
  <div class="ceremonies">
    {#each duneCeremonies as ceremony (ceremony.slug)}<AwardCeremony {ceremony} />{/each}
  </div>
{/snippet}

{#snippet showPage()}
  <StatsSection id="show-overview" title="Awards" icon={chartSimple}>
    <AwardTiles tiles={toAwardTiles(onlyMurders)} />
  </StatsSection>
  <div class="ceremonies">
    {#each onlyMurdersCeremonies as ceremony (ceremony.slug)}<AwardCeremony {ceremony} />{/each}
  </div>
{/snippet}

<Specimen title="Sidebar" bleed
  note="The awards page's section links: Overview, then each ceremony with its count of nominations in the people pages' gray tag.">
  <Container><div class="sidebar"><SectionNav sections={sidebar} spy={false} label="Awards sections" /></div></Container>
</Specimen>

<Specimen title="Awards page" bleed
  note="The awards page's column (Dune: Part Two): the tiles, then a section per ceremony with its icon as a watermark, its night as a tag and a ring filled to the share won. Its years run down the person credits' rail, each marked gold when it has a win, and each award is a row: a medal with the ceremony's icon and the result (bronze with a gold glow, confetti and one sweep of light for a win, gunmetal for a nomination), then the category with everyone named on it as pills, ringed in gold on a win. Click a pill for the person.">
  {@render column(moviePage)}
</Specimen>

<Specimen title="Show awards" bleed
  note="Only Murders in the Building: a series nominated every year, so no People tile and no pills, and a year on the rail for each awards season under each ceremony. Its 2027 Golden Globe is still to name its winners, so its medal reads Pending in a dashed outline.">
  {@render column(showPage)}
</Specimen>

<style>
/* The awards page's content column, beside where the summary sidebar sits. */
.column {
  margin-inline-start: var(--summary-offset);
  padding-block: var(--gutter) var(--space-stats-section);
}

/* As far under the tiles as on the page. */
.ceremonies {
  margin-block-start: var(--space-stats-section);
}

/* The summary sidebar's column, the page column's first sixth. */
.sidebar {
  inline-size: calc(var(--summary-offset) - var(--gutter));
  padding-block: var(--gutter);
}
</style>
