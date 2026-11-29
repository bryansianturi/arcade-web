<!-- A cell down to two candidates: the first three rows of a real solved grid. -->
<script lang="ts">
  import CoverLabel from '../../framework/ui/CoverLabel.svelte';

  const paper = '#efeaff';
  const violet = '#9b78ff';
  const ink = '#251a4d';
  const pick = '#ffd166';
  const size = 100 / 3;

  // "." is empty; the solution is 534678 / 672195 / 198342.
  const rows = ['53.6.8', '67.19.', '.983.2'];
  const digits = rows.flatMap((row, y) => [...row].map((digit, x) => ({ digit, x, y })));
</script>

<CoverLabel {paper} band={violet} stripe={ink}>
  <rect x={2 * size} y={size} width={size} height={size} fill={pick} />
  <g stroke={violet} stroke-width="1">
    {#each [1, 2, 4, 5] as col (col)}
      <path d="M{col * size} 0V100" />
    {/each}
    <path d="M0 {size}H200M0 {2 * size}H200" />
  </g>
  <path d="M{3 * size} 0V100" stroke={ink} stroke-width="3" />
  <g fill={ink} text-anchor="middle" font-size="22">
    {#each digits.filter((d) => d.digit !== '.') as { digit, x, y } (`${x}-${y}`)}
      <text x={(x + 0.5) * size} y={(y + 0.5) * size + 8}>{digit}</text>
    {/each}
  </g>
  <g fill={ink} font-size="11" text-anchor="middle">
    <text x={2.28 * size} y={size + 13}>2</text>
    <text x={2.72 * size} y={size + 13}>4</text>
  </g>
</CoverLabel>
