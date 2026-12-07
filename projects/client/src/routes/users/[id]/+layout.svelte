<script lang="ts">
import { page } from '$app/state';
import { setContext } from 'svelte';
import { createRelationshipOverlay } from '#lib/users/createRelationshipOverlay.svelte.ts';
import SeoHead from '#lib/seo/SeoHead.svelte';
import { toLockedProfileSeo } from '#lib/seo/pages/toLockedProfileSeo.ts';
import ProfileFrame from '#lib/components/users/ProfileFrame.svelte';
import { profileTabs } from '#lib/users/profileTabs.ts';
import { viewerWatching } from '#lib/users/viewerWatching.svelte.ts';

const { data, children } = $props();

// A list's comments page has the list's own slim header, not the profile's.
const listComments = $derived(
  [
    '/users/[id]/watchlist/comments',
    '/users/[id]/favorites/comments',
    '/users/[id]/lists/[list]/comments',
  ].includes(page.route.id ?? ''),
);
const relationships = setContext('user-relationships', createRelationshipOverlay());
$effect(() => {
  // A fresh server relation/count or a different viewer replaces the page's optimistic patches.
  void data.relation;
  void data.user?.slug;
  relationships.clear();
});

// A VIP owner's list page puts its first item's fanart on the cover.
const listCover = $derived(typeof page.data.listCover === 'string' ? page.data.listCover : undefined);

// Your own check-in or scrobble shows the moment it starts or ends, from the header's shared copy.
const watching = $derived(data.isSelf ? viewerWatching.latest(data.watching) : data.watching);

// A list the viewer can read opens on a private profile, so its share link works without a follow. Its header is
// OG's share-link one: the slim frame, not the private notice, and never what they're watching.
const unlocked = $derived(data.profile.isLocked && page.data.unlocked === true);
const locked = $derived(data.profile.isLocked && !unlocked);
const profile = $derived(unlocked ? { ...data.profile, isLocked: false } : data.profile);

const tabs = $derived(profileTabs({ slug: data.profile.slug, pathname: page.url.pathname, isSelf: data.isSelf }));
</script>

{#if locked}<SeoHead {...toLockedProfileSeo(data.profile)} />{/if}

{#if !listComments || locked}
<ProfileFrame
  user={profile}
  watching={unlocked ? null : watching}
  {tabs}
  large={page.route.id === '/users/[id]'}
  isSelf={data.isSelf}
  signedIn={data.signedIn}
  relation={data.relation}
  match={data.match}
  canFollow={data.settings?.permissions?.following !== false}
  coverUrl={listCover}
/>
{/if}

{#if !locked}
  {@render children()}
{/if}
