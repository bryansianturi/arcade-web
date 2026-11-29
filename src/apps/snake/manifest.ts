import { defineManifest } from '../../framework/manifest';

export default defineManifest({
  id: 'snake',
  name: 'Snake',
  description: "Eat, grow and go faster. Don't bite yourself.",
  category: 'game',
  accent: '#2ECC71',
  unfinished: true,
  scores: { order: 'higher', format: 'points', variants: ['wrap', 'walls'] },
  achievements: [
    { id: 'first_bite', name: 'First bite', description: 'Eat your first piece of food.' },
    { id: 'score_25', name: 'Noodle', description: 'Score 25 in one game.' },
    { id: 'score_50', name: 'Anaconda', description: 'Score 50 in one game.' },
    { id: 'walls_20', name: 'Tight corners', description: 'Score 20 with walls on.' },
  ],
});
