export const TABLETOPS = [
  { id: 'green', name: 'Green cutting mat' },
  { id: 'white', name: 'White tabletop' },
  { id: 'brown', name: 'Brown wood' },
  { id: 'black', name: 'Black wood' },
  { id: 'blue', name: 'Blue cutting mat' },
  { id: 'leather', name: 'Leather mat' },
  { id: 'oak', name: 'Light oak' },
];

export function tabletopChoice(value) {
  return TABLETOPS.some((tabletop) => tabletop.id === value) ? value : 'green';
}
