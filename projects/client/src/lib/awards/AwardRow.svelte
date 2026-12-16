<!--
  One award on a title's awards page, in a person credit row's shape: a poster-sized medal with its ceremony's icon and
  the result (bronze with a gold glow, confetti and one sweep of light for a win, gunmetal for a nomination, dashed
  while the winners are still to come), then the category with everyone named on it as pills under it, each a round
  headshot and a name, ringed in gold on a win. An award to the title itself names no one, so it has no pills.
    <AwardRow {award} />
-->
<script lang="ts">
import { personPlaceholder } from '#lib/components/summary/personPlaceholder.ts';
import Icon from '#lib/icons/Icon.svelte';
import { castHeadshot } from '#lib/images/castHeadshot.ts';
import { ceremonyIcon } from './ceremonyIcon.ts';
import type { Award } from './toAwards.ts';

const { award }: { award: Award } = $props();
const result = $derived(award.won === true ? 'Won' : award.won === null ? 'Pending' : 'Nominee');
const placeholder = personPlaceholder(null);
</script>

<!-- Person pages are built, but resolve() can't type their dynamic paths. -->
<!-- eslint-disable svelte/no-navigation-without-resolve -->

<li class={['award', { won: award.won === true }]}>
  <span class={['medal', { pending: award.won === null }]}>
    <Icon svg={ceremonyIcon(award.ceremony.slug)} /><span class="result">{result}</span>
  </span>
  <span class="text">
    <h4>{award.category}</h4>
    {#if award.people.length > 0}
      <ul class="people">
        {#each award.people as person (person.id)}
          <li>
            <a class="person" href="/people/{person.slug}"><img src={castHeadshot(person.id)} alt="" loading="lazy"
                decoding="async" data-placeholder={placeholder} />{person.name}</a>
          </li>
        {/each}
      </ul>
    {/if}
  </span>
</li>

<style>
.award {
  display: grid;
  grid-template-columns: var(--award-medal-width) minmax(0, 1fr);
  gap: var(--award-row-gap);
  align-items: center;
  padding: var(--award-row-padding);
}

/* The result on a poster-sized medal, in the tag bar part's metals. */
.medal {
  position: relative;
  display: grid;
  place-content: center;
  justify-items: center;
  gap: var(--award-medal-gap);
  padding-inline: var(--award-medal-padding);
  aspect-ratio: var(--ratio-poster);
  overflow: hidden;
  border-radius: var(--radius-award-medal);
  background-image: var(--title-tags-awards-nominee-fill);
  color: var(--color-title-tags-awards-nominee-icon);
  font-size: var(--font-size-award-medal-icon);
}

.won .medal {
  background-image: var(--award-medal-confetti), var(--award-medal-won-glow), var(--title-tags-awards-fill);
  box-shadow: inset 0 0 0 1px var(--color-award-medal-won-line);
  color: var(--color-title-tags-awards-text);

  & .result {
    font-size: var(--font-size-award-medal-won);
  }

  /* The tag bar highlight's sweep of light, once as the row shows. */
  &::after {
    content: '';
    position: absolute;
    inset: 0;
    background: linear-gradient(100deg, transparent 30%, var(--color-title-tags-shine) 50%, transparent 70%);
    translate: -120% 0;
    animation: shine var(--title-tags-shine-duration) ease var(--award-medal-shine-delay) both;
  }

  @media (prefers-reduced-motion: reduce) {
    &::after {
      display: none;
    }
  }
}

@keyframes shine {
  to {
    translate: 120% 0;
  }
}

.pending {
  background-image: none;
  border: 1px dashed var(--color-award-nominee);
}

.result {
  font-family: var(--font-headings);
  font-size: var(--font-size-award-medal-result);
  font-weight: var(--font-weight-headings-heavy);
  letter-spacing: var(--letter-spacing-award-medal-result);
  text-transform: uppercase;
}

.text {
  display: grid;
  gap: var(--award-row-tags-gap);
  min-inline-size: 0;
}

h4 {
  margin: 0;
  font-size: var(--font-size-person-credit-row-title);
  line-height: var(--line-height-person-credit-row-title);
}

.people {
  display: flex;
  flex-wrap: wrap;
  gap: var(--award-person-gap);
  margin: 0;
  padding: 0;
  list-style: none;
}

/* A tag pill with the person's round headshot at its start, ringed in gold on a win. */
.person {
  display: inline-flex;
  align-items: center;
  gap: var(--award-person-name-gap);
  padding: var(--award-person-padding);
  border-radius: var(--radius-award-person);
  background-color: var(--color-tag-pill-bg);
  box-shadow: inset 0 0 0 1px var(--color-tag-pill-line);
  color: var(--color-tag-pill-text);
  font-size: var(--font-size-award-person);
  font-weight: var(--font-weight-headings);
  text-decoration: none;
  white-space: nowrap;
  transition: background-color var(--transition-card);

  &:is(:hover, :focus-visible) {
    background-color: var(--color-award-person-hover);
    color: var(--color-tag-pill-text);
    text-decoration: none;
  }

  img {
    inline-size: var(--award-person-headshot);
    aspect-ratio: 1;
    border-radius: 50%;
    object-fit: cover;
    object-position: top;
  }

  .won & img {
    box-shadow: 0 0 0 var(--award-person-ring) var(--color-award-won);
  }
}

@media (prefers-reduced-motion: reduce) {
  .person {
    transition: none;
  }
}
</style>
