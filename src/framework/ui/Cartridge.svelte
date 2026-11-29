<!-- An app on the shelf, shaped like a game cartridge, with its favorite star. -->
<script lang="ts">
  import type { AppEntry } from '../registry';
  import { appHref } from '../routes';

  interface Props {
    entry: AppEntry;
    /** Unique on the page, to return the focus to this cartridge. */
    key: string;
    /** The small, wide version used in the Favorites and Recently played rows. */
    compact?: boolean;
    /** Replaces the description, e.g. "Played 5 min ago". */
    caption?: string;
    favorite: boolean;
    onopen: () => void;
    onfavorite: () => void;
    /** The pointer or focus arrived (true) or left (false). */
    onactive: (active: boolean) => void;
  }

  let { entry, key, compact, caption, favorite, onopen, onfavorite, onactive }: Props = $props();
  const id = $props.id();
  const manifest = $derived(entry.manifest);
  const Cover = $derived(entry.cover);

  // Stickers are put on by hand: each app's sits a little differently, always the same way.
  const TILTS = [-0.7, 0.5, -0.4, 0.8, -0.6, 0.4];
  const seed = $derived([...manifest.id].reduce((sum, c) => sum + c.charCodeAt(0), 0));
</script>

<div
  class="cartridge"
  class:compact
  role="group"
  aria-labelledby="{id}-name"
  onpointerenter={() => onactive(true)}
  onpointerleave={() => onactive(false)}
  onfocusin={() => onactive(true)}
  onfocusout={() => onactive(false)}
>
  <a
    href={appHref(manifest.id)}
    data-nav
    data-key={key}
    data-id={manifest.id}
    aria-labelledby="{id}-name"
    aria-describedby="{id}-note"
    onclick={onopen}
    onkeydown={(event) => {
      // Links only open with Enter; on the shelf, Space opens them too.
      if (event.code !== 'Space') return;
      event.preventDefault();
      event.currentTarget.click();
    }}
  >
    <span class="edge">
      <span class="shell">
        <span class="grip" aria-hidden="true"></span>
        <span class="socket">
          <span
            class="label"
            class:shifted={seed % 2 === 0}
            style:--tilt="{TILTS[seed % TILTS.length]}deg"
          >
            <span class="print"><Cover /></span>
          </span>
        </span>
        <span class="text">
          <span class="name" id="{id}-name">{manifest.name}</span>
          <span id="{id}-note" class="note" class:quiet={!caption}>
            {caption ?? manifest.description}
          </span>
        </span>
      </span>
    </span>
  </a>
  <button
    type="button"
    class="star"
    aria-pressed={favorite}
    aria-label="Favorite {manifest.name}"
    onclick={onfavorite}
  >
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
      <path d="m12 3 2.7 5.6 6.1.8-4.5 4.2 1.2 6.1-5.5-3-5.5 3 1.2-6.1-4.5-4.2 6.1-.8Z" />
    </svg>
  </button>
</div>

<style>
  .cartridge {
    position: relative;
    height: 100%;
  }

  a {
    display: block;
    height: 100%;
    border-radius: var(--radius-sm);
    color: var(--text);
    text-decoration: none;
    filter: drop-shadow(0 2px 3px var(--shadow));
    transition: transform 120ms ease-out;
  }

  a:hover {
    transform: translateY(-3px);
  }

  /* Pushed down into the shelf. */
  a:active {
    transform: translateY(2px);
  }

  /* The silhouette: a cut corner, and a notch on each side near the bottom. */
  .edge,
  .shell {
    clip-path: polygon(
      8px 0,
      calc(100% - 22px) 0,
      100% 22px,
      100% calc(100% - 40px),
      calc(100% - 6px) calc(100% - 34px),
      calc(100% - 6px) calc(100% - 22px),
      100% calc(100% - 16px),
      100% calc(100% - 8px),
      calc(100% - 8px) 100%,
      8px 100%,
      0 calc(100% - 8px),
      0 calc(100% - 16px),
      6px calc(100% - 22px),
      6px calc(100% - 34px),
      0 calc(100% - 40px),
      0 8px
    );
  }

  /* One pixel of edge shows around the shell. */
  .edge {
    display: block;
    height: 100%;
    padding: 1px;
    background: var(--cartridge-edge);
  }

  .shell {
    position: relative;
    display: flex;
    flex-direction: column;
    height: 100%;
    padding: 28px 12px 12px;
    background: var(--grain), var(--cartridge);
    box-shadow:
      inset 0 2px 0 var(--grip-light),
      inset 0 -3px 0 var(--shadow);
  }

  a:hover .shell {
    background: var(--grain), var(--cartridge-hover);
  }

  /* Three moulded ridges, each lit from above. */
  .grip {
    position: absolute;
    top: 8px;
    left: calc(50% - 22px);
    width: 44px;
    height: 2px;
    background: var(--grip);
    box-shadow:
      0 1px var(--grip-light),
      0 4px var(--grip),
      0 5px var(--grip-light),
      0 8px var(--grip),
      0 9px var(--grip-light);
  }

  /* The recess moulded for the label. */
  .socket {
    display: block;
    padding: 3px;
    border-radius: 8px;
    box-shadow:
      inset 0 2px 3px var(--shadow),
      0 1px 0 var(--grip-light);
  }

  /* The sticker: a paper margin, a little crooked, printed slightly off centre. */
  .label {
    position: relative;
    display: block;
    padding: 2px 3px 3px 2px;
    border-radius: 5px;
    background: var(--label-paper);
    box-shadow: 0 1px 2px var(--shadow);
    rotate: var(--tilt);
  }

  .label.shifted {
    padding: 3px 2px 2px 3px;
  }

  .print {
    display: block;
    aspect-ratio: 200 / 120;
    overflow: hidden;
    border-radius: 3px;
  }

  .label::after {
    content: '';
    position: absolute;
    inset: 0;
    border-radius: inherit;
    background: var(--fibre);
    mix-blend-mode: soft-light;
    opacity: 0.22;
    pointer-events: none;
  }

  .text {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
    padding: var(--space-sm) var(--space-xs) 0;
  }

  .name {
    overflow: hidden;
    font: 600 var(--text-size-body) / 1.3 var(--font-display);
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .note {
    color: var(--text-muted);
    font-size: var(--text-size-caption);
    line-height: 1.4;
  }

  /*
   * The description is kept for screen readers but not shown on small cartridges, nor
   * with a pointer, where the bar below shows it.
   */
  .compact .quiet {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }

  @media (hover: hover) {
    .quiet {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
    }
  }

  .compact .shell {
    flex-direction: row;
    align-items: center;
    gap: var(--space-sm);
    padding: 24px 12px 12px;
  }

  .compact .socket {
    flex: none;
    width: 96px;
  }

  .compact .text {
    padding-block: 0;
  }

  .compact .note {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .star {
    position: absolute;
    top: -6px;
    right: 18px;
    display: grid;
    place-items: center;
    width: 44px;
    height: 40px;
    padding: 0;
    border: 0;
    border-radius: var(--radius-sm);
    background: transparent;
    color: var(--text-muted);
    cursor: pointer;
    opacity: 0;
  }

  .star path {
    fill: none;
    stroke: currentColor;
    stroke-width: 1.8;
    stroke-linejoin: round;
  }

  .star[aria-pressed='true'] {
    color: var(--accent-ink);
    opacity: 1;
  }

  .star[aria-pressed='true'] path {
    fill: currentColor;
  }

  .cartridge:hover .star,
  .cartridge:focus-within .star {
    opacity: 1;
  }

  /* No hover on touch screens: the star is always there. */
  @media (hover: none) {
    .star {
      opacity: 1;
    }
  }
</style>
