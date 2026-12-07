<!--
  The list dialogs' row of privacy, comments and rank numbers, a third each. A personal list picks them from dropdowns;
  Link is offered only to a list already saved as Link, as v3 does. The watchlist and favorites show them `readonly`:
  Trakt sets them, and the API can't change them.
    <ListSettingsRow bind:privacy bind:allowComments bind:displayNumbers />
-->
<script lang="ts">
import ChoiceDropdown from '#lib/components/dialog/ChoiceDropdown.svelte';
import SettingValue from '#lib/components/dialog/SettingValue.svelte';
import ban from '#lib/icons/regular/ban.svg?raw';
import comment from '#lib/icons/regular/comment.svg?raw';
import globe from '#lib/icons/solid/globe.svg?raw';
import link from '#lib/icons/solid/link.svg?raw';
import listOl from '#lib/icons/solid/list-ol.svg?raw';
import lockKeyhole from '#lib/icons/solid/lock-keyhole.svg?raw';
import friends from '#lib/icons/trakt/friends-thick.svg?raw';

interface Props {
  privacy: string;
  allowComments: boolean;
  displayNumbers: boolean;
  /** Shown, not picked: the watchlist and favorites. */
  readonly?: boolean;
  disabled?: boolean;
}

let {
  privacy = $bindable(),
  allowComments = $bindable(),
  displayNumbers = $bindable(),
  readonly = false,
  disabled = false,
}: Props = $props();

const PRIVACY: readonly { value: string; label: string; svg: string }[] = [
  { value: 'private', label: 'Private', svg: lockKeyhole },
  { value: 'link', label: 'Link', svg: link },
  { value: 'friends', label: 'Following', svg: friends },
  { value: 'public', label: 'Public', svg: globe },
];
const COMMENTS: readonly { value: boolean; label: string; svg: string }[] = [
  { value: true, label: 'Allow', svg: comment },
  { value: false, label: 'Off', svg: ban },
];
const RANK: readonly { value: boolean; label: string; svg: string }[] = [
  { value: true, label: 'Show', svg: listOl },
  { value: false, label: 'Hide', svg: ban },
];
// A list saved as Link keeps showing it until it's changed; nothing new picks it.
const privacyOptions = $derived(PRIVACY.filter((option) => option.value !== 'link' || privacy === 'link'));
const shownPrivacy = $derived(PRIVACY.find((option) => option.value === privacy) ?? PRIVACY[0]);
const shownComments = $derived(COMMENTS.find((option) => option.value === allowComments) ?? COMMENTS[1]);
const shownRank = $derived(RANK.find((option) => option.value === displayNumbers) ?? RANK[1]);
</script>

<div class="settings">
  {#if readonly}
    <SettingValue label="Privacy" svg={shownPrivacy?.svg} value={shownPrivacy?.label ?? ''} />
    <SettingValue label="Comments" svg={shownComments?.svg} value={shownComments?.label ?? ''} />
    <SettingValue label="Rank numbers" svg={shownRank?.svg} value={shownRank?.label ?? ''} />
  {:else}
    <ChoiceDropdown label="Privacy" options={privacyOptions} bind:value={privacy} {disabled} />
    <ChoiceDropdown label="Comments" options={COMMENTS} bind:value={allowComments} {disabled} />
    <ChoiceDropdown label="Rank numbers" options={RANK} bind:value={displayNumbers} {disabled} />
  {/if}
</div>

<style>
.settings {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: var(--dialog-art-columns-gap);

  @media (width < 480px) {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
