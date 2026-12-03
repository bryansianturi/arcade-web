<script lang="ts">
  import { readStats } from '../framework/services.svelte';
  import { formatAgo, formatDuration } from '../framework/stats';
  import AppName from './AppName.svelte';
  import { playable } from './playable';
  import RecordsScreen from './RecordsScreen.svelte';
  import { statsSummary } from './records';

  const summary = statsSummary(playable, readStats());
  const now = new Date();
</script>

<RecordsScreen current="stats" title="Stats">
  <!-- The console's readout. -->
  <dl>
    <div>
      <dt>Play time</dt>
      <dd>{summary.playTime}</dd>
    </div>
    <div>
      <dt>Sessions</dt>
      <dd>{summary.sessions.toLocaleString('en-US')}</dd>
    </div>
    <div>
      <dt>Apps tried</dt>
      <dd>{summary.tried}</dd>
    </div>
    <div>
      <dt>Most played</dt>
      <dd>{summary.mostPlayed?.name ?? '—'}</dd>
    </div>
  </dl>

  {#if summary.rows.length === 0}
    <p>Play something and your stats will show up here</p>
  {:else}
    <table>
      <thead>
        <tr>
          <th scope="col">App</th>
          <th scope="col">Play time</th>
          <th scope="col" class="number">Sessions</th>
          <th scope="col" class="number">Last played</th>
        </tr>
      </thead>
      <tbody>
        {#each summary.rows as row (row.app.id)}
          <tr>
            <th scope="row"><AppName app={row.app} /></th>
            <td class="time">
              <span class="bar" style:--share={row.share} aria-hidden="true"></span>
              {formatDuration(row.stats.seconds)}
            </td>
            <td class="number">{row.stats.sessions.toLocaleString('en-US')}</td>
            <td class="number">{formatAgo(row.stats.lastPlayed, now)}</td>
          </tr>
        {/each}
      </tbody>
    </table>
  {/if}
</RecordsScreen>

<style>
  dl {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: var(--space-md);
    margin: 0;
    padding: var(--space-md) var(--space-lg);
    border-radius: var(--radius-md);
    background: var(--slot);
    box-shadow: inset 0 3px 6px var(--shadow);
  }

  dt {
    color: var(--text-muted);
    font-size: var(--text-size-caption);
  }

  dd {
    margin: 0;
    font: 600 var(--text-size-title) / 1.3 var(--font-display);
    font-variant-numeric: tabular-nums;
    overflow-wrap: anywhere;
  }

  table {
    width: 100%;
    border-collapse: collapse;
    font-variant-numeric: tabular-nums;
  }

  th,
  td {
    padding: var(--space-sm) var(--space-sm) var(--space-sm) 0;
    text-align: left;
  }

  tbody tr {
    border-top: 1px solid var(--border);
  }

  thead th {
    color: var(--text-muted);
    font-size: var(--text-size-caption);
    font-weight: 600;
  }

  .number {
    padding-right: 0;
    text-align: right;
  }

  .time {
    width: 35%;
  }

  .bar {
    display: block;
    width: calc(var(--share) * 100%);
    min-width: 8px;
    height: 8px;
    border-radius: var(--radius-pill);
    background: var(--primary);
  }

  p {
    margin: 0;
    color: var(--text-muted);
  }

  /* Narrow: each app becomes a small block, with its numbers under its name. */
  @media (max-width: 560px) {
    dl {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }

    thead {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip-path: inset(50%);
    }

    table,
    tbody {
      display: block;
    }

    tr {
      display: grid;
      grid-template-columns: 1fr auto;
      column-gap: var(--space-md);
      padding-block: var(--space-sm);
    }

    tbody th,
    .time {
      grid-column: 1 / -1;
      width: auto;
    }

    th,
    td {
      padding: var(--space-xs) 0;
    }

    td.number:last-child::before {
      content: 'Last played ';
      color: var(--text-muted);
    }

    td.number:nth-child(3) {
      text-align: left;
    }

    td.number:nth-child(3)::after {
      content: ' sessions';
      color: var(--text-muted);
    }
  }
</style>
