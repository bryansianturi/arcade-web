<!-- Two turns from the apple, on the night lawn. -->
<script lang="ts">
  import CoverLabel from '../../framework/ui/CoverLabel.svelte';

  const lawn = '#173424';
  const mown = '#1c3f2c';
  const body = '#96e05e';
  const apple = '#ff6384';
  const cell = 20;

  const tiles = Array.from({ length: 50 }, (_, i) => ({ x: i % 10, y: Math.floor(i / 10) })).filter(
    (t) => (t.x + t.y) % 2 === 0,
  );
</script>

<CoverLabel paper={lawn} band={body} stripe={apple}>
  {#each tiles as tile (`${tile.x}-${tile.y}`)}
    <rect x={tile.x * cell} y={tile.y * cell} width={cell} height={cell} fill={mown} />
  {/each}
  <path
    d="M-10 70H70V30H130V70H150"
    fill="none"
    stroke={body}
    stroke-width="16"
    stroke-linejoin="round"
    stroke-linecap="round"
  />
  <circle cx="146" cy="65" r="2.5" fill={lawn} />
  <circle cx="146" cy="75" r="2.5" fill={lawn} />
  <circle cx="180" cy="70" r="8" fill={apple} />
  <ellipse cx="184" cy="58" rx="5" ry="3" fill={body} transform="rotate(-30 184 58)" />
</CoverLabel>
