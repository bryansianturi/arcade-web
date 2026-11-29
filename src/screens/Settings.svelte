<script lang="ts">
  import { goHome } from '../framework/router.svelte';
  import { settings, updateSettings } from '../framework/services.svelte';
  import Button from '../framework/ui/Button.svelte';
  import Segmented from '../framework/ui/Segmented.svelte';
  import Toggle from '../framework/ui/Toggle.svelte';

  const themes = [
    { value: 'system', label: 'System' },
    { value: 'light', label: 'Light' },
    { value: 'dark', label: 'Dark' },
  ] as const;
</script>

<header>
  <Button variant="ghost" onclick={goHome}>Back</Button>
  <h1>Settings</h1>
</header>

<div class="rows">
  <Segmented
    legend="Theme"
    options={themes}
    value={settings.theme}
    onchange={(theme) => updateSettings({ theme })}
  />
  <Toggle
    label="Animations"
    hint="Transitions between screens"
    checked={settings.animations}
    onchange={(animations) => updateSettings({ animations })}
  />
</div>

<style>
  header {
    display: flex;
    align-items: center;
    gap: var(--space-md);
    margin-bottom: var(--space-lg);
  }

  h1 {
    font-size: var(--text-size-heading);
  }

  .rows {
    display: grid;
    gap: var(--space-lg);
    max-width: 480px;
  }
</style>
