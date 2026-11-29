import { defineManifest } from '../../framework/manifest';

export default defineManifest({
  id: 'sudoku',
  name: 'Sudoku',
  description: 'Logic puzzles with notes, checks and best times.',
  category: 'game',
  accent: '#9B78FF',
  unfinished: true,
  scores: { order: 'lower', format: 'time', variants: ['easy', 'medium', 'hard'] },
  achievements: [
    { id: 'solve', name: 'Solved', description: 'Solve a puzzle.' },
    { id: 'solve_hard', name: 'Logician', description: 'Solve a Hard puzzle.' },
    { id: 'daily', name: 'Daily habit', description: 'Solve the daily challenge.' },
  ],
});
