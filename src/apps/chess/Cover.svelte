<!-- The end of Scholar's mate (4. Qxf7#), files c to h of ranks 8 to 6. -->
<script lang="ts">
  import CoverLabel from '../../framework/ui/CoverLabel.svelte';
  import Piece from './Piece.svelte';

  const paper = '#ead5b0';
  const ivory = '#fffaf0'; // a tint of the paper, so White stands out on it
  const wood = '#a87751';
  const ink = '#32241d';
  const signal = '#f7c434';
  const size = 100 / 3;

  // Uppercase is White, as in FEN.
  const ranks = ['bqkb.r', 'pp.Qpp', 'n..n..'];
  const squares = ranks.flatMap((rank, row) =>
    [...rank].map((piece, col) => ({ piece, row, col })),
  );
</script>

<CoverLabel {paper} band={ink} stripe={signal}>
  {#each squares as { row, col } (`${row}-${col}`)}
    {@const mate = (row === 1 && col === 3) || (row === 0 && col === 2)}
    {#if mate || (row + col) % 2 === 1}
      <rect x={col * size} y={row * size} width={size} height={size} fill={mate ? signal : wood} />
    {/if}
  {/each}
  {#each squares.filter((s) => s.piece !== '.') as { piece, row, col } (`${row}-${col}`)}
    {@const white = piece === piece.toUpperCase()}
    <Piece
      kind={piece.toLowerCase() as 'p'}
      fill={white ? ivory : ink}
      line={white ? ink : paper}
      x={(col + 0.5) * size}
      y={(row + 0.52) * size}
      size={size * 0.98}
    />
  {/each}
</CoverLabel>
