import { defineManifest } from '../../framework/manifest';

export default defineManifest({
  id: 'chess',
  name: 'Chess',
  description: 'Full rules, move history and a computer opponent at three levels.',
  category: 'game',
  accent: '#92400E',
  unfinished: true,
  achievements: [
    { id: 'win', name: 'Checkmate!', description: 'Beat the computer.' },
    { id: 'win_hard', name: 'Deep thinker', description: 'Beat the computer on Hard.' },
    { id: 'promote', name: 'Promotion', description: 'Promote a pawn.' },
  ],
});
