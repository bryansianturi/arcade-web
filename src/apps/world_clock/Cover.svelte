<!-- One moment in three cities: London by day, Jakarta and Tokyo after dark. -->
<script lang="ts">
  import CoverLabel from '../../framework/ui/CoverLabel.svelte';

  const day = '#e4f5f8';
  const night = '#0b3544';
  const teal = '#0891b2';
  const sun = '#ffd166';

  const cities = [
    { name: 'London', time: '11:07', light: true },
    { name: 'Jakarta', time: '18:07', light: false },
    { name: 'Tokyo', time: '20:07', light: false },
  ];
</script>

<CoverLabel paper={night} band={teal} stripe={sun}>
  {#each cities as city, i (city.name)}
    {@const y = i * (100 / 3)}
    {#if city.light}
      <rect {y} width="200" height={100 / 3} fill={day} />
      <circle cx="18" cy={y + 17} r="7" fill={sun} />
    {:else}
      <path d="M20 {y + 10}a7 7 0 1 0 5 12 8 8 0 0 1-5-12Z" fill={day} />
      <path d="M0 {y}H200" stroke={teal} />
    {/if}
    <g fill={city.light ? night : day}>
      <text x="36" y={y + 22} font-size="13">{city.name}</text>
      <text x="186" y={y + 25} font-size="23" text-anchor="end">{city.time}</text>
    </g>
  {/each}
</CoverLabel>
