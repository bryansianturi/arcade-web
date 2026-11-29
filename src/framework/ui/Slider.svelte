<script lang="ts">
  interface Props {
    label: string;
    min: number;
    max: number;
    step?: number;
    value: number;
    oninput?: (value: number) => void;
  }

  let { label, min, max, step = 1, value = $bindable(), oninput }: Props = $props();
  const id = $props.id();
</script>

<div class="slider">
  <label for={id}>{label}</label>
  <output for={id}>{value}</output>
  <input
    {id}
    type="range"
    {min}
    {max}
    {step}
    {value}
    oninput={(event) => {
      value = event.currentTarget.valueAsNumber;
      oninput?.(value);
    }}
  />
</div>

<style>
  .slider {
    display: grid;
    grid-template-columns: 1fr auto;
    column-gap: var(--space-md);
  }

  label {
    font-weight: 600;
  }

  output {
    color: var(--text-muted);
    font-variant-numeric: tabular-nums;
  }

  input {
    grid-column: 1 / -1;
    width: 100%;
    height: 44px;
    margin: 0;
    accent-color: var(--primary);
  }
</style>
