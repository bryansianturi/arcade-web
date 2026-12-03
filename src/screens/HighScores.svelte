<script lang="ts">
  import { formatDate } from '../framework/format';
  import { readScores } from '../framework/services.svelte';
  import AppName from './AppName.svelte';
  import { playable } from './playable';
  import RecordsScreen from './RecordsScreen.svelte';
  import { scoreRows } from './records';

  const rows = scoreRows(playable, readScores());
</script>

<RecordsScreen current="scores" title="High scores">
  {#if rows.length === 0}
    <p>No apps keep scores yet</p>
  {:else}
    <ul>
      {#each rows as { app, cells } (app.id)}
        <li>
          <AppName {app} />
          <dl>
            {#each cells as cell (cell.label)}
              <div>
                <dt>{cell.label}</dt>
                <dd class:none={!cell.value}>{cell.value ?? '—'}</dd>
                <dd class="date">{formatDate(cell.date)}</dd>
              </div>
            {/each}
          </dl>
        </li>
      {/each}
    </ul>
  {/if}
</RecordsScreen>

<style>
  ul {
    margin: 0;
    padding: 0;
    list-style: none;
  }

  li {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-md);
    padding: var(--space-md) 0;
    border-top: 1px solid var(--border);
  }

  dl {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-xl);
    margin: 0;
  }

  dl div {
    min-width: 96px;
  }

  dt,
  .date {
    color: var(--text-muted);
    font-size: var(--text-size-caption);
  }

  dd {
    margin: 0;
    color: var(--accent-text);
    font: 600 var(--text-size-heading) / 1.2 var(--font-display);
    font-variant-numeric: tabular-nums;
  }

  dd.none {
    color: var(--text-muted);
  }

  dd.date {
    min-height: 1.5em;
    color: var(--text-muted);
    font: 400 var(--text-size-caption) var(--font-ui);
  }

  p {
    margin: 0;
    color: var(--text-muted);
  }
</style>
