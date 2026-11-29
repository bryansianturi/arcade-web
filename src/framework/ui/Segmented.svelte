<script lang="ts" generics="T extends string">
  interface Props {
    legend: string;
    /** Keep the legend for screen readers only. */
    hideLegend?: boolean;
    options: readonly { value: T; label: string }[];
    value: T;
    onchange?: (value: T) => void;
  }

  let { legend, hideLegend, options, value = $bindable(), onchange }: Props = $props();
  const name = $props.id();
</script>

<fieldset>
  <legend class:visually-hidden={hideLegend}>{legend}</legend>
  <div class="track">
    {#each options as option (option.value)}
      <label>
        <input
          type="radio"
          {name}
          value={option.value}
          checked={value === option.value}
          onchange={() => {
            value = option.value;
            onchange?.(option.value);
          }}
        />
        <span>{option.label}</span>
      </label>
    {/each}
  </div>
</fieldset>

<style>
  fieldset {
    margin: 0;
    padding: 0;
    border: 0;
  }

  legend {
    padding: 0 0 var(--space-sm);
    font-weight: 600;
  }

  .track {
    display: inline-flex;
    max-width: 100%;
    gap: var(--space-xs);
    padding: var(--space-xs);
    border: 1px solid var(--border);
    border-radius: var(--radius-md);
    background: var(--surface);
  }

  label {
    position: relative;
    cursor: pointer;
  }

  /* The real radio covers the label, invisibly, so it keeps focus and clicks. */
  input {
    position: absolute;
    inset: 0;
    margin: 0;
    opacity: 0;
    cursor: pointer;
  }

  span {
    display: grid;
    place-items: center;
    min-height: 44px;
    padding: 0 var(--space-md);
    border-radius: var(--radius-sm);
    color: var(--text-muted);
    font-size: var(--text-size-label);
    font-weight: 600;
  }

  input:checked + span {
    background: var(--surface-hover);
    color: var(--text);
    box-shadow: inset 0 -2px var(--accent-ink);
  }

  input:focus-visible + span {
    outline: 2px solid var(--accent-ink);
    outline-offset: 2px;
  }
</style>
