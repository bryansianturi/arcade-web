import { mount } from 'svelte';
import './framework/tokens.css';
import './framework/base.css';
import App from './App.svelte';
import { startControls } from './framework/controls';
import { startRouter } from './framework/router.svelte';
import { settings } from './framework/services.svelte';
import { applySettings } from './framework/settings';

const target = document.getElementById('app');
if (!target) throw new Error('Missing #app element');

applySettings(settings, document.documentElement);
startRouter();
startControls();
mount(App, { target });
