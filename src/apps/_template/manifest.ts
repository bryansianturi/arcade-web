import { defineManifest } from '../../framework/manifest';

// To make an app: copy this folder without the underscore and set `id` to the folder name.
export default defineManifest({
  id: 'template',
  name: 'Template',
  description: 'A minimal example app to copy.',
  category: 'game', // games need 2 to 4 achievements
  accent: '#78C8FF',
});
