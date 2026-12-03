<script lang="ts">
  import { formatDate } from '../framework/format';
  import { readAchievements } from '../framework/services.svelte';
  import AppName from './AppName.svelte';
  import { playable } from './playable';
  import RecordsScreen from './RecordsScreen.svelte';
  import { achievementRows } from './records';

  const { rows, done, total } = achievementRows(playable, readAchievements());
</script>

<RecordsScreen current="achievements" title="Achievements">
  <div class="summary">
    <strong>{done} of {total} unlocked</strong>
    <progress max={total || 1} value={done} aria-label="Achievements unlocked"></progress>
  </div>

  {#each rows as row (row.app.id)}
    <section aria-label={row.app.name}>
      <div class="heading">
        <AppName app={row.app} />
        <span>{row.done} / {row.items.length}</span>
      </div>
      <ul>
        {#each row.items as item (item.id)}
          <li class:locked={!item.unlockedAt}>
            <!-- A lit lamp for unlocked, a dark one for locked. -->
            <span class="lamp" aria-hidden="true"></span>
            <div>
              <strong>{item.name}</strong>
              <p>{item.description}</p>
              <p class="when">
                {item.unlockedAt ? `Unlocked ${formatDate(item.unlockedAt)}` : 'Locked'}
              </p>
            </div>
          </li>
        {/each}
      </ul>
    </section>
  {/each}
</RecordsScreen>

<style>
  .summary {
    display: grid;
    gap: var(--space-sm);
  }

  .summary strong {
    font: 600 var(--text-size-title) / 1.2 var(--font-display);
    font-variant-numeric: tabular-nums;
  }

  progress {
    width: 100%;
    height: 8px;
  }

  section {
    padding-top: var(--space-md);
    border-top: 1px solid var(--border);
  }

  .heading {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-md);
    margin-bottom: var(--space-sm);
    color: var(--text-muted);
    font-variant-numeric: tabular-nums;
  }

  ul {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 230px), 1fr));
    gap: var(--space-md);
    margin: 0;
    padding: 0;
    list-style: none;
  }

  li {
    display: flex;
    gap: var(--space-sm);
  }

  .lamp {
    flex: none;
    width: 14px;
    height: 14px;
    margin-top: 5px;
    border: 2px solid var(--primary);
    border-radius: 50%;
    background: var(--primary);
  }

  .locked .lamp {
    border-color: var(--text-muted);
    background: var(--slot);
  }

  .locked strong {
    color: var(--text-muted);
  }

  p {
    margin: 0;
    color: var(--text-muted);
    font-size: var(--text-size-label);
  }

  .when {
    font-size: var(--text-size-caption);
  }
</style>
