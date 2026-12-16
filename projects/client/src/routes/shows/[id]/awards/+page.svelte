<script lang="ts">
import AwardsPage from '#lib/awards/AwardsPage.svelte';
const { data } = $props();
</script>

<AwardsPage {data} />
