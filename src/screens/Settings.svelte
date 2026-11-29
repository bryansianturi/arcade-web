<script lang="ts">
  import { goHome } from '../framework/router.svelte';
  import { settings, store, storageNotice, updateSettings } from '../framework/services.svelte';
  import Button from '../framework/ui/Button.svelte';
  import Segmented from '../framework/ui/Segmented.svelte';
  import Toggle from '../framework/ui/Toggle.svelte';
  import ScreenHeader from './ScreenHeader.svelte';

  const themes = [
    { value: 'system', label: 'System' },
    { value: 'light', label: 'Light' },
    { value: 'dark', label: 'Dark' },
  ] as const;

  // Re-read when a problem is reported while this screen is open.
  const saved = $derived((void storageNotice.problem, store.persistent));
</script>

<ScreenHeader title="Settings" onback={goHome} />

<div class="rows">
  <Segmented
    legend="Theme"
    options={themes}
    value={settings.theme}
    onchange={(theme) => updateSettings({ theme })}
  />
  <Toggle
    label="Animations"
    hint="Movement in menus and on the shelf"
    checked={settings.animations}
    onchange={(animations) => updateSettings({ animations })}
  />
  <div class="row">
    <div>
      <strong>Controls</strong>
      <p>Rebind keys. Gamepads work automatically.</p>
    </div>
    <Button href="#/controls">Customize</Button>
  </div>
  <p>{saved ? 'Saved in this browser' : 'Not saved: this browser is blocking site storage'}</p>
</div>

<style>
  .rows {
    display: grid;
    gap: var(--space-lg);
    max-width: 520px;
    margin-inline: auto;
  }

  .row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-md);
  }

  p {
    margin: 0;
    color: var(--text-muted);
    font-size: var(--text-size-caption);
  }
</style>
