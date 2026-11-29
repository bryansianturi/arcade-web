<script lang="ts">
  interface Props {
    label: string;
    hint?: string;
    checked: boolean;
    onchange?: (checked: boolean) => void;
  }

  let { label, hint, checked = $bindable(), onchange }: Props = $props();
  const id = $props.id();
</script>

<label>
  <span>
    <span class="name">{label}</span>
    {#if hint}<span class="hint" id="{id}-hint">{hint}</span>{/if}
  </span>
  <input
    type="checkbox"
    role="switch"
    {checked}
    aria-label={label}
    aria-describedby={hint ? `${id}-hint` : undefined}
    onchange={(event) => {
      checked = event.currentTarget.checked;
      onchange?.(checked);
    }}
  />
</label>

<style>
  label {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-md);
    min-height: 44px;
    cursor: pointer;
  }

  .name {
    display: block;
    font-weight: 600;
  }

  .hint {
    display: block;
    color: var(--text-muted);
    font-size: var(--text-size-caption);
  }

  input {
    appearance: none;
    flex: none;
    width: 48px;
    height: 28px;
    margin: 0;
    padding: 3px;
    border: 1px solid var(--text-muted);
    border-radius: var(--radius-pill);
    background: var(--surface-alt);
    cursor: pointer;
  }

  input::before {
    content: '';
    display: block;
    width: 20px;
    height: 20px;
    border-radius: 50%;
    background: var(--text-muted);
    transition: transform 120ms ease-out;
  }

  input:checked {
    border-color: var(--primary);
    background: var(--primary);
  }

  input:checked::before {
    background: var(--text-on-accent);
    transform: translateX(20px);
  }
</style>
