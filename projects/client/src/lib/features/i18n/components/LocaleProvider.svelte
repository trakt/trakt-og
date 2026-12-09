<script lang="ts">
import type { Snippet } from 'svelte';
import { useLocale } from './useLocale.ts';

let { children }: { children: Snippet } = $props();

const locale = useLocale();
</script>

<!-- Remount the subtree on a locale change so every message re-renders in the new language. -->
{#key $locale}
  {@render children()}
{/key}
