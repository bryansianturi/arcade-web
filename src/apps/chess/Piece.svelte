<!-- One piece as SVG, `size` units across, centred on (x, y). -->
<script lang="ts">
  import { parts, type Kind } from './pieces';

  interface Props {
    kind: Kind;
    fill: string;
    line: string;
    x?: number;
    y?: number;
    size?: number;
  }

  let { kind, fill, line, x = 0, y = 0, size = 100 }: Props = $props();
</script>

<g
  transform="translate({x} {y}) scale({size / 100})"
  stroke={line}
  stroke-width="2.6"
  stroke-linejoin="round"
>
  {#each parts(kind) as part, i (i)}
    <path d={part.d} fill={part.mark === 'eye' ? line : part.mark === 'line' ? 'none' : fill} />
  {/each}
</g>
