<!-- Vector chess pieces, from the Python version's draw_piece: a 100-unit box. -->
<script lang="ts">
  interface Props {
    kind: 'p' | 'r' | 'n' | 'b' | 'q' | 'k';
    fill: string;
    line: string;
    x: number;
    y: number;
    size: number;
  }

  let { kind, fill, line, x, y, size }: Props = $props();
</script>

<g
  transform="translate({x} {y}) scale({size / 100})"
  {fill}
  stroke={line}
  stroke-width="2.6"
  stroke-linejoin="round"
>
  <rect x="-28" y="30" width="56" height="10" rx="4" />
  {#if kind === 'p'}
    <path d="M-20 30H20L9 2H-9Z" />
    <rect x="-15" y="-2" width="30" height="8" rx="3" />
    <circle cy="-14" r="14" />
  {:else if kind === 'r'}
    <path d="M-19 30H19L15-14H-15Z" />
    <path d="M-25-14H25V-34H15v8H5v-8H-5v8h-10v-8h-10Z" />
  {:else if kind === 'n'}
    <path d="M24 30H-18L-12 14 2 0-12-4-26-10-30-18-20-28-4-34 2-44 8-34 20-22 26 0Z" />
    <circle cx="-8" cy="-20" r="3.5" fill={line} />
  {:else if kind === 'b'}
    <path d="M-17 30H17L8 0H-8Z" />
    <rect x="-14" y="-4" width="28" height="8" rx="3" />
    <path d="M0-42 13-24 12-10 0-4-12-10-13-24Z" />
    <path d="M-3-26 6-16" />
    <circle cy="-44" r="4" />
  {:else if kind === 'q'}
    <path d="M-20 30H20L12-4H-12Z" />
    <path d="M-22-4H22L28-32 13-16 0-38-13-16-28-32Z" />
    <circle cx="-28" cy="-34" r="5" />
    <circle cy="-40" r="5" />
    <circle cx="28" cy="-34" r="5" />
  {:else}
    <path d="M-20 30H20L13-6H-13Z" />
    <rect x="-19" y="-24" width="38" height="18" rx="8" />
    <rect x="-3.5" y="-46" width="7" height="22" rx="1" />
    <rect x="-11" y="-40" width="22" height="7" rx="1" />
  {/if}
</g>
