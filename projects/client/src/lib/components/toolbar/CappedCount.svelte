<!--
  A toolbar's count for a list the API cut to its newest items (`X-Visitor-Depth`): "25 most recent" in the count's
  place, and for a signed-out visitor the red Sign In that shows the rest. The page hides the sorts and filters the
  API ignores on such a list.
    <CappedCount depth={25} svg={check} tone="watched" signedIn={data.user !== null} />
-->
<script lang="ts">
import { page } from '$app/state';
import { authStep } from '#lib/auth/authStep.svelte.ts';
import { signInHref } from '#lib/auth/signInHref.ts';
import LinkButton from '#lib/components/button/LinkButton.svelte';
import SubnavCount from './SubnavCount.svelte';

interface Props {
  depth: number;
  svg: string;
  tone?: 'watched' | 'collected' | 'rated' | 'count';
  iconShift?: string;
  iconScale?: string;
  signedIn: boolean;
}

const { depth, svg, tone, iconShift, iconScale, signedIn }: Props = $props();
</script>

<span class="capped">
  <SubnavCount
    {svg}
    {tone}
    {iconShift}
    {iconScale}
    value={String(depth)}
    noun="most recent"
    showNoun
    tooltip={signedIn
      ? 'Only the most recent items are displayed'
      : 'Only the most recent items are displayed when signed out'}
  />
  {#if !signedIn}
    <LinkButton href={signInHref(page.url)} onclick={authStep.signIn('gate')}>Sign in to see more</LinkButton>
  {/if}
</span>

<style>
.capped {
  display: inline-flex;
  gap: var(--space-capped-count);
  align-items: center;
}
</style>
