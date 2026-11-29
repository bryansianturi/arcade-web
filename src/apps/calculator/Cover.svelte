<!-- The paper tape: parentheses, and decimals that add up exactly. -->
<script lang="ts">
  import CoverLabel from '../../framework/ui/CoverLabel.svelte';

  const orange = '#ff9f43';
  const tape = '#fff5e8';
  const ink = '#3f2008';
  const shade = '#c8691a';
</script>

<CoverLabel paper={orange} band={ink} stripe={tape}>
  <path
    d="M30 100V6l7 5 7-5 7 5 7-5 7 5 7-5 7 5 7-5 7 5 7-5 7 5 7-5 7 5 7-5 7 5 7-5V100Z"
    fill={tape}
  />
  <g text-anchor="end" fill={ink}>
    <text x="134" y="28" font-size="11" fill={shade}>(3 + 4) × 12</text>
    <text x="134" y="50" font-size="23">84</text>
    <text x="134" y="68" font-size="11" fill={shade}>0.1 + 0.2</text>
    <text x="134" y="92" font-size="26">0.3</text>
  </g>
  <g fill={shade}>
    {#each [8, 40, 72] as y (y)}
      <rect x="162" {y} width="24" height="24" rx="5" />
      <rect x="192" {y} width="24" height="24" rx="5" />
    {/each}
  </g>
  <rect x="162" y="72" width="24" height="24" rx="5" fill={ink} />
  <path d="M168 81h12M168 87h12" stroke={tape} stroke-width="3" />
</CoverLabel>
