<!-- One mounted app. The host recreates this to restart, so the props never change. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { provideApp, type AppComponent, type AppContext } from './app';

  let { App, context }: { App: AppComponent; context: AppContext } = $props();

  provideApp(untrack(() => context));
</script>

<App />
