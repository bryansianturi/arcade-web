<!-- The shared top of High scores, Achievements and Stats: back, and a switch between them. -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { goHome, replaceRoute } from '../framework/router.svelte';
  import Button from '../framework/ui/Button.svelte';
  import Segmented from '../framework/ui/Segmented.svelte';

  interface Props {
    current: 'scores' | 'achievements' | 'stats';
    title: string;
    children: Snippet;
  }

  let { current, title, children }: Props = $props();

  const SCREENS = [
    { value: 'scores', label: 'Scores' },
    { value: 'achievements', label: 'Achievements' },
    { value: 'stats', label: 'Stats' },
  ] as const;
</script>

<div class="records keys">
  <header>
    <Button variant="ghost" onclick={goHome}>Back</Button>
    <h1>{title}</h1>
  </header>
  <div class="switch">
    <Segmented
      legend="Records"
      hideLegend
      options={SCREENS}
      value={current}
      onchange={(screen) => replaceRoute(`#/${screen}`)}
    />
  </div>
  {@render children()}
</div>

<style>
  .records {
    display: grid;
    gap: var(--space-lg);
    max-width: 760px;
    margin-inline: auto;
  }

  header {
    display: flex;
    align-items: center;
    gap: var(--space-md);
  }

  h1 {
    font-size: var(--text-size-heading);
  }

  .switch {
    padding-bottom: var(--space-xs);
  }
</style>
