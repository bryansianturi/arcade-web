<!-- The last played app, standing in the console's slot. -->
<script lang="ts">
  import type { AppEntry } from '../framework/registry';
  import { appHref } from '../framework/routes';
  import Button from '../framework/ui/Button.svelte';
  import Cartridge from '../framework/ui/Cartridge.svelte';

  interface Props {
    entry: AppEntry;
    /** e.g. "Played 5 min ago". */
    played: string;
    favorite: boolean;
    onopen: () => void;
    onfavorite: () => void;
    onactive: (active: boolean) => void;
  }

  let { entry, played, ...cartridge }: Props = $props();
  const manifest = $derived(entry.manifest);
</script>

<section class="console" aria-label="Last played">
  <div class="bay">
    <Cartridge {entry} {...cartridge} />
    <div class="deck" aria-hidden="true"><span class="lamp"></span></div>
  </div>
  <div class="about">
    <h2>{manifest.name}</h2>
    <p>{manifest.description}</p>
    <p class="played">{played}</p>
    <Button href={appHref(manifest.id)} variant="primary" onclick={cartridge.onopen}>
      {manifest.category === 'game' ? 'Play' : 'Open'}
    </Button>
  </div>
</section>

<style>
  .console {
    display: grid;
    grid-template-columns: 300px minmax(0, 1fr);
    align-items: center;
    gap: var(--space-xl);
    margin-bottom: var(--space-xl);
  }

  .bay {
    padding: var(--space-xs) var(--space-md) var(--space-sm);
  }

  /* No description bar needed here: it is written alongside. */
  .bay :global(.note) {
    display: none;
  }

  /* The console covers the bottom of the cartridge, so it reads as plugged in. */
  .deck {
    position: relative;
    z-index: 1;
    height: 64px;
    margin: -44px calc(-1 * var(--space-md)) 0;
    border: 1px solid var(--key-edge);
    border-radius: var(--radius-lg);
    background: var(--grain), var(--key-face);
    box-shadow: 0 6px 0 var(--key-side);
  }

  /* The mouth of the slot. */
  .deck::before {
    content: '';
    position: absolute;
    top: 0;
    right: var(--space-lg);
    left: var(--space-lg);
    height: 10px;
    border-radius: 0 0 6px 6px;
    background: var(--slot);
    box-shadow: inset 0 3px 4px var(--shadow);
  }

  .lamp {
    position: absolute;
    right: var(--space-md);
    bottom: var(--space-md);
    width: 10px;
    height: 10px;
    border-radius: 50%;
    background: var(--primary);
  }

  .about {
    display: grid;
    justify-items: start;
    gap: var(--space-sm);
  }

  h2 {
    font-size: var(--text-size-display);
  }

  p {
    margin: 0;
    max-width: 44ch;
  }

  .played {
    margin-bottom: var(--space-sm);
    color: var(--text-muted);
  }

  .about :global(.button) {
    min-width: 160px;
    min-height: 52px;
    font-size: var(--text-size-body);
  }

  @media (max-width: 640px) {
    .console {
      grid-template-columns: minmax(0, 1fr);
      justify-items: center;
      gap: var(--space-md);
    }

    .bay {
      width: min(100%, 280px);
    }

    .about {
      justify-items: center;
      text-align: center;
    }

    h2 {
      font-size: var(--text-size-heading);
    }
  }
</style>
