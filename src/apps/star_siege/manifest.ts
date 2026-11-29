import { defineManifest } from '../../framework/manifest';

export default defineManifest({
  id: 'star_siege',
  name: 'Star Siege',
  description: 'Hold the line against waves of descending drones.',
  category: 'game',
  accent: '#EC4899',
  unfinished: true,
  scores: { order: 'higher', format: 'points' },
  achievements: [
    { id: 'wave_2', name: 'Wave breaker', description: 'Clear the first wave.' },
    { id: 'wave_5', name: 'Siege survivor', description: 'Reach wave 5.' },
    { id: 'score_5000', name: 'Ace pilot', description: 'Score 5,000 points in one game.' },
  ],
});
