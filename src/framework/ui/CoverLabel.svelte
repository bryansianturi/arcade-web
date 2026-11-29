<!--
  The one print system for cartridge labels: a 200 × 120 label with the app's moment on
  top (keep it above y = 100) and the same two printed stripes along the bottom.
  A label uses three or four colors: paper, band, stripe and at most one more.
-->
<script lang="ts">
  import type { Snippet } from 'svelte';

  interface Props {
    paper: string;
    band: string;
    stripe: string;
    children: Snippet;
  }

  let { paper, band, stripe, children }: Props = $props();
</script>

<svg viewBox="0 0 200 120" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
  <rect width="200" height="120" fill={paper} />
  {@render children()}
  <rect y="100" width="200" height="4" fill={stripe} />
  <rect y="104" width="200" height="16" fill={band} />
</svg>

<style>
  svg {
    display: block;
    width: 100%;
    height: 100%;
    font-family: var(--font-display);
    font-weight: 600;
    font-variant-numeric: tabular-nums;
  }
</style>
