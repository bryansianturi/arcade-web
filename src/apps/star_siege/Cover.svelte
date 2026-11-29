<!-- A shot on its way into the formation. -->
<script lang="ts">
  import CoverLabel from '../../framework/ui/CoverLabel.svelte';

  const space = '#0a0c16';
  const gold = '#fbbf24';
  const violet = '#a78bfa';
  const cyan = '#38bdf8';
  const columns = [20, 60, 100, 140, 180];
</script>

<CoverLabel paper={space} band={violet} stripe={cyan}>
  {#each columns as x (x)}
    <!-- Diamond cores -->
    <g transform="translate({x} 15)">
      <path
        d="M-11 0 0-10 11 0 0 10ZM-11 0l-6-6M11 0l6-6"
        fill={gold}
        stroke={gold}
        stroke-width="2"
      />
      <circle r="4" fill={space} />
    </g>
    <!-- Winged chevrons, with a gap where one was hit -->
    {#if x !== 100}
      <g transform="translate({x} 42)">
        <path d="M0-10 15-5 8 10 0 4-8 10-15-5Z" fill={violet} />
        <circle cx="-5" cy="-1" r="2.5" fill={space} />
        <circle cx="5" cy="-1" r="2.5" fill={space} />
      </g>
    {/if}
  {/each}
  <path
    d="M100 31v9M90 36l5 4M110 36l-5 4M92 49l5-4M108 49l-5-4"
    stroke={gold}
    stroke-width="2.5"
    stroke-linecap="round"
  />
  <path d="M100 56v18" stroke={cyan} stroke-width="3" stroke-linecap="round" />
  <path d="M100 76 118 96 100 90 82 96Z" fill={cyan} />
</CoverLabel>
